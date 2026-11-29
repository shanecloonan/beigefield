"""The combined backlog is ordered by likelihood and stops without looping."""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from eth_scanner.desk import backlog, high_prob
from eth_scanner.desk import signal_rerun as rerun
from eth_scanner.desk.high_prob_prior import drain_prior, signals_for
from eth_scanner.store.supabase import MemoryStore


def _addr(byte: str) -> str:
    return "0x" + byte * 20


class Prior(unittest.TestCase):
    def test_committed_tranche_matches_the_prior(self):
        rows = json.loads((ROOT / "data" / "high_prob_next.json").read_text(encoding="utf-8"))["candidates"]
        self.assertGreaterEqual(len(rows), 300)
        for row in rows:
            signals = signals_for(row["category"], row["protocol"], row["slug"])
            self.assertEqual(signals, list(row["signals"]))
            self.assertEqual(drain_prior(signals, row["audits"]), float(row["drain_probability"]))


class NextTranche(unittest.TestCase):
    def test_file_is_five_hundred_new_measured_contracts(self):
        from eth_scanner.feed.master_list import load_master_candidates

        payload = json.loads((ROOT / "data" / "high_prob_next_2.json").read_text(encoding="utf-8"))
        rows = payload["candidates"]
        self.assertEqual(len(rows), 500)
        self.assertEqual(payload["alchemy_cu"], 0)
        self.assertEqual(payload["balances"], "public-rpc")
        blocked = {item.address for item in load_master_candidates()}
        for name in (
            "high_prob_next.json",
            "held_candidates.json",
            "small_value_queue.json",
            "small_value_under5k_queue.json",
            "small_value_under5k_queue_2.json",
            "small_value_under5k_queue_3.json",
        ):
            doc = json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))
            raw = doc if isinstance(doc, list) else doc.get("candidates") or doc.get("entries") or []
            for item in raw:
                if isinstance(item, dict) and item.get("address"):
                    blocked.add(str(item["address"]).lower())
        seen = set()
        previous = None
        for row in rows:
            addr = rerun.safe_address(row["address"])
            self.assertTrue(addr)
            self.assertNotIn(addr, seen)
            self.assertNotIn(addr, blocked)
            self.assertGreaterEqual(float(row["est_usd_held"]), 5000)
            self.assertLessEqual(float(row["est_usd_held"]), 9_000_000)
            signals = signals_for(row["category"], row["protocol"], row["slug"])
            self.assertEqual(signals, list(row["signals"]))
            self.assertEqual(drain_prior(signals, row["audits"]), float(row["drain_probability"]))
            key = (-float(row["drain_probability"]), -float(row["est_usd_held"]), addr)
            if previous is not None:
                self.assertLessEqual(previous, key)
            previous = key
            seen.add(addr)


class FirstWin(unittest.TestCase):
    def test_screened_proxies_are_first_in_file_order(self):
        blocked = set()
        for name in (
            "master_candidates.json",
            "list2_candidates.json",
            "high_prob_next.json",
            "high_prob_next_2.json",
            "held_candidates.json",
            "small_value_queue.json",
            "small_value_under5k_queue.json",
            "small_value_under5k_queue_2.json",
            "small_value_under5k_queue_3.json",
            "excluded_hand.json",
        ):
            doc = json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))
            raw = doc if isinstance(doc, list) else doc.get("candidates") or doc.get("entries") or []
            for item in raw:
                if isinstance(item, dict) and item.get("address"):
                    blocked.add(str(item["address"]).lower())
        batches = []
        for name in ("high_hit_first_win_2.json", "high_hit_first_win.json"):
            payload = json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))
            rows = payload["candidates"]
            self.assertGreaterEqual(len(rows), 50)
            self.assertLessEqual(len(rows), 300)
            self.assertEqual(payload["alchemy_cu"], 0)
            ordered = []
            seen = set()
            for row in rows:
                addr = rerun.safe_address(row["address"])
                self.assertTrue(addr)
                self.assertNotIn(addr, seen)
                self.assertNotIn(addr, blocked)
                self.assertEqual(float(row["est_usd_held"]), 0.0)
                seen.add(addr)
                ordered.append(addr)
            blocked.update(seen)
            batches.append(ordered)
        picked = backlog.select_backlog(MemoryStore())
        self.assertEqual(picked["status"], "ok")
        leading = batches[0] + batches[1]
        self.assertEqual(picked["first_unscanned"], len(leading))
        self.assertEqual([row["address"] for row in picked["selected"][:len(leading)]], leading)


