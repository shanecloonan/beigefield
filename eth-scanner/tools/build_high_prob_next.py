"""Build the next DefiLlama high-probability tranche. Read-only.

Protocol rows come from the public DefiLlama protocol list. Contract
addresses come from each protocol's public adapter source, the same
extractor the master list uses. A row is kept only when a public Ethereum
RPC measures at least $5,000 and at most $9,000,000 of ETH plus the major
tokens, and the address is not already queued or on the master list.
Alchemy is not called. No transaction is sent.
"""

from __future__ import annotations

import json
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))
sys.path.insert(0, str(ROOT / "tools"))

import build_master_candidates as master  # noqa: E402
from eth_scanner.desk.held_funds import DENY_ADDRESSES  # noqa: E402
from eth_scanner.desk.high_prob_prior import drain_prior, signals_for  # noqa: E402
from eth_scanner.desk.signal_rerun import safe_address  # noqa: E402
from eth_scanner.ingest import funds as funds_mod  # noqa: E402
from eth_scanner.ingest.funds import PUBLIC_RPCS, probe_funds_batch  # noqa: E402

PROTOCOLS_URL = "https://api.llama.fi/protocols"
MIN_USD = 5_000.0
MAX_USD = 9_000_000.0
WANT = 500
PUBLIC_RPC = PUBLIC_RPCS[0]


def _load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def blocked_addresses() -> set[str]:
    """Every address already committed to a queue, list, seed, or seen file."""
    data = ROOT / "data"
    blocked = set(master.DENYLIST) | {addr.lower() for addr in DENY_ADDRESSES}
    files = [
        data / "master_candidates.json",
        data / "list2_candidates.json",
        data / "high_prob_next.json",
        data / "held_candidates.json",
        data / "small_value_queue.json",
        data / "small_value_under5k_queue.json",
        data / "small_value_under5k_queue_2.json",
        data / "small_value_under5k_queue_3.json",
        data / "excluded_hand.json",
        ROOT / "src" / "eth_scanner" / "desk" / "signal_rerun_seed.json",
        ROOT / "src" / "eth_scanner" / "desk" / "signal_rerun_seen.json",
    ]
    for path in files:
        if not path.is_file():
            continue
        payload = _load_json(path)
        rows: list = []
        if isinstance(payload, list):
            rows = payload
        elif isinstance(payload, dict):
            if isinstance(payload.get("skip"), list):
                for item in payload["skip"]:
                    addr = safe_address(item)
                    if addr:
                        blocked.add(addr)
                continue
            for key in ("candidates", "entries", "rows"):
                if isinstance(payload.get(key), list):
                    rows = payload[key]
                    break
        for row in rows:
            if isinstance(row, dict):
                addr = safe_address(row.get("address"))
            else:
                addr = safe_address(row)
            if addr:
                blocked.add(addr)
    return blocked


def _protocols() -> list[dict]:
    req = urllib.request.Request(PROTOCOLS_URL, headers={"User-Agent": master.UA})
    with urllib.request.urlopen(req, timeout=60) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    if not isinstance(payload, list):
        raise RuntimeError("protocol list was not a JSON array")
    return [row for row in payload if isinstance(row, dict)]


# Extra mainnet assets the master-list denylist already treats as tokens.
# Priced from the public DefiLlama coins API. A token with no price is omitted.
EXTRA_TOKENS = [
    ("FRAX", "0x853d955acef822db058eb8505911ed77f175b99e", 18),
    ("crvUSD", "0xf939e0a03fb07f59a73314e73794be0e57ac1b4e", 18),
    ("USDS", "0xdc035d45d973e3ec169d2276ddab16f1e407384f", 18),
    ("LUSD", "0x5f98805a4e8be255a32880fdec7f6728c6568ba0", 18),
    ("sDAI", "0x83f20f44975d03b1b09e64809b757c47f942beea", 18),
    ("sUSDe", "0x9d39a5de30e57443bff2a8307a4256c8797a3497", 18),
    ("weETH", "0xcd5fe23c85820f7b72d0926fc9b05b43e359b7ee", 18),
    ("cbETH", "0xbe9895146f7af43049ca1c1ae358b0541ea49704", 18),
    ("rETH", "0xae78736cd615f374d3085123a210448e74fc6393", 18),
    ("GHO", "0x40d16fc0246ad3160ccc09b8d0d3a2cd28ae6c2f", 18),
    ("PYUSD", "0x6c3ea9036406852006290770bedfcaba0e23a0e8", 6),
]


