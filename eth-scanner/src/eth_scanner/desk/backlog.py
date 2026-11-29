"""One scan of every committed contract that is not finished, plus the new tranche.

The high-hit files are scanned first, in file order. The second batch leads,
then the first batch. Everything else is heat, then the drain-probability
prior, then dollars. The under-$5k queues use the
signal-rerun finished set (a done ``signal_rerun`` row, plus the seen skip
list). The master list, the held-candidate pool, and both high-probability
tranches use the board: any ``test_scan_runs`` row. A provider stop or the
CU cap ends the run. The in-flight contract is left without a verdict.
Nothing here starts a second batch.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Optional

from eth_scanner.desk.high_prob import finished_addresses, run_high_prob_batch
from eth_scanner.desk.signal_rerun import load_seen, safe_address
from eth_scanner.desk.small_value_under5k import finished_addresses as signal_finished

DEFAULT_BUDGET_CU = 4_000_000
_DATA = Path(__file__).resolve().parents[3] / "data"

# ``signal`` matches the under-$5k batch command. ``board`` matches the
# high-prob and held-funds commands, which skip any stored scan row.
_QUEUES = (
    ("high_prob_next", "high_prob_next.json", "candidates", "board"),
    ("small_value_under5k", "small_value_under5k_queue.json", "entries", "signal"),
    ("small_value_under5k_2", "small_value_under5k_queue_2.json", "entries", "signal"),
    ("small_value_under5k_3", "small_value_under5k_queue_3.json", "entries", "signal"),
    ("small_value", "small_value_queue.json", "entries", "board"),
    ("held_candidates", "held_candidates.json", "candidates", "board"),
    ("master_candidates", "master_candidates.json", "candidates", "board"),
)
_NEW = ("high_prob_next_2", "high_prob_next_2.json", "candidates", "board")
# Screened for a live admin confirmation. File order is the scan order,
# and these files are scanned in this order before every other queue.
_LEADING = (
    ("high_hit_first_win_2", "high_hit_first_win_2.json", "candidates", "board"),
    ("high_hit_first_win", "high_hit_first_win.json", "candidates", "board"),
)
_LEADING_NAMES = {row[0] for row in _LEADING}


def _load(name: str, key: str) -> list[dict[str, Any]]:
    path = _DATA / name
    try:
        import json
        payload = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return []
    if isinstance(payload, list):
        rows = payload
    elif isinstance(payload, dict):
        rows = payload.get(key) or []
    else:
        rows = []
    return [row for row in rows if isinstance(row, dict)]


def _funds(row: dict[str, Any]) -> float:
    for key in ("est_usd_held", "funds_usd", "reported_usd"):
        raw = row.get(key)
        if raw in (None, ""):
            continue
        try:
            return round(float(raw), 2)
        except (TypeError, ValueError):
            continue
    return 0.0


def _drain(row: dict[str, Any]) -> float:
    raw = row.get("drain_probability")
    if raw not in (None, ""):
        try:
            value = float(raw)
        except (TypeError, ValueError):
            value = 0.0
        if value > 1.0:
            value = value / 100.0
        return max(0.0, min(1.0, value))
    try:
        return max(0.0, min(1.0, float(row.get("score") or 0) / 100.0))
    except (TypeError, ValueError):
        return 0.0


def _peak(row: dict[str, Any]) -> int:
    try:
        return int(row.get("peak_heat") or row.get("peak") or 0)
    except (TypeError, ValueError):
        return 0


def _as_candidate(row: dict[str, Any], source: str) -> Optional[dict[str, Any]]:
    addr = safe_address(row.get("address"))
    if not addr:
        return None
    protocol = str(row.get("protocol") or row.get("contract_name") or row.get("name") or "")[:80]
    category = str(row.get("category") or row.get("kind") or row.get("reason_class") or "")[:60]
    return {
        "address": addr,
        "protocol": protocol,
        "category": category,
        "est_usd_held": _funds(row),
        "drain_probability": _drain(row),
        "peak_heat": _peak(row),
        "source": source,
    }


def _ordered(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows.sort(key=lambda row: (
        -int(row.get("peak_heat") or 0),
        -float(row.get("drain_probability") or 0),
        -float(row.get("est_usd_held") or 0),
        row["address"],
    ))
    return rows


def select_backlog(store: Any) -> dict[str, Any]:
    """Unscanned committed rows plus the new tranche, hottest and richest first."""
    board, err = finished_addresses(store)
    if err:
        return {
            "status": "error",
            "notes": ["could not read finished scans: %s" % err],
            "selected": [],
            "queues": {},
        }
    signal_rows: list[tuple[str, dict[str, Any]]] = []
    loaded: list[tuple[str, str, list[dict[str, Any]]]] = []
    for name, filename, key, kind in (*_LEADING, *_QUEUES, _NEW):
        rows = _load(filename, key)
        loaded.append((name, kind, rows))
        if kind == "signal":
            for row in rows:
                item = _as_candidate(row, name)
                if item:
                    signal_rows.append((name, item))
    signal_done, note = signal_finished(store, [item["address"] for _, item in signal_rows])
    if note:
        return {
            "status": "error",
            "notes": ["could not read signal-rerun scans: %s" % note],
            "selected": [],
            "queues": {},
        }
    seen = load_seen()
    signal_skip = set(signal_done) | set(seen)
    queues: dict[str, dict[str, int]] = {}
    first: list[dict[str, Any]] = []
    rest: list[dict[str, Any]] = []
    seen_addr: set[str] = set()
    precommitted = 0
    for name, kind, rows in loaded:
        pending = 0
        committed = 0
        for row in rows:
            item = _as_candidate(row, name)
            if item is None:
                continue
            committed += 1
            skip = signal_skip if kind == "signal" else board
            if item["address"] in skip:
                continue
            pending += 1
            if item["address"] in seen_addr:
                continue
            seen_addr.add(item["address"])
            if name in _LEADING_NAMES:
                first.append(item)
            else:
                rest.append(item)
            if name != _NEW[0] and name not in _LEADING_NAMES:
                precommitted += 1
        queues[name] = {"committed": committed, "unscanned": pending}
    _ordered(rest)
    selected = first + rest
    new_count = sum(1 for row in selected if row["source"] == _NEW[0])
    return {
        "status": "ok",
        "notes": [],
        "selected": selected,
        "queues": queues,
        "precommitted_unscanned": precommitted,
        "new_unscanned": new_count,
        "first_unscanned": len(first),
        "total": len(selected),
    }


def run_backlog_batch(
    store: Any,
    settings: Any,
    *,
    budget_cu: int = DEFAULT_BUDGET_CU,
    deadline_s: float = 300 * 60,
    lease_wait_s: float = 20 * 60,
    dry_run: bool = False,
    scan_one: Any = None,
    chosen: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """Scan the combined backlog once. Stop on the CU cap or a provider stop."""
    picked = chosen if chosen is not None else select_backlog(store)
    rows = list(picked.get("selected") or [])
    if picked.get("status") == "error":
        return {
            "mode": "backlog",
            "status": "error",
            "selected": 0,
            "notes": list(picked.get("notes") or []),
            "queues": {},
            "precommitted_unscanned": 0,
            "new_unscanned": 0,
            "backlog_total": 0,
            "rerun": [],
            "cu_used": 0,
        }
    # The engine gate is the $100 floor. These rows were screened because a
    # live probe changes state, including contracts that hold nothing.
    try:
        settings.min_funds_usd = 0
    except (AttributeError, TypeError):
        pass
    empty = _DATA / "missing-tranche.json"
    report = run_high_prob_batch(
        store,
        settings,
        limit=max(len(rows), 1),
        budget_cu=budget_cu,
        deadline_s=deadline_s,
        lease_wait_s=lease_wait_s,
        dry_run=dry_run,
        scan_one=scan_one,
        master=rows,
        master_source="backlog",
        tranche_path=empty,
        min_funds_usd=0,
        read_queues=True,
    )
    report["mode"] = "backlog"
    report["queues"] = picked.get("queues") or {}
    report["precommitted_unscanned"] = picked.get("precommitted_unscanned", 0)
    report["new_unscanned"] = picked.get("new_unscanned", 0)
    report["first_unscanned"] = picked.get("first_unscanned", 0)
    report["backlog_total"] = picked.get("total", len(rows))
    if picked.get("status") == "error":
        report["status"] = "error"
        report["selected"] = 0
        report["notes"] = list(picked.get("notes") or []) + list(report.get("notes") or [])
        report["rerun"] = []
        return report
    summary = "backlog %d high-hit first, %d pre-committed unscanned, %d new, %d in this run" % (
        int(picked.get("first_unscanned") or 0),
        int(picked.get("precommitted_unscanned") or 0),
        int(picked.get("new_unscanned") or 0),
        int(picked.get("total") or 0),
    )
    report["notes"] = [summary, *list(report.get("notes") or [])]
    return report