class Order(unittest.TestCase):
    def test_heat_then_drain_then_funds(self):
        rows = [
            {"address": _addr("11"), "peak_heat": 0, "drain_probability": 0.4, "est_usd_held": 9000},
            {"address": _addr("22"), "peak_heat": 4, "drain_probability": 0.2, "est_usd_held": 100},
            {"address": _addr("33"), "peak_heat": 4, "drain_probability": 0.2, "est_usd_held": 4000},
            {"address": _addr("44"), "peak_heat": 0, "drain_probability": 0.5, "est_usd_held": 1000},
        ]
        ordered = backlog._ordered(rows)
        self.assertEqual([row["address"] for row in ordered], [_addr("33"), _addr("22"), _addr("44"), _addr("11")])


class Run(unittest.TestCase):
    def test_cu_cap_writes_nothing_and_does_not_continue(self):
        store = MemoryStore()
        called = []

        def scan_one(address, **kwargs):
            called.append(address)
            raise AssertionError("budget should stop before a scan")

        chosen = {
            "status": "ok",
            "selected": [
                {"address": _addr("c3"), "est_usd_held": 20000, "protocol": "C", "drain_probability": 0.4, "peak_heat": 1},
                {"address": _addr("d4"), "est_usd_held": 1000, "protocol": "D", "drain_probability": 0.1, "peak_heat": 0},
            ],
            "queues": {},
            "precommitted_unscanned": 2,
            "new_unscanned": 0,
            "total": 2,
        }

        class Settings:
            eth_rpc_url = "http://127.0.0.1:9"
            range_min_usd = None
            range_max_usd = None

        report = backlog.run_backlog_batch(
            store,
            Settings(),
            budget_cu=100,
            deadline_s=30,
            lease_wait_s=1,
            scan_one=scan_one,
            chosen=chosen,
        )
        self.assertEqual(report["mode"], "backlog")
        self.assertEqual(report["status"], "cu budget")
        self.assertEqual(called, [])
        self.assertEqual(report["scanned"], 0)
        self.assertGreaterEqual(len(report["unfinished"]), 1)
        self.assertFalse(any(str(row.get("status") or "") == "done" for row in store.test_runs))
        self.assertTrue(any("does not start another batch" in note for note in report["notes"]))

    def test_unreadable_board_scans_nothing(self):
        class Bad:
            def _req(self, *args, **kwargs):
                raise RuntimeError("https://secret.example/db down")

        def boom(address, **kwargs):
            raise AssertionError("scanned %s" % address)

        class Settings:
            eth_rpc_url = "http://127.0.0.1:9"

        report = backlog.run_backlog_batch(Bad(), Settings(), dry_run=True, scan_one=boom)
        self.assertEqual(report["status"], "error")
        self.assertEqual(report["selected"], 0)
        self.assertNotIn("secret.example", json.dumps(report))


class Workflow(unittest.TestCase):
    def test_backlog_trigger_beats_a_queue_and_loses_to_full_path(self):
        self.assertEqual(rerun.run_mode_for_changed_files([rerun.BACKLOG_TRIGGER]), "backlog")
        self.assertEqual(
            rerun.run_mode_for_changed_files([rerun.Q1_TRIGGER, rerun.BACKLOG_TRIGGER, rerun.HIGH_PROB_TRIGGER]),
            "backlog",
        )
        self.assertEqual(
            rerun.run_mode_for_changed_files([rerun.BACKLOG_TRIGGER, rerun.FULL_PATH_TRIGGER]),
            "full-path",
        )
        text = (ROOT.parent / ".github/workflows/eth-scanner-signal-rerun.yml").read_text(encoding="utf-8")
        self.assertIn("eth-scanner/backlog.trigger", text)
        branch = text.split('elif [ "${MODE}" = "backlog" ]', 1)[1].split("elif", 1)[0]
        self.assertIn("backlog-batch --budget-cu 4000000 --deadline-minutes 300", branch)
        self.assertNotIn("--small-value-batch", branch)
        self.assertNotIn("timeout 60m", branch)
        high = text.split('elif [ "${MODE}" = "high-prob" ]', 1)[1].split("elif", 1)[0]
        self.assertIn("high-prob-batch --limit 300 --budget-cu 400000", high)