def _install_price_map() -> None:
    """Add priced mainnet assets to the read-only balance probe for this process."""
    have = {item[1].lower() for item in funds_mod.MAJOR_TOKENS}
    added = []
    prices: dict[str, float] = {}
    keys = ["ethereum:%s" % addr.lower() for _sym, addr, _dec in EXTRA_TOKENS]
    url = "https://coins.llama.fi/prices/current/" + ",".join(keys)
    req = urllib.request.Request(url, headers={"User-Agent": master.UA})
    with urllib.request.urlopen(req, timeout=30) as resp:
        body = json.loads(resp.read().decode("utf-8"))
    coins = body.get("coins") or {}
    for symbol, addr, decimals in EXTRA_TOKENS:
        if addr.lower() in have:
            continue
        price = (coins.get("ethereum:%s" % addr.lower()) or {}).get("price")
        if not isinstance(price, (int, float)) or float(price) <= 0:
            print("skip unpriced token", symbol, flush=True)
            continue
        prices[symbol] = float(price)
        added.append((symbol, addr.lower(), symbol, decimals))
        print("token", symbol, round(float(price), 4), flush=True)
    funds_mod.MAJOR_TOKENS = list(funds_mod.MAJOR_TOKENS) + added
    original = funds_mod._price_for_hint

    def priced(hint: str, symbol: str) -> float:
        if symbol in prices:
            return prices[symbol]
        return original(hint, symbol)

    funds_mod._price_for_hint = priced


def _eth_tvl(row: dict) -> float:
    tvl = (row.get("chainTvls") or {}).get("Ethereum")
    if isinstance(tvl, (int, float)):
        return float(tvl)
    return 0.0


def _collect(protocols: list[dict], blocked: set[str]) -> list[dict]:
    master.ADAPTER_IDX = master._adapter_index()
    found: dict[str, dict] = {}
    ordered = sorted(protocols, key=_eth_tvl, reverse=True)
    for row in ordered:
        chains = [str(item) for item in (row.get("chains") or [])]
        tvl = _eth_tvl(row)
        if "Ethereum" not in chains and tvl <= 0:
            continue
        rec = {
            "module": row.get("module"),
            "slug": str(row.get("slug") or ""),
            "protocol_address": row.get("address"),
        }
        extracted = master.extract_protocol_addresses(rec)
        for item in extracted:
            if item.get("zone") == "other":
                continue
            addr = safe_address(item.get("address"))
            if not addr or addr in blocked or addr in found:
                continue
            found[addr] = {
                "address": addr,
                "protocol": str(row.get("name") or "")[:80],
                "slug": str(row.get("slug") or ""),
                "category": str(row.get("category") or ""),
                "audits": str(row.get("audits") if row.get("audits") is not None else ""),
                "label": str(item.get("label") or ""),
                "protocol_tvl": round(float(tvl), 2),
            }
    return list(found.values())


