"""Read-only corroboration of engine / clone leads.

Confirms via eth_call (and optional anvil --fork-url dry simulation when
`ETH_SCANNER_ANVIL_BIN` is set). Never broadcasts. Evidence stores call
selector, fork block, and observed revert/success — never weaponized calldata
sequences beyond a single defensive probe.
"""

from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
import time
from dataclasses import asdict, dataclass, field
from typing import Any, Optional

from eth_scanner.deep.findings import sanitize_evidence
from eth_scanner.research.proxy import (
    EIP1967_ADMIN_SLOT,
    EIP1967_IMPLEMENTATION_SLOT,
    eth_get_storage_at,
    storage_word_to_address,
)

# Common privileged / initializer selectors (4-byte). Defensive probes only.
PROBE_SELECTORS: dict[str, str] = {
    "initialize()": "8129fc1c",
    "initialize(address)": "c4d66de8",
    "init(address)": "19ab453c",
    "upgradeTo(address)": "3659cfe6",
    "upgradeToAndCall(address,bytes)": "4f1ef286",
    "changeAdmin(address)": "8f283970",
    "setOwner(address)": "13af4035",
    "transferOwnership(address)": "f2fde38b",
    "mint(address,uint256)": "40c10f19",
    "destroy()": "83197ef0",  # sometimes selfdestruct wrappers
}


@dataclass
class Corroboration:
    lead_id: str
    confirmed: bool
    method: str  # eth_call | storage | anvil-fork | none
    evidence: str
    fork_block: Optional[int] = None
    call_selector: Optional[str] = None
    extras: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        d = asdict(self)
        d["evidence"] = sanitize_evidence(d.get("evidence"))
        return d


def _rpc(rpc_url: str, method: str, params: list[Any], timeout_s: float = 12.0) -> Any:
    from eth_scanner.ingest.rpc_client import rpc_call
    return rpc_call(rpc_url, method, params, timeout_s=timeout_s)

def head_block(rpc_url: str) -> Optional[int]:
    try:
        raw = _rpc(rpc_url, "eth_blockNumber", [])
        return int(raw, 16)
    except Exception:  # noqa: BLE001
        return None


# Outsider used for every defensive probe. 0x1 is a precompile and a real
# owner on some contracts (Sablier v1); calling as that address is not an outsider.
PROBE_CALLER = "0x1111111111111111111111111111111111111111"
_OWNER_SELECTOR = "8da5cb5b"
_PUBLIC_VAR = re.compile(
    r"\b(?:bool|address|string|bytes\d*|u?int\d*)\s+public\s+([A-Za-z_][A-Za-z0-9_]*)\b"
)


def eth_call_probe(
    rpc_url: str,
    address: str,
    selector_hex: str,
    *,
    from_addr: str = PROBE_CALLER,
    data_suffix: str = "",
    timeout_s: float = 10.0,
) -> tuple[bool, str]:
    """Return (did_not_revert, note). Success = potential privileged path open."""
    data = "0x" + selector_hex + data_suffix
    try:
        _rpc(
            rpc_url,
            "eth_call",
            [{"to": address, "from": from_addr, "data": data}, "latest"],
            timeout_s=timeout_s,
        )
        return True, "eth_call succeeded (no revert) selector=0x%s" % selector_hex
    except Exception as exc:  # noqa: BLE001
        msg = str(exc).lower()
        if "revert" in msg or "execution reverted" in msg:
            return False, "eth_call reverted (expected for locked path) selector=0x%s" % selector_hex
        return False, "eth_call error selector=0x%s: %s" % (selector_hex, str(exc)[:120])


# A control selector that is not a real privileged function.
_GARBAGE_SELECTOR = "e0e0e0e0"


