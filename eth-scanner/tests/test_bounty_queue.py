"""Uploaded bug-bounty addresses scan before the normal cycle."""

from __future__ import annotations

import sys
import time
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from eth_scanner.config import Settings
from eth_scanner.feed.bounty import BOUNTY_QUEUE_ID, bounty_pending
from eth_scanner.feed.lists import NamedList, get_list_config
from eth_scanner.feed.master_list import MasterCandidate
from eth_scanner.feed.runner import run_scan_cycle
from eth_scanner.store.supabase import MemoryStore
from eth_scanner.types import FunnelResult


def _addr(n: int) -> str:
    return "0x%040x" % n


def _cand(n: int) -> MasterCandidate:
    return MasterCandidate(
        address=_addr(n),
        protocol="P%d" % n,
        slug="p%d" % n,
        category="vault",
        est_usd_held=5000,
        candidate_reason="odd",
        tier=2,
        rank=n,
    )


def _result() -> FunnelResult:
    return FunnelResult(
        bucket="lane-a-cool",
        dropped=False,
        drop_reason=None,
        heat=0,
        src_confidence="high",
        ir_confidence="med",
        funds_usd=4000.0,
        funds_status="ok",
        contract_name="Vault",
    )


class BountyQueue(unittest.TestCase):
    def setUp(self):
        self.settings = Settings(
            dry_run=True,
            etherscan_api_keys=["test-key"],
            min_funds_usd=2000.0,
            work_dir=Path("/tmp/eth-scanner-bounty"),
        )
        self.store = MemoryStore()
        self.lists = {"list-1": [_cand(1), _cand(2)], "list-2": [_cand(3)]}

    def _named(self, list_id: str) -> NamedList:
        return NamedList(config=get_list_config(list_id), candidates=self.lists[list_id], source="test", total_usd=0)

    def test_uploaded_addresses_scan_before_lists(self):
        self.store.upsert_backfill({
            "id": BOUNTY_QUEUE_ID,
            "start_block": 0,
            "end_block": 1,
            "cursor_block": 0,
            "status": "running",
            "source": "bug-bounty",
            "stats": {"pending": [_addr(99)], "done": [], "uploaded_at": "2026-12-30T00:00:00Z"},
        })
        seen: list[str] = []

        def scan(addr: str) -> FunnelResult:
            seen.append(addr)
            return _result()

        with mock.patch("eth_scanner.feed.runner.load_named_list", side_effect=self._named), \
             mock.patch("eth_scanner.feed.runner._blend_note", return_value="blend gauntlet: skipped"):
            progress = run_scan_cycle(
                settings=self.settings,
                store=self.store,
                workers=1,
                deadline_monotonic=time.monotonic() + 30,
                scan_one=scan,
                pick_random=lambda _skip: None,
                random_enabled=False,
            )
        self.assertEqual(seen[0], _addr(99))
        self.assertEqual(seen[1:3], [_addr(1), _addr(2)])
        self.assertEqual(progress.bounty_scanned, 1)
        self.assertEqual(bounty_pending(self.store), [])
        bounty_row = next(row for row in self.store.test_runs if row["address"] == _addr(99))
        self.assertEqual(bounty_row["discovery_source"], "bug-bounty")
        self.assertTrue(str(bounty_row["dedupe_key"]).startswith("bug-bounty:"))


if __name__ == "__main__":
    unittest.main()