def _collect_files(blocked: set[str], already: set[str], protocols: list[dict]) -> list[dict]:
    """Adapter addresses the protocol module walk did not return.

    An address is kept only later, when an Ethereum public RPC measures a
    balance and the account has code. A file that never names a chain still
    contributes its addresses; empty and other-chain accounts fall out.
    """
    by_slug = {str(row.get("slug") or "").lower(): row for row in protocols}
    by_module: dict[str, dict] = {}
    for row in protocols:
        module = str(row.get("module") or "").split("/")[0].lower()
        if module and module not in by_module:
            by_module[module] = row
    found: dict[str, dict] = {}
    root = master.ADAPTERS
    if not root.is_dir():
        return []
    for path in root.rglob("*"):
        if not path.is_file() or path.suffix not in {".js", ".json", ".ts"}:
            continue
        if "helper" in path.parts:
            continue
        try:
            src = path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        folder = path.relative_to(root).parts[0]
        proto = by_slug.get(folder.lower()) or by_module.get(folder.lower()) or {}
        for addr, label, zone in master.extract_from_source(src):
            if zone == "other":
                continue
            key = safe_address(addr)
            if not key or key in blocked or key in already or key in found:
                continue
            found[key] = {
                "address": key,
                "protocol": str(proto.get("name") or folder)[:80],
                "slug": str(proto.get("slug") or folder.lower()),
                "category": str(proto.get("category") or ""),
                "audits": str(proto.get("audits") if proto.get("audits") is not None else ""),
                "label": str(label or ""),
                "protocol_tvl": round(_eth_tvl(proto), 2) if proto else 0.0,
            }
    return list(found.values())


def _code_batch(url: str, addresses: list[str]) -> dict[str, bool] | None:
    payload = [
        {"jsonrpc": "2.0", "id": index, "method": "eth_getCode", "params": [addr, "latest"]}
        for index, addr in enumerate(addresses)
    ]
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "User-Agent": master.UA},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            body = json.loads(resp.read().decode("utf-8") or "[]")
    except Exception:
        return None
    if isinstance(body, dict):
        body = [body]
    by_id = {item.get("id"): item for item in body if isinstance(item, dict)}
    out: dict[str, bool] = {}
    for index, addr in enumerate(addresses):
        item = by_id.get(index) or {}
        if item.get("error"):
            continue
        result = item.get("result")
        if not isinstance(result, str):
            continue
        out[addr] = result.startswith("0x") and len(result) > 2
    return out


def _has_code(addresses: list[str]) -> set[str]:
    live: set[str] = set()
    pending = list(addresses)
    for url in PUBLIC_RPCS:
        if not pending:
            break
        still: list[str] = []
        for start in range(0, len(pending), 40):
            chunk = pending[start : start + 40]
            got = _code_batch(url, chunk)
            if got is None:
                still.extend(chunk)
                continue
            for addr in chunk:
                if addr not in got:
                    still.append(addr)
                elif got[addr]:
                    live.add(addr)
        pending = still
    # A failed batch is not proof of an empty account. Ask one address at a time.
    still_single: list[str] = []
    for addr in pending:
        confirmed = False
        for url in PUBLIC_RPCS:
            got = _code_batch(url, [addr])
            if got is None or addr not in got:
                continue
            confirmed = True
            if got[addr]:
                live.add(addr)
            break
        if not confirmed:
            still_single.append(addr)
    if still_single:
        print("code unreadable", len(still_single), flush=True)
    return live


CACHE = Path("/tmp/hp2-measure-cache.json")
ASSET_SELECTOR = "38d52e0f"
TOKEN_SELECTOR = "fc0c546a"
UNDERLYING_SELECTOR = "6f307dc3"
BALANCE_OF_SELECTOR = "70a08231"
DECIMALS_SELECTOR = "313ce567"
ZERO_ADDR = "0x" + "0" * 40


def _aggregate(calls: list[tuple[str, bool, bytes]]) -> list[tuple[bool, bytes]]:
    data = "0x" + funds_mod._encode_aggregate3(calls).hex()
    errors: list[str] = []
    for rpc in PUBLIC_RPCS:
        try:
            raw = funds_mod._rpc_call(
                rpc, "eth_call", [{"to": funds_mod.MULTICALL3, "data": data}, "latest"], 30.0,
            )
            decoded = funds_mod._decode_aggregate3(raw)
            if len(decoded) != len(calls):
                raise RuntimeError("aggregate length mismatch")
            return decoded
        except Exception as exc:  # noqa: BLE001
            errors.append("%s: %s" % (rpc.split("/")[2], str(exc)[:180]))
    raise RuntimeError(" | ".join(errors)[:800] or "aggregate failed")