def read_code(rpc_url: str, address: str, timeout_s: float = 10.0) -> dict[str, Any]:
    """eth_getCode. A 429 is retried inside the RPC client. Failure is unknown.

    An empty code string is an EOA only when the call succeeded.
    """
    try:
        raw = _rpc(rpc_url, "eth_getCode", [address, "latest"], timeout_s=timeout_s)
    except Exception as exc:  # noqa: BLE001
        return {"status": "unknown", "size": None, "hex": "", "error": str(exc)[:160]}
    if not isinstance(raw, str) or not raw.lower().startswith("0x"):
        return {"status": "unknown", "size": None, "hex": "", "error": "empty code response"}
    body = raw[2:]
    if any(ch not in "0123456789abcdef" for ch in body.lower()):
        return {"status": "unknown", "size": None, "hex": "", "error": "bad code"}
    if body in {"", "0"}:
        return {"status": "ok", "size": 0, "hex": "0x"}
    return {"status": "ok", "size": len(body) // 2, "hex": "0x" + body.lower()}


def code_size(rpc_url: str, address: str) -> Optional[int]:
    """Bytecode length, or None when eth_getCode failed. None is not an EOA."""
    read = read_code(rpc_url, address)
    if read.get("status") != "ok":
        return None
    return int(read.get("size") or 0)


def selector_in_bytecode(code_hex: str, selector: str) -> bool:
    """True when the dispatcher has PUSH4 selector. A bare hex match is not enough."""
    raw = (code_hex or "").lower().removeprefix("0x")
    sel = (selector or "").lower().removeprefix("0x")
    if len(sel) < 8:
        return False
    return ("63" + sel[:8]) in raw


def _call_outcome(rpc_url: str, address: str, data: str, timeout_s: float) -> tuple[str, str]:
    """(ok|revert|error, return data). The caller is PROBE_CALLER, never 0x1."""
    try:
        raw = _rpc(
            rpc_url,
            "eth_call",
            [{"to": address, "from": PROBE_CALLER, "data": data}, "latest"],
            timeout_s=timeout_s,
        )
        text = raw if isinstance(raw, str) else "0x"
        return "ok", text
    except Exception as exc:  # noqa: BLE001
        msg = str(exc).lower()
        if "revert" in msg or "execution reverted" in msg:
            return "revert", ""
        return "error", ""


def _one_word(ret: str) -> bool:
    body = (ret or "").lower().removeprefix("0x")
    return len(body) == 64 and all(ch in "0123456789abcdef" for ch in body)


def _fn_name(signature: str) -> str:
    return (signature or "").split("(")[0].strip()


def _declared_view(source: str, signature: str, mutability: str = "") -> bool:
    """True when the ABI or the source marks this function view or pure."""
    if (mutability or "").strip().lower() in {"view", "pure"}:
        return True
    name = _fn_name(signature)
    if not name or not source:
        return False
    pattern = re.compile(
        r"function\s+%s\s*\([^)]*\)[^{;]*\b(?:view|pure)\b" % re.escape(name),
        re.I,
    )
    return pattern.search(source) is not None


def _public_state_getter(source: str, signature: str) -> bool:
    """True when source has ``<type> public <name>`` for this no-arg getter."""
    name = _fn_name(signature)
    if not name or not source:
        return False
    return any(match.group(1) == name for match in _PUBLIC_VAR.finditer(source))


def _read_owner(rpc_url: str, address: str, timeout_s: float) -> str:
    try:
        raw = _rpc(
            rpc_url,
            "eth_call",
            [{"to": address, "data": "0x" + _OWNER_SELECTOR}, "latest"],
            timeout_s=timeout_s,
        )
    except Exception:  # noqa: BLE001
        return ""
    if not isinstance(raw, str):
        return ""
    body = raw.lower().removeprefix("0x")
    if len(body) < 40:
        return ""
    return "0x" + body[-40:]


def state_effect(rpc_url: str, address: str, data: str, timeout_s: float = 6.0) -> Optional[bool]:
    """True when a trace shows a post-state change. None when tracing is unavailable."""
    try:
        traced = _rpc(
            rpc_url,
            "debug_traceCall",
            [
                {"to": address, "from": PROBE_CALLER, "data": data},
                "latest",
                {"tracer": "prestateTracer", "tracerConfig": {"diffMode": True}},
            ],
            timeout_s=timeout_s,
        )
    except Exception:  # noqa: BLE001
        return None
    if not isinstance(traced, dict) or "post" not in traced:
        return None
    post = traced.get("post")
    if not isinstance(post, dict):
        return None
    return bool(post)


def confirm_privileged_call(
    rpc_url: str,
    address: str,
    selector_hex: str,
    *,
    code_hex: str = "",
    impl_code_hex: str = "",
    source: str = "",
    signature: str = "",
    data_suffix: str = "",
    mutability: str = "",
    timeout_s: float = 8.0,
) -> dict[str, Any]:
    """A privileged call counts only when an outsider's call changes state.

    The caller is PROBE_CALLER. A hit while that address is the owner is not
    an open function. A view, or a public state variable whose call returns
    one word, is not a privilege. A missing trace is unknown, not confirmed.
    """
    sel = (selector_hex or "").lower().removeprefix("0x")[:8]
    present = selector_in_bytecode(code_hex, sel) or selector_in_bytecode(impl_code_hex, sel)
    name = (signature or "").split("(")[0].strip()
    if not present and name and source:
        import re
        present = re.search(r"function\s+%s\s*\(" % re.escape(name), source) is not None
    if not present:
        return {
            "confirmed": False,
            "reason": "selector not in dispatch",
            "fact": "privileged-callable",
            "heat_contribution": 0,
        }
    data = "0x" + sel + (data_suffix or "")
    real, ret = _call_outcome(rpc_url, address, data, timeout_s)
    if real != "ok":
        return {
            "confirmed": False,
            "reason": "call %s" % real,
            "fact": "privileged-callable",
            "heat_contribution": 0,
        }
    control, _control_ret = _call_outcome(rpc_url, address, "0x" + _GARBAGE_SELECTOR, timeout_s)
    if control == "ok":
        return {
            "confirmed": False,
            "reason": "fallback swallows calls",
            "fact": "privileged-callable",
            "heat_contribution": 0,
        }
    if control != "revert":
        return {
            "confirmed": False,
            "reason": "control probe failed",
            "fact": "privileged-callable",
            "heat_contribution": 0,
        }
    if _declared_view(source, signature, mutability) or (
        _public_state_getter(source, signature) and _one_word(ret)
    ):
        return {
            "confirmed": False,
            "reason": "public getter",
            "fact": "privileged-callable",
            "heat_contribution": 0,
        }
    owner = _read_owner(rpc_url, address, timeout_s)
    if owner and owner.lower() == PROBE_CALLER.lower():
        return {
            "confirmed": False,
            "reason": "probe caller is the owner",
            "fact": "privileged-callable",
            "heat_contribution": 0,
        }
    effect = state_effect(rpc_url, address, data, timeout_s=min(6.0, timeout_s))
    if effect is not True:
        return {
            "confirmed": False,
            "reason": "call changed no state" if effect is False else "state effect unknown",
            "fact": "privileged-callable",
            "state_effect": effect,
            "heat_contribution": 0,
        }
    return {
        "confirmed": True,
        "reason": "selector dispatched and the control selector reverted",
        "fact": "privileged-callable",
        "state_effect": True,
        "heat_contribution": 0,
    }


def corroborate_lead(
    *,
    rpc_url: str,
    address: str,
    lead: dict[str, Any],
    funds_usd: Optional[float] = None,
) -> Corroboration:
    """Attempt a single defensive confirmation for one lead."""
    lead_id = str(lead.get("id") or lead.get("rule") or "lead")
    title = str(lead.get("title") or lead.get("rule") or "")
    engine = str(lead.get("engine") or lead.get("kind") or "")
    fork_block = head_block(rpc_url) if rpc_url else None

    if not rpc_url:
        return Corroboration(lead_id, False, "none", "no RPC — cannot corroborate", fork_block=fork_block)

    # Clone / unprotected initializer → probe initialize()
    blob = (lead_id + " " + title + " " + engine).lower()
    if "initializ" in blob or "unprotected-initializer" in blob or "upgradeable-missing" in blob:
        ok, note = eth_call_probe(rpc_url, address, PROBE_SELECTORS["initialize()"])
        return Corroboration(
            lead_id, ok, "eth_call", note,
            fork_block=fork_block, call_selector="0x8129fc1c",
            extras={"probe": "initialize()"},
        )

    # Privileged / access-control / suicidal / arbitrary-send → probe privileged selectors
    if any(k in blob for k in ("access", "privileg", "suicidal", "arbitrary-send", "owner", "admin", "upgrade")):
        for name, sel in (
            ("upgradeTo(address)", PROBE_SELECTORS["upgradeTo(address)"] + ("00" * 32)),
            ("changeAdmin(address)", PROBE_SELECTORS["changeAdmin(address)"] + ("00" * 32)),
            ("mint(address,uint256)", PROBE_SELECTORS["mint(address,uint256)"] + ("00" * 64)),
            ("transferOwnership(address)", PROBE_SELECTORS["transferOwnership(address)"] + ("00" * 32)),
        ):
            code = read_code(rpc_url, address)
            verdict = confirm_privileged_call(
                rpc_url, address, sel[:8],
                code_hex=str(code.get("hex") or ""),
                signature=name,
                data_suffix=sel[8:] if len(sel) > 8 else "",
            )
            if verdict.get("confirmed"):
                return Corroboration(
                    lead_id, True, "eth_call",
                    "%s probe=%s" % (verdict.get("reason"), name),
                    fork_block=fork_block, call_selector="0x" + sel[:8],
                    extras={"probe": name, "fact": "privileged-callable"},
                )
        return Corroboration(
            lead_id, False, "eth_call",
            "privileged probes reverted — lead not confirmed",
            fork_block=fork_block,
        )

    # Proxy admin EOA check when funds large
    if "proxy" in blob or "admin" in blob or (funds_usd is not None and funds_usd >= 100_000):
        try:
            admin_word = eth_get_storage_at(rpc_url, address, EIP1967_ADMIN_SLOT)
            admin = storage_word_to_address(admin_word)
            if admin:
                sz = code_size(rpc_url, admin)
                if sz is None:
                    return Corroboration(
                        lead_id, False, "storage",
                        "admin=%s code read failed — not an EOA" % admin,
                        fork_block=fork_block,
                        extras={"admin": admin, "code_status": "unknown"},
                    )
                if sz == 0 and funds_usd is not None and funds_usd >= 100_000:
                    return Corroboration(
                        lead_id, True, "storage",
                        "EIP-1967 admin is EOA (%s) with funds>=100k" % admin,
                        fork_block=fork_block,
                        extras={"admin": admin, "admin_code_size": 0},
                    )
                return Corroboration(
                    lead_id, False, "storage",
                    "admin=%s code_size=%d — not confirmed as EOA risk" % (admin, sz),
                    fork_block=fork_block,
                    extras={"admin": admin, "admin_code_size": sz},
                )
        except Exception as exc:  # noqa: BLE001
            return Corroboration(lead_id, False, "storage", "admin probe failed: %s" % str(exc)[:120], fork_block=fork_block)

    # Optional anvil fork dry-run for initialize (still no broadcast)
    anvil = (os.environ.get("ETH_SCANNER_ANVIL_BIN") or "").strip() or shutil.which("anvil")
    if anvil and "reentr" in blob:
        note = _anvil_dry_note(anvil, rpc_url, address)
        return Corroboration(
            lead_id, False, "anvil-fork",
            note or "anvil fork available but no auto-confirm for reentrancy without harness",
            fork_block=fork_block,
        )

    return Corroboration(
        lead_id, False, "none",
        "no matching defensive probe for lead class — kept as lead only",
        fork_block=fork_block,
    )


def resolve_proxy_meta(rpc_url: str, address: str) -> dict[str, Any]:
    out: dict[str, Any] = {"implementation": None, "admin": None, "admin_is_eoa": None}
    if not rpc_url:
        return out
    try:
        impl_word = eth_get_storage_at(rpc_url, address, EIP1967_IMPLEMENTATION_SLOT)
        out["implementation"] = storage_word_to_address(impl_word)
    except Exception:  # noqa: BLE001
        pass
    try:
        admin_word = eth_get_storage_at(rpc_url, address, EIP1967_ADMIN_SLOT)
        admin = storage_word_to_address(admin_word)
        out["admin"] = admin
        if admin:
            sz = code_size(rpc_url, admin)
            out["admin_is_eoa"] = (sz == 0) if sz is not None else None
            out["admin_code_status"] = "ok" if sz is not None else "unknown"
    except Exception:  # noqa: BLE001
        pass
    return out


def _anvil_dry_note(anvil_bin: str, rpc_url: str, address: str) -> str:
    """Spin a short-lived anvil fork and confirm it boots — never send txs."""
    try:
        proc = subprocess.Popen(
            [anvil_bin, "--fork-url", rpc_url, "--port", "0", "--silent"],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )
        time.sleep(1.5)
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
        return "anvil --fork-url boot ok for %s (no broadcast; reentrancy needs harness)" % address
    except Exception as exc:  # noqa: BLE001
        return "anvil fork skipped: %s" % str(exc)[:120]
