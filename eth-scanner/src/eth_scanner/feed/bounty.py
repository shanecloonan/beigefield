"""Bug-bounty priority queue on the existing eth_scan_backfill cursor.

The Blend page replaces ``pending`` with the uploaded contract addresses.
The scan cycle drains that list before fresh deploys, named lists, and random
contracts. A missing row means the queue is empty.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Optional

from eth_scanner.store.supabase import ScanStore, normalize_address

BOUNTY_QUEUE_ID = "bug-bounty-queue"
BOUNTY_SOURCE = "bug-bounty"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _stats(row: Optional[dict[str, Any]]) -> dict[str, Any]:
    stats = (row or {}).get("stats")
    return dict(stats) if isinstance(stats, dict) else {}


def _addresses(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    seen: set[str] = set()
    out: list[str] = []
    for item in value:
        addr = normalize_address(str(item or ""))
        if not addr or addr in seen:
            continue
        seen.add(addr)
        out.append(addr)
    return out


def read_bounty_queue(store: ScanStore) -> dict[str, Any]:
    row = store.get_backfill(BOUNTY_QUEUE_ID) if hasattr(store, "get_backfill") else None
    stats = _stats(row if isinstance(row, dict) else None)
    pending = _addresses(stats.get("pending"))
    done = _addresses(stats.get("done"))
    return {
        "pending": pending,
        "done": done,
        "uploaded_at": stats.get("uploaded_at"),
        "filename": stats.get("filename"),
    }


def bounty_pending(store: ScanStore) -> list[str]:
    return list(read_bounty_queue(store)["pending"])


def peek_bounty_address(store: ScanStore) -> Optional[str]:
    pending = bounty_pending(store)
    return pending[0] if pending else None


def pop_bounty_address(store: ScanStore, address: Optional[str] = None) -> Optional[str]:
    """Remove one pending address after it has been scanned."""
    queue = read_bounty_queue(store)
    pending = list(queue["pending"])
    if not pending:
        return None
    addr = normalize_address(address or "") or pending[0]
    if addr not in pending:
        return None
    pending = [item for item in pending if item != addr]
    done = list(queue["done"])
    if addr not in done:
        done.append(addr)
    store.upsert_backfill({
        "id": BOUNTY_QUEUE_ID,
        "start_block": 0,
        "end_block": len(pending) + len(done),
        "cursor_block": len(done),
        "status": "running" if pending else "done",
        "source": BOUNTY_SOURCE,
        "stats": {
            "pending": pending,
            "done": done,
            "uploaded_at": queue.get("uploaded_at"),
            "filename": queue.get("filename"),
            "updated_at": _now(),
        },
    })
    return addr