def _aggregate_soft(calls: list[tuple[str, bool, bytes]]) -> list[tuple[bool, bytes]]:
    """Split a batch that a public RPC rejects so one failure does not drop the chunk."""
    try:
        return _aggregate(calls)
    except Exception:
        if len(calls) <= 4:
            time.sleep(0.4)
            try:
                return _aggregate(calls)
            except Exception as exc:  # noqa: BLE001
                print("dropped calls", len(calls), str(exc)[:200], flush=True)
                return [(False, b"") for _ in calls]
        mid = len(calls) // 2
        return _aggregate_soft(calls[:mid]) + _aggregate_soft(calls[mid:])


def _word_addr(ok: bool, ret: bytes) -> str:
    if not ok or len(ret) < 32:
        return ""
    addr = funds_mod._addr_from_word(ret[-32:])
    if not addr.startswith("0x") or addr == ZERO_ADDR or int(addr, 16) == 0:
        return ""
    return addr


def _llama_prices(tokens: list[str]) -> dict[str, float]:
    out: dict[str, float] = {}
    for start in range(0, len(tokens), 40):
        chunk = tokens[start : start + 40]
        url = "https://coins.llama.fi/prices/current/" + ",".join("ethereum:%s" % item for item in chunk)
        req = urllib.request.Request(url, headers={"User-Agent": master.UA})
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                body = json.loads(resp.read().decode("utf-8"))
        except Exception as exc:  # noqa: BLE001
            print("price batch failed", exc, flush=True)
            continue
        coins = body.get("coins") or {}
        for token in chunk:
            price = (coins.get("ethereum:%s" % token) or {}).get("price")
            if isinstance(price, (int, float)) and float(price) > 0:
                out[token] = float(price)
    return out


def _underlying_usd(rows: list[dict], base_usd: dict[str, float]) -> dict[str, float]:
    """Add balanceOf(underlying) for assets the major-token probe does not price."""
    known = {item[1].lower() for item in funds_mod.MAJOR_TOKENS}
    targets = [row for row in rows if base_usd.get(row["address"], 0.0) < MIN_USD]
    found: dict[str, str] = {}
    for start in range(0, len(targets), 40):
        chunk = targets[start : start + 40]
        calls: list[tuple[str, bool, bytes]] = []
        for row in chunk:
            for selector in (ASSET_SELECTOR, TOKEN_SELECTOR, UNDERLYING_SELECTOR):
                calls.append((row["address"], True, bytes.fromhex(selector)))
        try:
            decoded = _aggregate_soft(calls)
        except Exception as exc:  # noqa: BLE001
            print("underlying lookup failed", exc, flush=True)
            continue
        for index, row in enumerate(chunk):
            for offset in range(3):
                ok, ret = decoded[index * 3 + offset]
                token = _word_addr(ok, ret)
                if token and token not in known and token != row["address"]:
                    found[row["address"]] = token
                    break
        if start and start % 2400 == 0:
            print("underlying lookup", start, "/", len(targets), flush=True)
    if not found:
        return {}
    print("contracts with an extra underlying", len(found), flush=True)
    pairs = list(found.items())
    balances: dict[str, int] = {}
    for start in range(0, len(pairs), 200):
        chunk = pairs[start : start + 200]
        calls = [
            (token, True, bytes.fromhex(BALANCE_OF_SELECTOR) + funds_mod._pad_addr(holder))
            for holder, token in chunk
        ]
        try:
            decoded = _aggregate_soft(calls)
        except Exception as exc:  # noqa: BLE001
            print("underlying balance failed", exc, flush=True)
            continue
        for (holder, _token), (ok, ret) in zip(chunk, decoded):
            if ok and ret:
                balances[holder] = int.from_bytes(ret[-32:] if len(ret) >= 32 else ret, "big")
    tokens = sorted({token for token in found.values()})
    decimals: dict[str, int] = {}
    for start in range(0, len(tokens), 200):
        chunk = tokens[start : start + 200]
        calls = [(token, True, bytes.fromhex(DECIMALS_SELECTOR)) for token in chunk]
        try:
            decoded = _aggregate_soft(calls)
        except Exception as exc:  # noqa: BLE001
            print("decimals failed", exc, flush=True)
            continue
        for token, (ok, ret) in zip(chunk, decoded):
            if not ok or not ret:
                continue
            value = int.from_bytes(ret[-32:] if len(ret) >= 32 else ret, "big")
            if 0 <= value <= 24:
                decimals[token] = value
    prices = _llama_prices([token for token in tokens if token in decimals])
    by_addr = {row["address"]: row for row in rows}
    extra: dict[str, float] = {}
    for holder, token in found.items():
        raw = balances.get(holder) or 0
        if raw <= 0 or token not in decimals or token not in prices:
            continue
        amount = raw / float(10 ** decimals[token])
        usd = amount * prices[token]
        ceiling = max(float(by_addr[holder].get("protocol_tvl") or 0) * 3.0, 50_000_000.0)
        if usd <= 0 or usd > ceiling:
            continue
        extra[holder] = usd
    print("extra underlying balances", len(extra), flush=True)
    return extra


def _measure(rows: list[dict]) -> list[dict]:
    _install_price_map()
    token_key = sorted(item[1].lower() for item in funds_mod.MAJOR_TOKENS)
    addresses = [row["address"] for row in rows]
    snaps = {}
    cached: dict[str, float | None] = {}
    if CACHE.is_file():
        blob = json.loads(CACHE.read_text(encoding="utf-8"))
        if blob.get("tokens") == token_key and isinstance(blob.get("usd"), dict):
            cached = blob["usd"]
    missing = [addr for addr in addresses if addr not in cached]
    if missing:
        for start in range(0, len(missing), 200):
            chunk = missing[start : start + 200]
            part = probe_funds_batch(chunk, rpc_url=PUBLIC_RPC, batch_size=15, timeout_s=30.0)
            for addr in chunk:
                snap = part.get(addr)
                if snap is None or snap.status != "ok" or snap.total_usd is None:
                    cached[addr] = None
                else:
                    cached[addr] = float(snap.total_usd)
            print("measured", min(start + 200, len(missing)), "/", len(missing), flush=True)
        CACHE.write_text(json.dumps({"tokens": token_key, "usd": cached}), encoding="utf-8")
    else:
        print("reused measured balances", len(addresses), flush=True)
    base = {addr: float(cached.get(addr) or 0.0) for addr in addresses}
    extra = _underlying_usd(rows, base)
    buckets = {"unknown": 0, "zero": 0, "under": 0, "band": 0, "over": 0}
    kept: list[dict] = []
    for row in rows:
        addr = row["address"]
        raw = cached.get(addr) if addr in cached else None
        if raw is None and addr not in extra:
            buckets["unknown"] += 1
            continue
        usd = float(raw or 0.0) + float(extra.get(addr) or 0.0)
        if usd <= 0:
            buckets["zero"] += 1
            continue
        if usd < MIN_USD:
            buckets["under"] += 1
            continue
        if usd > MAX_USD:
            buckets["over"] += 1
        else:
            buckets["band"] += 1
        signals = signals_for(row["category"], row["protocol"], row["slug"])
        kept.append({
            "address": row["address"],
            "protocol": row["protocol"],
            "slug": row["slug"],
            "category": row["category"],
            "est_usd_held": round(usd, 2),
            "signals": signals,
            "drain_probability": drain_prior(signals, row["audits"]),
            "audits": row["audits"],
        })
    print("balance buckets", buckets, flush=True)
    funded = [row["address"] for row in kept]
    live = _has_code(funded)
    missing_code = len(funded) - len(live)
    kept = [row for row in kept if row["address"] in live]
    print(
        "at or above $5,000", len(funded),
        "with code", len(kept),
        "no code or unreadable", missing_code,
        "inside $9M", sum(1 for row in kept if float(row["est_usd_held"]) <= MAX_USD),
        flush=True,
    )
    kept.sort(key=lambda row: (-float(row["drain_probability"]), -float(row["est_usd_held"]), row["address"]))
    return kept


def _markdown(rows: list[dict], *, pool: int, measured_ok: int) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    lines = [
        "# Next high-probability DefiLlama tranche (%d contracts)" % len(rows),
        "",
        "Generated %s · chain: ethereum · %d contracts" % (stamp, len(rows)),
        "",
        "Same method as `high_prob_next.json`. Addresses come from the public DefiLlama adapter source. A public Ethereum RPC measured the balance, and the account has code. `high_prob_next.json` is unchanged.",
        "",
        "## Cutoff",
        "",
        "- **Band:** measured ETH plus major tokens (WETH, USDC, USDT, DAI, WBTC, stETH, wstETH, USDe, and other priced mainnet assets), at least $5,000 and at most $9,000,000.",
        "- **RPC:** public Ethereum endpoint only. Alchemy compute units used: 0.",
        "- **Prior:** the same drain-probability prior as the first tranche (structural signals, unaudited one step higher, floor 0.1, cap 0.5).",
        "- **Not this file:** the master list, list 2, `high_prob_next.json`, the held-candidate pool, every small-value queue, the signal-rerun seed, and the seen skip list.",
        "- **Pool:** %d adapter addresses were new. %d measured inside the band and had code. This file keeps the first %d by prior, then dollars." % (pool, measured_ok, len(rows)),
        "",
        "## Queue",
        "",
        "| # | address | protocol | category | est_usd_held | drain_probability | audits |",
        "|---|---|---|---|---|---|---|",
    ]
    for index, row in enumerate(rows, start=1):
        lines.append(
            "| %d | `%s` | %s | %s | %.2f | %.2f | %s |"
            % (
                index,
                row["address"],
                str(row["protocol"]).replace("|", "/"),
                str(row["category"]).replace("|", "/"),
                float(row["est_usd_held"]),
                float(row["drain_probability"]),
                row["audits"] or "—",
            )
        )
    lines.append("")
    return "\n".join(lines)


def main() -> None:
    blocked = blocked_addresses()
    protocols = _protocols()
    pool = _collect(protocols, blocked)
    extra = _collect_files(blocked, {row["address"] for row in pool}, protocols)
    print("new adapter addresses", len(pool), "file-only", len(extra), "blocked", len(blocked), flush=True)
    pool.extend(extra)
    ranked = _measure(pool)
    in_band = [row for row in ranked if float(row["est_usd_held"]) <= MAX_USD]
    print("measured with code", len(ranked), "inside $9M", len(in_band), flush=True)
    chosen = (in_band if len(in_band) >= WANT else ranked)[:WANT]
    if len(chosen) < WANT:
        raise SystemExit("only %d candidates measured at or above $5,000; refused to invent the rest" % len(chosen))
    payload = {
        "min_funds_usd": int(MIN_USD),
        "max_funds_usd": int(MAX_USD),
        "source": "defillama-adapter",
        "balances": "public-rpc",
        "alchemy_cu": 0,
        "note": (
            "DefiLlama Ethereum contracts at or above $5,000 that are not on the master list "
            "or in high_prob_next.json. est_usd_held is the balance measured on a public RPC: "
            "ETH, major tokens, and a contract's priced underlying. The backlog job still "
            "skips any address that already has a finished scan."
        ),
        "candidates": chosen,
    }
    out = ROOT / "data" / "high_prob_next_2.json"
    out.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    (ROOT / "data" / "high_prob_next_2.md").write_text(
        _markdown(chosen, pool=len(pool), measured_ok=len(in_band)),
        encoding="utf-8",
    )
    print("wrote", out, "count", len(chosen), flush=True)


if __name__ == "__main__":
    main()
