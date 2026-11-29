"""CLI: lane-a, lane-b, enqueue, surface, list, receipt, research.

Defensive analysis only. No exploit / PoC / live fund-moving commands.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any, Optional

from eth_scanner.config import Settings, load_settings
from eth_scanner.heuristics.invariant_pass import main as surface_main
from eth_scanner.lane_a import worker as lane_a
from eth_scanner.lane_b import worker as lane_b
from eth_scanner.receipt import default_receipt_dir, pick_source_artifact, write_run_receipt
from eth_scanner.store.supabase import normalize_address, open_store
from eth_scanner.types import FunnelResult, to_plain


def _stage_exec_skip(et: dict[str, Any], *, executed_key: str, skipped_key: str, ran_key: str, status_key: str) -> tuple[bool, bool]:
    """Prefer explicit executed/skipped flags; fall back to ran + status."""
    if executed_key in et or skipped_key in et:
        executed = bool(et.get(executed_key))
        skipped = bool(et.get(skipped_key)) if skipped_key in et else (not executed)
        return executed, skipped
    status = str(et.get(status_key) or "")
    ran = bool(et.get(ran_key))
    executed = ran and status not in {"skipped", "compile-skip", ""}
    return executed, (not executed)


def _aggregate_engine_stats(scan_results: list[dict[str, Any]]) -> dict[str, Any]:
    """Roll up Slither/Mythril/fuzz/halmos/oracle/admin/storage with executed vs skipped."""
    slither_run = 0
    slither_executed = 0
    slither_skipped = 0
    mythril_run = 0
    mythril_executed = 0
    mythril_skipped = 0
    fuzzed = 0
    fuzz_executed = 0
    fuzz_skipped = 0
    fuzz_properties = 0
    fuzz_failures = 0
    halmos_run = 0
    halmos_executed = 0
    halmos_skipped = 0
    halmos_properties = 0
    halmos_properties_executed = 0
    halmos_properties_skipped = 0
    gen_halmos_failures = 0
    oracle_run = 0
    oracle_executed = 0
    oracle_skipped = 0
    oracle_confirmed = 0
    admin_run = 0
    admin_executed = 0
    admin_skipped = 0
    admin_confirmed = 0
    storage_run = 0
    storage_executed = 0
    storage_skipped = 0
    storage_confirmed = 0
    clone_executed = 0
    clone_skipped = 0
    clone_leads = 0
    leads = 0
    confirmed = 0
    heat_gt0 = 0
    timing_rows: list[dict[str, Any]] = []
    for row in scan_results:
        if int(row.get("heat") or 0) > 0:
            heat_gt0 += 1
        hb = dict(row.get("heat_breakdown") or {})
        et = dict(row.get("engine_timing") or hb.get("engine_timing") or {})
        fuzz = dict(hb.get("fuzz") or et.get("fuzz") or {})
        symbolic = dict(hb.get("symbolic") or {})
        status_sl = str(et.get("slither_status") or "")
        status_my = str(et.get("mythril_status") or "")

        sl_ex, _sl_sk = _stage_exec_skip(
            et, executed_key="slither_executed", skipped_key="slither_skipped",
            ran_key="ran_slither", status_key="slither_status",
        )
        if et.get("ran_slither") or status_sl in {"ok", "error", "compile-skip"} or sl_ex:
            slither_run += 1
        if sl_ex:
            slither_executed += 1
        elif et or status_sl:
            slither_skipped += 1

        my_ex, _my_sk = _stage_exec_skip(
            et, executed_key="mythril_executed", skipped_key="mythril_skipped",
            ran_key="ran_mythril", status_key="mythril_status",
        )
        if et.get("ran_mythril") or status_my in {"ok", "error", "compile-skip"} or my_ex:
            mythril_run += 1
        if my_ex:
            mythril_executed += 1
        elif et.get("ran_mythril") is not None or status_my or "mythril_skipped" in et:
            mythril_skipped += 1

        fuzz_ex, _fuzz_sk = _stage_exec_skip(
            et, executed_key="fuzz_executed", skipped_key="fuzz_skipped",
            ran_key="ran_fuzz", status_key="fuzz_status",
        )
        if et.get("ran_fuzz") or fuzz.get("ran") or fuzz_ex:
            fuzzed += 1
        if fuzz_ex:
            fuzz_executed += 1
        elif et.get("ran_fuzz") is not None or et.get("fuzz_status") or fuzz:
            fuzz_skipped += 1
        fuzz_properties += int(et.get("fuzz_properties") or fuzz.get("properties_checked") or 0)
        fuzz_failures += int(et.get("fuzz_failures") or fuzz.get("failure_count") or len(fuzz.get("failures") or []))

        hal_ex, _hal_sk = _stage_exec_skip(
            et, executed_key="halmos_executed", skipped_key="halmos_skipped",
            ran_key="ran_halmos", status_key="halmos_status",
        )
        # Prefer explicit executed flag / symbolic.executed over ran_halmos alone
        # (ran_halmos used to be true even on false compile-skip).
        if "halmos_executed" in et:
            hal_ex = bool(et.get("halmos_executed"))
            hal_sk = bool(et.get("halmos_skipped")) if "halmos_skipped" in et else (not hal_ex)
        elif symbolic.get("executed") is not None:
            hal_ex = bool(symbolic.get("executed"))
            hal_sk = not hal_ex
        if et.get("ran_halmos") or symbolic.get("ran") or hal_ex:
            halmos_run += 1
        if hal_ex:
            halmos_executed += 1
        elif et.get("ran_halmos") is not None or et.get("halmos_status") or symbolic:
            halmos_skipped += 1
        halmos_properties += int(et.get("halmos_properties") or symbolic.get("properties_checked") or 0)
        halmos_properties_executed += int(
            et.get("halmos_properties_executed") or symbolic.get("properties_executed") or 0
        )
        halmos_properties_skipped += int(
            et.get("halmos_properties_skipped") or symbolic.get("properties_skipped") or 0
        )
        gen_halmos_failures += int(
            et.get("halmos_failures") or symbolic.get("failure_count") or len(symbolic.get("failures") or [])
        )

        or_ex, _or_sk = _stage_exec_skip(
            et, executed_key="oracle_executed", skipped_key="oracle_skipped",
            ran_key="ran_oracle", status_key="oracle_status",
        )
        if et.get("ran_oracle") or or_ex:
            oracle_run += 1
        if or_ex:
            oracle_executed += 1
        elif "oracle_executed" in et or "ran_oracle" in et:
            oracle_skipped += 1
        oracle_confirmed += int(et.get("oracle_confirmed") or 0)

        ad_ex, _ad_sk = _stage_exec_skip(
            et, executed_key="admin_executed", skipped_key="admin_skipped",
            ran_key="ran_admin", status_key="admin_status",
        )
        if et.get("ran_admin") or ad_ex:
            admin_run += 1
        if ad_ex:
            admin_executed += 1
        elif "admin_executed" in et or "ran_admin" in et:
            admin_skipped += 1
        admin_confirmed += int(et.get("admin_confirmed") or 0)

        st_ex, _st_sk = _stage_exec_skip(
            et, executed_key="storage_executed", skipped_key="storage_skipped",
            ran_key="ran_storage", status_key="storage_status",
        )
        if et.get("ran_storage") or st_ex:
            storage_run += 1
        if st_ex:
            storage_executed += 1
        elif "storage_executed" in et or "ran_storage" in et:
            storage_skipped += 1
        storage_confirmed += int(et.get("storage_confirmed") or 0)

        if "clone_executed" in et:
            if et.get("clone_executed"):
                clone_executed += 1
            else:
                clone_skipped += 1
        elif et:
            # Clone fingerprint always runs when engines gate passes.
            clone_executed += 1
        clone_leads += int(et.get("clone_leads") or 0)

        n_leads = len(row.get("engine_leads") or [])
        if not n_leads:
            n_leads = int(hb.get("engine_leads") or et.get("leads") or 0)
        leads += n_leads
        findings = list(row.get("confirmed_findings") or [])
        if findings:
            n_conf = sum(1 for c in findings if c.get("confirmed"))
        else:
            n_conf = int(hb.get("engine_confirmed") or et.get("confirmed") or 0)
        confirmed += n_conf
        if et or n_leads or n_conf or fuzz:
            timing_rows.append({
                "address": row.get("address"),
                "slither_ms": et.get("slither_ms"),
                "mythril_ms": et.get("mythril_ms"),
                "fuzz_ms": et.get("fuzz_ms"),
                "halmos_ms": et.get("halmos_ms"),
                "oracle_ms": et.get("oracle_ms"),
                "admin_ms": et.get("admin_ms"),
                "storage_ms": et.get("storage_ms"),
                "total_ms": et.get("total_ms"),
                "slither_status": status_sl or None,
                "mythril_status": status_my or None,
                "fuzz_status": et.get("fuzz_status") or fuzz.get("status"),
                "fuzz_tool": et.get("fuzz_tool") or fuzz.get("tool"),
                "halmos_status": et.get("halmos_status") or symbolic.get("status"),
                "halmos_executed": hal_ex,
                "slither_executed": sl_ex,
                "mythril_executed": my_ex,
                "fuzz_executed": fuzz_ex,
                "leads": n_leads,
                "confirmed": n_conf,
                "funds_usd": row.get("funds_usd"),
                "heat": row.get("heat"),
                "contract_class": row.get("contract_class"),
            })
    return {
        "slither_run": slither_run,
        "slither_executed": slither_executed,
        "slither_skipped": slither_skipped,
        "mythril_run": mythril_run,
        "mythril_executed": mythril_executed,
        "mythril_skipped": mythril_skipped,
        "fuzzed": fuzzed,
        "fuzz_executed": fuzz_executed,
        "fuzz_skipped": fuzz_skipped,
        "fuzz_properties": fuzz_properties,
        "fuzz_failures": fuzz_failures,
        "halmos_run": halmos_run,
        "halmos_executed": halmos_executed,
        "halmos_skipped": halmos_skipped,
        "halmos_properties": halmos_properties,
        "halmos_properties_executed": halmos_properties_executed,
        "halmos_properties_skipped": halmos_properties_skipped,
        "halmos_failures": gen_halmos_failures,
        "oracle_run": oracle_run,
        "oracle_executed": oracle_executed,
        "oracle_skipped": oracle_skipped,
        "oracle_confirmed": oracle_confirmed,
        "admin_run": admin_run,
        "admin_executed": admin_executed,
        "admin_skipped": admin_skipped,
        "admin_confirmed": admin_confirmed,
        "storage_run": storage_run,
        "storage_executed": storage_executed,
        "storage_skipped": storage_skipped,
        "storage_confirmed": storage_confirmed,
        "clone_executed": clone_executed,
        "clone_skipped": clone_skipped,
        "clone_leads": clone_leads,
        "leads": leads,
        "confirmed": confirmed,
        "heat_gt0": heat_gt0,
        "engine_timing_rows": timing_rows,
    }


def _add_receipt_flags(sp: argparse.ArgumentParser) -> None:
    sp.add_argument(
        "--receipt",
        help="write this Markdown receipt file (single address) or a directory of .md files",
    )
    sp.add_argument(
        "--receipt-dir",
        help="directory for Markdown receipts (default: <work>/receipts/)",
    )
    sp.add_argument(
        "--no-receipt",
        action="store_true",
        help="skip writing a Markdown receipt",
    )


def _run_strong_deep_cli(args: Any, settings: Settings, store) -> int:
    from eth_scanner.deep.strong import run_strong_deep
    progress = run_strong_deep(
        settings=settings,
        store=store,
        path=getattr(args, "list_path", None) or None,
        workers=int(getattr(args, "workers", 2) or 2),
        deadline_minutes=float(getattr(args, "deadline_minutes", 40.0) or 40.0),
        reset=bool(getattr(args, "reset", False)),
    )
    runtime = " ".join(
        "%s=%dms" % (name, ms) for name, ms in sorted(progress.engine_runtime_ms.items())
    )
    print(
        "strong_deep status=%s strong=%d cursor=%d->%d scanned=%d "
        "known_safe_skipped=%d findings=%d heat_changed=%d errors=%d duration_s=%s"
        % (
            progress.status, progress.strong, progress.cursor_start, progress.cursor_next,
            progress.scanned, progress.skipped_known_safe, progress.findings_stored,
            progress.heat_changed, progress.errors, progress.duration_s,
        ),
        file=sys.stderr,
    )
    if runtime:
        print("strong_deep engine_runtime %s" % runtime, file=sys.stderr)
    print("strong_deep engines %s" % progress.availability, file=sys.stderr)
    for row in progress.heat_changes:
        print(
            "strong_deep heat_changed %s %s->%s tier=%s reason=%s"
            % (row.get("address"), row.get("heat_before"), row.get("heat_after"), row.get("tier"), row.get("candidate_reason")),
            file=sys.stderr,
        )
    if progress.message:
        print("strong_deep %s" % progress.message, file=sys.stderr)
    if getattr(args, "json", False):
        print(json.dumps(progress.to_dict(), indent=2))
    else:
        print(progress.message or progress.status)
    return 0 if progress.status in {"running", "done", "noop"} else 1


def _run_master_list_cli(args: Any, settings: Settings, store) -> int:
    """Primary feed. Default walks every configured list, then randoms."""
    from eth_scanner.feed.runner import run_master_list, run_scan_cycle

    list_id = str(getattr(args, "list_id", None) or "all")
    if list_id == "all":
        if getattr(args, "list_path", None):
            print("master_list: --list is ignored when --list-id is all", file=sys.stderr)
        progress = run_scan_cycle(
            settings=settings,
            store=store,
            workers=int(getattr(args, "workers", 8) or 8),
            deadline_minutes=float(getattr(args, "deadline_minutes", 40.0) or 40.0),
            reset=bool(getattr(args, "reset", False)),
        )
        print(
            "scan_cycle status=%s phase=%s lists=%d fresh_scanned=%d random_scanned=%d random_enabled=%s duration_s=%s"
            % (
                progress.status,
                progress.phase,
                len(progress.lists),
                progress.fresh_scanned,
                progress.random_scanned,
                progress.random_enabled,
                progress.duration_s,
            ),
            file=sys.stderr,
        )
        if progress.message:
            print("scan_cycle %s" % progress.message, file=sys.stderr)
        for row in progress.lists:
            print(
                "scan_cycle list=%s status=%s size=%s processed=%s cursor=%s->%s"
                % (
                    row.get("list_id"),
                    row.get("status"),
                    row.get("list_size"),
                    row.get("processed"),
                    row.get("cursor_start"),
                    row.get("cursor_next"),
                ),
                file=sys.stderr,
            )
        if getattr(args, "json", False):
            print(json.dumps(progress.to_dict(), indent=2))
        else:
            print(progress.message or progress.status)
        return 0 if progress.status in {"running", "done", "noop", "budget"} else 1

    min_funds = getattr(args, "min_funds_usd", None)
    max_funds = getattr(args, "max_funds_usd", None)
    progress = run_master_list(
        settings=settings,
        store=store,
        path=getattr(args, "list_path", None) or None,
        workers=int(getattr(args, "workers", 8) or 8),
        deadline_minutes=float(getattr(args, "deadline_minutes", 40.0) or 40.0),
        min_funds_usd=float(min_funds) if min_funds is not None else None,
        max_funds_usd=float(max_funds) if max_funds is not None else None,
        list_id=list_id,
        reset=bool(getattr(args, "reset", False)),
    )
    print(
        "master_list status=%s list=%d cursor=%d->%d processed=%d persisted=%d "
        "persist_failed=%d below_floor=%d heat_gt0=%d lane_b=%d errors=%d "
        "passes=%d resumed=%s duration_s=%s"
        % (
            progress.status,
            progress.list_size,
            progress.cursor_start,
            progress.cursor_next,
            progress.processed,
            progress.persisted,
            progress.persist_failed,
            progress.below_floor,
            progress.heat_gt0,
            progress.lane_b,
            progress.errors,
            progress.passes_completed,
            progress.resumed,
            progress.duration_s,
        ),
        file=sys.stderr,
    )
    if progress.message:
        print("master_list %s" % progress.message, file=sys.stderr)
    for sample in progress.samples:
        print(
            "master_list hot address=%s bucket=%s heat=%s funds=%s tier=%s reason=%s"
            % (
                sample.get("address"),
                sample.get("bucket"),
                sample.get("heat"),
                sample.get("funds_usd"),
                sample.get("tier"),
                sample.get("candidate_reason"),
            ),
            file=sys.stderr,
        )
    if getattr(args, "json", False):
        print(json.dumps(progress.to_dict(), indent=2))
    else:
        print(progress.message or progress.status)
    return 0 if progress.status in {"running", "done", "noop", "budget"} else 1


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    p = argparse.ArgumentParser(
        prog="eth-scanner",
        description="Ethereum-only defensive invariant scanner (Lane A/B). "
                    "Emits buckets, never a human verdict. No PoCs.",
    )
    sub = p.add_subparsers(dest="cmd", required=True)

    a = sub.add_parser("lane-a", help="S0–S5 cheap skim + S6 gate")
    a.add_argument("--address", action="append", default=[], help="0x… (repeatable)")
    a.add_argument("--file", help="text file of addresses, one per line")
    a.add_argument("--source", help="local .sol/.vy file or directory (dry-run / no Etherscan)")
    a.add_argument("--tvl", type=float, default=None, help="TVL USD override")
    a.add_argument("--claim", type=int, default=0, help="claim N pending rows from the store")
    a.add_argument("--dry-run", action="store_true", help="force local work/ store")
    _add_receipt_flags(a)

    b = sub.add_parser("lane-b", help="S7 on lane-b-queue + manual-review")
    b.add_argument("--address", action="append", default=[], help="0x… (repeatable)")
    b.add_argument("--source", help="optional local source for heuristic re-scan")
    b.add_argument("--tvl", type=float, default=None)
    b.add_argument("--claim", type=int, default=5)
    b.add_argument("--dry-run", action="store_true")
    _add_receipt_flags(b)

    e = sub.add_parser("enqueue", help="upsert addresses as pending targets")
    e.add_argument("addresses", nargs="+")
    e.add_argument("--tvl", type=float, default=None)
    e.add_argument("--dry-run", action="store_true")

    ls = sub.add_parser("list", help="list targets / results")
    ls.add_argument("--bucket", default=None)
    ls.add_argument("--results", action="store_true")
    ls.add_argument("--dry-run", action="store_true")

    rec = sub.add_parser("receipt", help="rebuild a Markdown receipt from the store")
    rec.add_argument("--address", required=True, help="0x…")
    rec.add_argument("--lane", default="A", choices=("A", "B", "a", "b"))
    rec.add_argument("--receipt", help="write this .md file")
    rec.add_argument("--receipt-dir", help="directory for the .md (default: <work>/receipts/)")
    rec.add_argument("--dry-run", action="store_true")

    sub.add_parser("surface", help="run invariant_pass heuristics (passthrough)")
    sub.add_parser("research", help="Phase 2 research audit stack (defensive; see eth_scanner.research)")

    deep = sub.add_parser(
        "deep",
        help="Phase A deep engines (Slither/Aderyn/Mythril|Halmos) on lane-b-queue",
    )
    deep.add_argument("--address", action="append", default=[], help="0x… (repeatable)")
    deep.add_argument("--source", help="local Solidity file (skips Etherscan)")
    deep.add_argument("--claim", type=int, default=0, help="with --discover: claim N lane-b / manual-review rows")
    deep.add_argument(
        "--discover",
        action="store_true",
        help="claim the discovery queue instead of scanning the master list",
    )
    deep.add_argument("--workers", type=int, default=4, help="master-list mode: parallel Lane A workers")
    deep.add_argument("--deadline-minutes", type=float, default=15.0, help="master-list mode: stop after N minutes")
    deep.add_argument("--reset", action="store_true", help="master-list mode: restart the cursor at rank 1")
    deep.add_argument(
        "--engines",
        default="slither,aderyn,mythril,halmos",
        help="comma list of engines to attempt",
    )
    deep.add_argument("--timeout", type=int, default=90, help="per-engine timeout seconds")
    deep.add_argument("--json", action="store_true", help="print JSON report(s)")
    deep.add_argument("--dry-run", action="store_true")

    fp = sub.add_parser(
        "fork-props",
        help="Phase B read-only fork/eth_call properties (held|violated; no attack sequences)",
    )
    fp.add_argument("--address", required=True, help="0x…")
    fp.add_argument("--class", dest="contract_class", default="vault", help="contract class")
    fp.add_argument("--forge", action="store_true", help="also run defensive Foundry mock suite if forge is installed")
    fp.add_argument("--timeout", type=int, default=60)
    fp.add_argument("--json", action="store_true")
    fp.add_argument("--dry-run", action="store_true")

    fv = sub.add_parser(
        "fork-verify",
        help="Post-heat local-fork conservation check (Foundry invariants; no mainnet broadcast)",
    )
    fv.add_argument("--address", default="", help="0x… (live target; needs ETH_RPC_URL)")
    fv.add_argument("--fixture", choices=("leaky", "safe"), default="", help="plant a local anvil fixture (no RPC)")
    fv.add_argument("--from-store", action="store_true", dest="from_store", help="verify high-heat rows from the scan store")
    fv.add_argument("--min-heat", type=int, default=None, help="heat gate (default ETH_SCANNER_FUZZ_MIN_HEAT=8)")
    fv.add_argument("--limit", type=int, default=1, help="with --from-store: max unique addresses (default 1)")
    fv.add_argument("--timeout", type=int, default=None, help="per-contract seconds (default ETH_SCANNER_FUZZ_TIMEOUT_S=90)")
    fv.add_argument("--heat", type=int, default=None, help="declared heat for a single --address (default = min-heat)")
    fv.add_argument("--source", default="", help="optional Solidity used only to collect function selectors")
    fv.add_argument("--json", action="store_true")
    fv.add_argument("--dry-run", action="store_true", help="do not persist store patches")

    cons = sub.add_parser(
        "conservation-fork",
        help="Local anvil conservation properties. Stores pass/fail, value delta, and an evidence hash.",
    )
    cons.add_argument("--address", default="", help="0x… on a local fork of ETH_RPC_URL")
    cons.add_argument("--fixture", choices=("fair", "overpay", "donation", "reenter"), default="")
    cons.add_argument("--from-store", action="store_true", dest="from_store")
    cons.add_argument("--limit", type=int, default=3, help="max contracts (hard cap 5)")
    cons.add_argument("--timeout", type=int, default=None, help="per-contract seconds (max 90)")
    cons.add_argument("--json", action="store_true")
    cons.add_argument("--dry-run", action="store_true", help="do not write the measurement back")

    pg = sub.add_parser(
        "protocol-graph",
        help="Phase C protocol context graph + risk factors (read-only)",
    )
    pg.add_argument("--address", required=True, help="0x…")
    pg.add_argument("--source", help="optional local Solidity for static edges")
    pg.add_argument("--class", dest="contract_class", default="unknown")
    pg.add_argument("--funds", type=float, default=None, help="funds USD for weighting")
    pg.add_argument("--json", action="store_true")
    pg.add_argument("--dry-run", action="store_true")

    rq = sub.add_parser(
        "requeue-stale",
        help="Return stale high-heat contracts to pending for a rescan",
    )
    rq.add_argument("--runs", required=True, help="JSON list of finished scan rows")
    rq.add_argument("--dry-run", action="store_true")

    sol = sub.add_parser(
        "solana-discover",
        help="Read Solana TVL and program accounts. Adds no heat and sends nothing.",
    )
    sol.add_argument("--limit", type=int, default=20)
    sol.add_argument("--min-usd", type=float, default=None)
    sol.add_argument("--dry-run", action="store_true")
    sol.add_argument("--json", action="store_true")

    ins = sub.add_parser(
        "solana-inspect",
        help="Read a Solana program's upgrade authority and local source notes. Adds no heat.",
    )
    ins.add_argument("--address", required=True)
    ins.add_argument("--source", default=None, help="local .rs file or crate directory")
    ins.add_argument("--tools", action="store_true", help="run cargo-audit and clippy --offline if already installed")
    ins.add_argument("--json", action="store_true")
    ins.add_argument("--dry-run", action="store_true")

    sim = sub.add_parser(
        "solana-sim",
        help="Plan a local Solana validator. Refuses any non-loopback RPC and sends nothing.",
    )
    sim.add_argument("--address", required=True)
    sim.add_argument("--rpc", default="", help="loopback validator URL only")
    sim.add_argument("--clone", action="append", default=[], help="extra account to clone locally")
    sim.add_argument("--run", action="store_true", help="start the local validator when it is installed")
    sim.add_argument("--json", action="store_true")

    evm = sub.add_parser(
        "evm-chains",
        help="Show EVM chain ids and whether each RPC env is set. Never prints a URL.",
    )
    evm.add_argument("--json", action="store_true")

    evd = sub.add_parser(
        "evm-discover",
        help="Read per-chain TVL for a non-Ethereum EVM chain. Adds no heat.",
    )
    evd.add_argument(
        "--chain",
        required=True,
        choices=("bsc", "arbitrum", "base", "optimism", "polygon", "bnb", "arb", "op", "matic"),
    )
    evd.add_argument("--limit", type=int, default=10)
    evd.add_argument("--min-usd", type=float, default=None)
    evd.add_argument("--dry-run", action="store_true")
    evd.add_argument("--json", action="store_true")

    fork = sub.add_parser(
        "evm-fork",
        help="Plan a local anvil fork for one EVM chain. Does not broadcast. Off unless --run.",
    )
    fork.add_argument("--chain", required=True)
    fork.add_argument("--run", action="store_true", help="start a loopback anvil and stop it after eth_chainId")
    fork.add_argument("--json", action="store_true")

    src = sub.add_parser(
        "evm-source",
        help="Ask Etherscan v2 or Sourcify whether source is published. Adds no heat.",
    )
    src.add_argument("--chain", required=True)
    src.add_argument("--address", required=True)
    src.add_argument("--json", action="store_true")

    sem = sub.add_parser(
        "evm-semantics",
        help="Read a chain's block meaning and optional BNB fork-shape flags. Adds no heat.",
    )
    sem.add_argument("--chain", required=True)
    sem.add_argument("--source", default=None, help="local source to scan for PancakeSwap or Venus names")
    sem.add_argument("--json", action="store_true")

    dec = sub.add_parser(
        "decompile-funded",
        help="Decompile an unverified funded contract. Lower confidence, no heat.",
    )
    dec.add_argument("--address", required=True)
    dec.add_argument("--funds", type=float, required=True)
    dec.add_argument("--bytecode", default="")
    dec.add_argument("--verified", action="store_true")
    dec.add_argument("--json", action="store_true")

    short = sub.add_parser(
        "decompile-shortlist",
        help="Heimdall triage for one unverified shortlist contract. Leads add no heat.",
    )
    short.add_argument("--address", required=True)
    short.add_argument("--bytecode", default="")
    short.add_argument("--on-shortlist", action="store_true")
    short.add_argument("--verified", action="store_true")
    short.add_argument("--json", action="store_true")

    certora = sub.add_parser(
        "certora-check",
        help="Certora CLI on one verified shortlist contract. A violated rule adds heat.",
    )
    certora.add_argument("--address", required=True)
    certora.add_argument("--source", required=True, help="local verified Solidity file")
    certora.add_argument("--kind", required=True, choices=["erc20", "erc4626"])
    certora.add_argument("--on-shortlist", action="store_true")
    certora.add_argument("--verified", action="store_true")
    certora.add_argument("--timeout", type=int, default=120)
    certora.add_argument("--json", action="store_true")

    smt = sub.add_parser(
        "smt-check",
        help="solc SMTChecker on one shortlist contract. A proved violation is low-medium evidence.",
    )
    smt.add_argument("--source", required=True, help="local verified Solidity file")
    smt.add_argument("--on-shortlist", action="store_true")
    smt.add_argument("--engine", default="chc", choices=["chc", "bmc"])
    smt.add_argument("--timeout", type=int, default=10, help="model-checker timeout in seconds")
    smt.add_argument("--json", action="store_true")

    hevm = sub.add_parser(
        "hevm-value",
        help="hevm symbolic value check on one shortlist contract. Heat only after a local call confirms.",
    )
    hevm.add_argument("--address", required=True)
    hevm.add_argument("--fork-url", required=True, help="loopback anvil URL; a public URL is refused")
    hevm.add_argument("--on-shortlist", action="store_true")
    hevm.add_argument("--bytecode", default="")
    hevm.add_argument("--owner", default="")
    hevm.add_argument("--timeout", type=int, default=30)
    hevm.add_argument("--json", action="store_true")

    hack = sub.add_parser(
        "defihacklabs-index",
        help="Count public DeFiHackLabs incident names. Metadata only, no heat.",
    )
    hack.add_argument("--json", action="store_true")

    rec = sub.add_parser(
        "defihacklabs-recall",
        help="Score detector leads on immutable incident runtimes. Adds no heat.",
    )
    rec.add_argument("--json", action="store_true")

    inv = sub.add_parser(
        "advanced-invariants",
        help="Keep allowlisted invariants that hold on a known-good baseline. Heat only on a local failure.",
    )
    inv.add_argument("--json", action="store_true")

    fork = sub.add_parser(
        "fork-sensitivity",
        help="Compare one view on a local fork. Read-only, heat stays 0.",
    )
    fork.add_argument("--url", default="")
    fork.add_argument("--address", default="")
    fork.add_argument("--json", action="store_true")

    rescore = sub.add_parser(
        "rescore-evidence",
        help="Re-read stored heat. A contradicted EOA or privileged stamp can fall. Heat never rises.",
    )
    rescore.add_argument("--limit", type=int, default=30)
    rescore.add_argument("--json", action="store_true")

    rerun = sub.add_parser(
        "signal-rerun",
        help="Re-score historical Maybe and heat signals. Read-only. Holds the scan-cycle lease.",
    )
    rerun.add_argument("--budget-cu", type=int, default=4_000_000)
    rerun.add_argument("--deadline-minutes", type=float, default=60.0)
    rerun.add_argument("--lease-wait-minutes", type=float, default=20.0)
    rerun.add_argument("--dry-run", action="store_true")
    rerun.add_argument(
        "--small-value-batch",
        action="store_true",
        help="Scan the next under-$5k high-likelihood batch only. Read-only. Caps the CU proxy to that batch.",
    )
    rerun.add_argument("--batch-size", type=int, default=75, help="Contracts in one small-value batch (default 75)")
    rerun.add_argument(
        "--queue",
        default="1",
        choices=["1", "2", "3"],
        help="Under-$5k queue. 1 is the current file. 2 is the follow-up. 3 is the balance-ranked batch. Default 1.",
    )
    rerun.add_argument(
        "--address",
        action="append",
        default=[],
        help="Scan these contracts in order with the scan-cycle lease. Repeatable. Does not read the under-$5k queues.",
    )
    rerun.add_argument("--json", action="store_true")

    high_prob = sub.add_parser(
        "high-prob-batch",
        help="Scan the next unscanned contracts at or above $5,000. Normal scan, then fork and fuzz only when heat is above 0. Does not read the under-$5k queues.",
    )
    high_prob.add_argument("--limit", type=int, default=300)
    high_prob.add_argument("--budget-cu", type=int, default=400_000)
    high_prob.add_argument("--deadline-minutes", type=float, default=300.0)
    high_prob.add_argument("--lease-wait-minutes", type=float, default=20.0)
    high_prob.add_argument("--dry-run", action="store_true")
    high_prob.add_argument("--json", action="store_true")

    held = sub.add_parser(
        "held-funds-batch",
        help="Measure ETH and major-token balances, then scan the richest unscanned vaults and pools. Does not read the under-$5k queues.",
    )
    held.add_argument("--limit", type=int, default=500)
    held.add_argument("--budget-cu", type=int, default=400_000)
    held.add_argument("--deadline-minutes", type=float, default=300.0)
    held.add_argument("--lease-wait-minutes", type=float, default=20.0)
    held.add_argument("--dry-run", action="store_true")
    held.add_argument("--json", action="store_true")

    backlog = sub.add_parser(
        "backlog-batch",
        help="Scan the new high-probability tranche plus every committed entry the matching command still treats as unscanned. Stops on the CU cap or a provider stop.",
    )
    backlog.add_argument("--budget-cu", type=int, default=8_000_000)
    backlog.add_argument("--deadline-minutes", type=float, default=300.0)
    backlog.add_argument("--lease-wait-minutes", type=float, default=20.0)
    backlog.add_argument("--dry-run", action="store_true")
    backlog.add_argument("--json", action="store_true")

    similar = sub.add_parser(
        "similarity-search",
        help="Rank functions by structural similarity. A neighbor is a lead and adds no heat.",
    )
    similar.add_argument("--source", required=True)
    similar.add_argument("--corpus", default="", help="JSON list of {id, source} confirmed or saved functions")
    similar.add_argument("--json", action="store_true")

    bridge = sub.add_parser(
        "bridge-note",
        help="Record a bridge, inbox, outbox, or messenger name. No call, heat stays 0.",
    )
    bridge.add_argument("--role", action="append", default=[])
    bridge.add_argument("--source", default="")
    bridge.add_argument("--json", action="store_true")

    messages = sub.add_parser(
        "message-match",
        help="Compare observed 32-byte message ids. Nothing is replayed, heat stays 0.",
    )
    messages.add_argument("--seen", action="append", default=[], help="chain:0x<64 hex>")
    messages.add_argument("--json", action="store_true")

    l2 = sub.add_parser(
        "l2-invariants",
        help="Compare an L2 header with its L1 head. A miss is a lead, heat stays 0.",
    )
    l2.add_argument("--chain", default="")
    l2.add_argument("--l2-head", default="")
    l2.add_argument("--l1-block", default="")
    l2.add_argument("--l1-head", default="")
    l2.add_argument("--json", action="store_true")

    graph = sub.add_parser(
        "system-graph",
        help="Link protocol roles across chains. No messages, heat stays 0.",
    )
    graph.add_argument("--part", action="append", default=[], help="chain:role:address")
    graph.add_argument("--json", action="store_true")

    proto = sub.add_parser(
        "protocol-invariants",
        help="Catalog properties for a vault and witness roles around it. Heat only on a local failure.",
    )
    proto.add_argument("--vault", default="")
    proto.add_argument("--strategy", default="")
    proto.add_argument("--oracle", default="")
    proto.add_argument("--router", default="")
    proto.add_argument("--json", action="store_true")

    rank = sub.add_parser(
        "learned-rank",
        help="Order contracts from lead counts. Ordering only, heat stays 0.",
    )
    rank.add_argument("--train", default=None, help="JSON list of labeled lead counts")
    rank.add_argument("--rows", default=None, help="JSON list of rows to order")
    rank.add_argument("--json", action="store_true")

    taint = sub.add_parser(
        "taint-flow",
        help="Name delegatecall and oracle-to-value flows in local source. Adds no heat.",
    )
    taint.add_argument("--source", default=None, help="local Solidity file")
    taint.add_argument("--json", action="store_true")

    reach = sub.add_parser(
        "cross-contract",
        help="Find an open entry that reaches another contract. A path adds no heat.",
    )
    reach.add_argument("--source", required=True)
    reach.add_argument("--address", default="")
    reach.add_argument("--rpc", default="", help="optional read-only eth_call for public address getters")
    reach.add_argument("--resolved", default="", help="JSON object of name to address")
    reach.add_argument("--json", action="store_true")

    maybe = sub.add_parser(
        "maybe-triage",
        help="Annotate a manual-review row. Heat may fall and cannot rise.",
    )
    maybe.add_argument("--heat", type=int, default=0)
    maybe.add_argument("--bucket", default="manual-review")
    maybe.add_argument("--lower", type=int, default=0)
    maybe.add_argument("--note", default="")
    maybe.add_argument("--json", action="store_true")

    pyro = sub.add_parser(
        "pyrometer",
        help="Pyrometer range analysis. High-confidence funds bounds are static evidence.",
    )
    pyro.add_argument("--source", default=None, help="local Solidity file")
    pyro.add_argument("--json", action="store_true")

    wake = sub.add_parser(
        "wake-detect",
        help="Run Ackee Wake when it is installed. This command stores names only.",
    )
    wake.add_argument("--source", default=None, help="local Solidity file")
    wake.add_argument("--json", action="store_true")

    fuzz = sub.add_parser(
        "wake-fuzz",
        help="Short Wake test run for a shortlist project that already has tests. Adds no heat.",
    )
    fuzz.add_argument("--project", required=True)
    fuzz.add_argument("--on-shortlist", action="store_true")
    fuzz.add_argument("--timeout", type=int, default=20)
    fuzz.add_argument("--json", action="store_true")

    ai = sub.add_parser(
        "explain",
        help="Phase E optional LLM triage note (skipped without API key; never adds heat)",
    )
    ai.add_argument("--finding-json", required=True, help="path to a finding JSON object")
    ai.add_argument("--address", default="")
    ai.add_argument("--json", action="store_true")
    ai.add_argument("--dry-run", action="store_true")

    mon = sub.add_parser(
        "monitor",
        help="Scan the curated master list (default) or, with --discover, seed recent creates",
    )
    mon.add_argument("--limit", type=int, default=1000, help="discovery mode only: max creates to enqueue")
    mon.add_argument("--persist", action="store_true", help="write alerts to eth_scan_alerts when remote store")
    mon.add_argument("--no-discover", action="store_true", help="discovery mode only: skip recent-deploy seeding")
    mon.add_argument(
        "--discover",
        action="store_true",
        help="opt into alchemy/RPC create discovery (off by default; master list is the feed)",
    )
    mon.add_argument("--reset", action="store_true", help="master-list mode: restart the cursor at rank 1")
    mon.add_argument("--list", dest="list_path", default=None, help="override master_candidates.json path")
    mon.add_argument("--list-id", default="all", help="all (default), list-1, or list-2")
    mon.add_argument(
        "--lookback-hours",
        type=int,
        default=2,
        help="dense RPC lookback for creates since last run (default 2h)",
    )
    mon.add_argument("--max-blocks", type=int, default=800, help="max blocks to walk during discovery")
    mon.add_argument(
        "--scan",
        type=int,
        default=1000,
        help="max Lane A scans after seeding; drains pending until empty/deadline (default 1000)",
    )
    mon.add_argument(
        "--workers",
        type=int,
        default=8,
        help="parallel Lane A workers (default 8; respects Etherscan/Alchemy pacing)",
    )
    mon.add_argument(
        "--deadline-minutes",
        type=float,
        default=40.0,
        help="stop claiming new scan batches this many minutes after start (default 40)",
    )
    mon.add_argument(
        "--allow-unverified",
        action="store_true",
        help="keep unverified creates even when ETHERSCAN_API_KEYS is set",
    )
    mon.add_argument("--json", action="store_true")
    mon.add_argument("--dry-run", action="store_true")

    ml = sub.add_parser(
        "master-list",
        help="Scan the curated master candidate list in rank order (tier, then USD)",
    )
    ml.add_argument("--workers", type=int, default=8, help="parallel Lane A workers (default 8)")
    ml.add_argument("--deadline-minutes", type=float, default=40.0, help="stop after N minutes (default 40)")
    ml.add_argument("--list-id", default="all", help="all (default), list-1, or list-2")
    ml.add_argument("--min-funds-usd", type=float, default=None, help="override the list's configured minimum")
    ml.add_argument("--max-funds-usd", type=float, default=None, help="override the list's configured maximum")
    ml.add_argument("--reset", action="store_true", help="restart the resume cursor at rank 1")
    ml.add_argument("--list", dest="list_path", default=None, help="override master_candidates.json path")
    ml.add_argument("--json", action="store_true")
    ml.add_argument("--dry-run", action="store_true")

    sd = sub.add_parser(
        "strong-deep",
        help="Deep-scan strong master-list candidates (engines are evidence; heat stays live-only)",
    )
    sd.add_argument("--workers", type=int, default=2, help="parallel candidates (default 2)")
    sd.add_argument("--deadline-minutes", type=float, default=40.0)
    sd.add_argument("--reset", action="store_true", help="restart the strong-deep cursor at rank 1")
    sd.add_argument("--list", dest="list_path", default=None)
    sd.add_argument("--json", action="store_true")
    sd.add_argument("--dry-run", action="store_true")

    disc = sub.add_parser(
        "discover",
        help="Seed queue from recent mainnet contract creations (read-only)",
    )
    disc.add_argument("--lookback-hours", type=int, default=2)
    disc.add_argument("--max-blocks", type=int, default=800)
    disc.add_argument("--max-results", type=int, default=1000)
    disc.add_argument("--enqueue", action="store_true", help="upsert discoveries as pending targets")
    disc.add_argument("--allow-unverified", action="store_true", help="keep creates even when not verified")
    disc.add_argument("--json", action="store_true")
    disc.add_argument("--dry-run", action="store_true")

    fresh = sub.add_parser(
        "fresh-deploys",
        help="Watch the chain head for brand-new contracts and enqueue funded ones (read-only)",
    )
    fresh.add_argument("--lookback-blocks", type=int, default=None, help="first-run lookback (default 50, ~10 min)")
    fresh.add_argument("--max-blocks", type=int, default=None, help="max blocks to walk this run (default 100)")
    fresh.add_argument("--min-funds-usd", type=float, default=None, help="override the $100 intake floor")
    fresh.add_argument("--reset", action="store_true", help="restart the block cursor at head-lookback")
    fresh.add_argument("--scan", type=int, default=0, help="after enqueue, scan up to N pending fresh-deploys")
    fresh.add_argument("--workers", type=int, default=4, help="parallel Lane A workers when --scan is set")
    fresh.add_argument("--deadline-minutes", type=float, default=4.0, help="stop starting new scans after N minutes")
    fresh.add_argument("--json", action="store_true")
    fresh.add_argument("--dry-run", action="store_true")

    bf = sub.add_parser(
        "backfill",
        help="Scan the master list (default) or, with --discover, the 30d create backfill",
    )
    bf.add_argument(
        "--discover",
        action="store_true",
        help="opt into historical create discovery (off by default)",
    )
    bf.add_argument("--id", default="mainnet-30d", help="backfill cursor id")
    bf.add_argument("--lookback-days", type=float, default=30.0)
    bf.add_argument("--chunk-blocks", type=int, default=2000)
    bf.add_argument("--workers", type=int, default=8)
    bf.add_argument("--deadline-minutes", type=float, default=40.0)
    bf.add_argument("--max-full-scans", type=int, default=200, help="discovery mode only: Lane A cap per job")
    bf.add_argument("--list-id", default="all", help="all (default), list-1, or list-2")
    bf.add_argument("--min-funds-usd", type=float, default=None, help="override the list's configured minimum")
    bf.add_argument("--max-funds-usd", type=float, default=None, help="override the list's configured maximum")
    bf.add_argument("--reset", action="store_true", help="restart the master-list cursor, or the block cursor in --discover mode")
    bf.add_argument("--json", action="store_true")
    bf.add_argument("--dry-run", action="store_true")

    blend = sub.add_parser(
        "blend",
        help="Fused Ityfuzz/Halmos/Medusa/Echidna lane (local simulation only)",
    )
    blend.add_argument("--address", default="", help="0x… on-demand target")
    blend.add_argument("--list", dest="list_id", default=None, help="list-1, list-2, or all")
    blend.add_argument("--fixture", default=None, help="leaky, safe, leaky-strategy, evidence-only, incentive")
    blend.add_argument("--catalog", action="store_true", help="print list counts and engine pins")
    blend.add_argument("--select", action="store_true", help="print one page of a named list")
    blend.add_argument("--offset", type=int, default=0)
    blend.add_argument("--limit", type=int, default=40)
    blend.add_argument("--timeout", type=int, default=90)
    blend.add_argument("--json", action="store_true")

    static = sub.add_parser(
        "static-analyze",
        help="Slither, Aderyn, and Semgrep on verified source (timeouts, no broadcast)",
    )
    static.add_argument("--address", default="", help="0x… fetched from Sourcify, then Etherscan")
    static.add_argument("--source", default="", help="local Solidity file; skips the fetch")
    static.add_argument("--timeout", type=int, default=60, help="per-engine seconds, clamped to 5–180")
    static.add_argument("--json", action="store_true")
    static.add_argument("--dry-run", action="store_true")

    layout = sub.add_parser(
        "source-layout",
        help="Sourcify metadata and storage layout, then Etherscan source (no broadcast)",
    )
    layout.add_argument("--address", required=True, help="0x…")
    layout.add_argument("--json", action="store_true")
    layout.add_argument("--dry-run", action="store_true")

    decoded = sub.add_parser(
        "storage-decode",
        help="Decode static layout slots from a local anvil snapshot. Adds no heat.",
    )
    decoded.add_argument("--address", required=True)
    decoded.add_argument("--fork-url", required=True, help="loopback anvil URL; a public URL is refused")
    decoded.add_argument("--layout", required=True, help="JSON file of storage layout rows")
    decoded.add_argument("--json", action="store_true")

    upgrade = sub.add_parser(
        "upgrade-layout",
        help="Diff two storage layouts for an unsafe upgrade. A clash adds heat.",
    )
    upgrade.add_argument("--before", required=True, help="JSON layout of the previous implementation")
    upgrade.add_argument("--after", required=True, help="JSON layout of the next implementation")
    upgrade.add_argument("--json", action="store_true")

    external = sub.add_parser(
        "external-suites",
        help="Thin fork harness for the external AGPL ERC-4626 suites (no broadcast)",
    )
    external.add_argument("--address", required=True, help="vault 0x…")
    external.add_argument("--asset", default="", help="underlying asset 0x…")
    external.add_argument("--class", dest="contract_class", default="", help="skip unless this is an ERC-4626")
    external.add_argument("--fork-url", default="http://127.0.0.1:8545", help="used only with --run, and only if it is local")
    external.add_argument("--run", action="store_true", help="run forge on a local anvil fork")
    external.add_argument("--json", action="store_true")
    external.add_argument("--write-dir", default="", help="work directory; default is the scanner work dir")

    weird = sub.add_parser(
        "weird-tokens",
        help="Original vault-accounting probes for unusual tokens (no broadcast)",
    )
    weird.add_argument("--address", required=True, help="vault 0x…")
    weird.add_argument("--asset", default="", help="underlying token, only for a local decimals() read")
    weird.add_argument("--vault-source", default="", help="local Solidity file for the vault or adapter")
    weird.add_argument("--asset-source", default="", help="local Solidity file for the token")
    weird.add_argument("--decimals", type=int, default=None)
    weird.add_argument("--fork-url", default="", help="local anvil only, one decimals() read, never printed")
    weird.add_argument("--json", action="store_true")

    seq = sub.add_parser(
        "sequence-invariants",
        help="Multi-call ERC-4626 conservation model (no chain, no broadcast)",
    )
    seq.add_argument("--model", default="fair", help="fair, dilute, inflation, leaky, or short")
    seq.add_argument("--json", action="store_true")

    pert = sub.add_parser(
        "perturb-invariants",
        help="Rerun sequence invariants with a dealt balance and a perturbed price (no broadcast)",
    )
    pert.add_argument("--json", action="store_true")

    corp = sub.add_parser(
        "corpus-scan",
        help="Match SWC and incident-family patterns in source (no writeups, no broadcast)",
    )
    corp.add_argument("--source", required=True, help="local Solidity file")
    corp.add_argument("--json", action="store_true")

    clones = sub.add_parser(
        "clone-match",
        help="Match runtime bytecode to a known-exploited hash index (no broadcast)",
    )
    clones.add_argument("--code-file", required=True, help="file containing runtime bytecode hex")
    clones.add_argument("--index", default="", help="JSON index; default data/exploit_bytecode_index.json")
    clones.add_argument("--json", action="store_true")

    surface = sub.add_parser(
        "bytecode-surface",
        help="Union evmole and whatsabi selectors for an unverified contract (no broadcast)",
    )
    surface.add_argument("--code-file", required=True, help="file containing runtime bytecode hex")
    surface.add_argument("--json", action="store_true")
    surface.add_argument("--write-dir", default="", help="write the local harness inputs here")

    specs = sub.add_parser(
        "protocol-specs",
        help="Protocol invariants for one verified shortlist contract. No key uses a template. Heat stays 0.",
    )
    specs.add_argument("--address", required=True, help="0x…")
    specs.add_argument("--source", required=True, help="verified Solidity file")
    specs.add_argument("--abi", default="", help="optional ABI JSON file")
    specs.add_argument("--on-shortlist", action="store_true")
    specs.add_argument("--verified", action="store_true")
    specs.add_argument("--cache-dir", default="", help="cache directory keyed by source hash")
    specs.add_argument("--write-dir", default="", help="where to write engine inputs")
    specs.add_argument("--run", action="store_true", help="start a local engine binary when one is installed")
    specs.add_argument("--json", action="store_true")

    replay = sub.add_parser(
        "exploit-replay",
        help="Score a sample of external incident headers. No exploit bodies. Heat stays 0.",
    )
    replay.add_argument("--checkout", required=True, help="DeFiHackLabs directory outside this repo")
    replay.add_argument("--sample", type=int, default=15, help="incidents this run, clamped to 1–20")
    replay.add_argument("--fetch-source", action="store_true", help="read Sourcify for the victim address")
    replay.add_argument("--cu-cap", type=int, default=4000, help="Alchemy compute units for historical code reads")
    replay.add_argument("--json", action="store_true")

    watch = sub.add_parser(
        "watch-shaped",
        help="Rank fresh TVL and flag mined flash-loan shapes. No mempool. Heat stays 0.",
    )
    watch.add_argument("--creates", default="", help="JSON list of fresh contracts with funds_usd")
    watch.add_argument("--receipts", default="", help="JSON list of mined receipts")
    watch.add_argument("--watched", default="", help="comma-separated addresses")
    watch.add_argument("--index", default="", help="JSON bytecode index of address and runtime_hash")
    watch.add_argument("--hashes", default="", help="JSON object of address to runtime hash")
    watch.add_argument("--blocks", type=int, default=0, help="mined lookback when ETH_RPC_URL is set; 0 stays offline")
    watch.add_argument("--enqueue", action="store_true", help="upsert the queue as fresh-deploy targets")
    watch.add_argument("--json", action="store_true")

    flow = sub.add_parser(
        "fund-flow",
        help="External calls, approvals, and value edges. The score is a lead and adds no heat.",
    )
    flow.add_argument("--address", default="", help="0x… target")
    flow.add_argument("--source", default="", help="local Solidity file")
    flow.add_argument("--selectors", default="", help="comma-separated bytecode selectors")
    flow.add_argument("--json", action="store_true")

    system = sub.add_parser(
        "system-fork",
        help="Name fund-flow dependencies for a loopback anvil. Heat stays 0.",
    )
    system.add_argument("--address", required=True, help="0x… target")
    system.add_argument("--source", required=True, help="verified Solidity file")
    system.add_argument("--on-shortlist", action="store_true")
    system.add_argument("--verified", action="store_true")
    system.add_argument("--fork-url", default="", help="loopback anvil URL; a public URL is refused and never printed")
    system.add_argument("--run", action="store_true", help="read eth_getCode on that loopback anvil")
    system.add_argument("--write-dir", default="", help="where to write the dependency set and the view test")
    system.add_argument("--json", action="store_true")

    corpus = sub.add_parser(
        "fuzz-corpus",
        help="Name an Actions cache for fuzzer seeds. Nothing is started. Heat stays 0.",
    )
    corpus.add_argument("--source", required=True, help="local Solidity file")
    corpus.add_argument("--run-id", default="local", help="short token appended to the cache key")
    corpus.add_argument("--write-dir", default="", help="where to write the corpus directories and plan.json")
    corpus.add_argument("--json", action="store_true")

    disclose = sub.add_parser(
        "disclose",
        help="Write a disclosure draft. Nothing is sent. Heat stays 0.",
    )
    disclose.add_argument("--address", default="", help="0x… target")
    disclose.add_argument("--domain", default="", help="public host for a security.txt GET")
    disclose.add_argument("--slug", default="", help="public Immunefi and Cantina slug")
    disclose.add_argument("--status", default="unreviewed", help="unreviewed, reviewing, fp, or credible")
    disclose.add_argument("--note", default="", help="short note; exploit text is refused")
    disclose.add_argument("--lookup", action="store_true", help="GET security.txt and do not send it anywhere")
    disclose.add_argument("--write-dir", default="", help="where to write the draft")
    disclose.add_argument("--json", action="store_true")

    archive = sub.add_parser(
        "archive-plan",
        help="Choose an archive RPC or fall back to the current one. Nothing is probed. Heat stays 0.",
    )
    archive.add_argument("--historical", action="store_true", help="prefer ARCHIVE_RPC_URL for an old block")
    archive.add_argument("--method", default="", help="JSON-RPC method name; send methods are refused")
    archive.add_argument("--json", action="store_true")

    args, rest = p.parse_known_args(argv)
    if args.cmd == "surface":
        return surface_main(rest)
    if args.cmd == "research":
        from eth_scanner.research.cli import main as research_main
        return research_main(rest)
    if args.cmd == "blend":
        return _run_blend_cli(args)

    settings = load_settings()
    if getattr(args, "dry_run", False):
        settings.dry_run = True
    store = open_store(settings)

    if args.cmd == "requeue-stale":
        import json as _json
        from eth_scanner.desk.stale_rescan import apply_stale, plan_stale
        runs = _json.loads(Path(args.runs).read_text(encoding="utf-8"))
        if not isinstance(runs, list):
            print("requeue-stale: --runs must be a JSON list", file=sys.stderr)
            return 2
        planned = plan_stale(runs)
        if args.dry_run:
            print(_json.dumps(planned, indent=2))
            return 0
        applied = apply_stale(store, [row["address"] for row in planned])
        print(_json.dumps({"planned": len(planned), "requeued": applied}, indent=2))
        return 0

    if args.cmd == "solana-discover":
        import json as _json
        from eth_scanner.chains.solana_discover import discover as _solana_discover
        from eth_scanner.chains.solana_discover import enqueue as _solana_enqueue
        from eth_scanner.types import DEFAULT_MIN_FUNDS_USD
        floor = float(args.min_usd) if args.min_usd is not None else DEFAULT_MIN_FUNDS_USD
        report = _solana_discover(limit=int(args.limit or 20), min_usd=floor)
        saved: list[str] = []
        if not args.dry_run:
            saved = _solana_enqueue(store, report)
        out = {
            "chain": report["chain"],
            "heat_contribution": report["heat_contribution"],
            "rpc": report["rpc"],
            "degraded": report["degraded"],
            "candidates": len(report["candidates"]),
            "enqueued": saved,
            "sample": [
                {"name": row["name"], "address": row["address"], "funds_usd": row["funds_usd"]}
                for row in report["candidates"][:10]
            ],
        }
        print(_json.dumps(out, indent=2))
        return 0

    if args.cmd == "solana-inspect":
        import json as _json
        from eth_scanner.chains.solana_static import inspect_program
        report = inspect_program(
            args.address,
            source=args.source,
            run_tools=bool(args.tools),
        )
        print(_json.dumps(report, indent=2))
        return 0

    if args.cmd == "solana-sim":
        import json as _json
        from eth_scanner.chains.solana_sim import plan_sim
        report = plan_sim(
            args.address,
            rpc=args.rpc or "",
            clones=list(args.clone or []),
            execute=bool(args.run),
        )
        print(_json.dumps(report, indent=2))
        return 0

    if args.cmd == "evm-chains":
        import json as _json
        from eth_scanner.chains.evm import describe_all
        print(_json.dumps(describe_all(), indent=2))
        return 0

    if args.cmd == "evm-discover":
        import json as _json
        from eth_scanner.chains.evm_discover import discover as _evm_discover
        from eth_scanner.chains.evm_discover import enqueue as _evm_enqueue
        from eth_scanner.types import DEFAULT_MIN_FUNDS_USD
        floor = float(args.min_usd) if args.min_usd is not None else DEFAULT_MIN_FUNDS_USD
        report = _evm_discover(args.chain, limit=int(args.limit or 10), min_usd=floor)
        saved = {"enqueued": [], "skipped": []}
        if not args.dry_run and not report.get("refused"):
            saved = _evm_enqueue(store, report)
        out = {
            "chain": report.get("chain"),
            "refused": report.get("refused", False),
            "heat_contribution": 0,
            "min_usd": report.get("min_usd"),
            "degraded": report.get("degraded"),
            "daily_scans": report.get("daily_scans"),
            "monthly_cu": report.get("monthly_cu"),
            "ethereum_monthly_cu": report.get("ethereum_monthly_cu"),
            "within_cap": report.get("within_cap"),
            "candidates": len(report.get("candidates") or []),
            "enqueued": saved.get("enqueued") or [],
            "skipped": saved.get("skipped") or [],
            "sample": [
                {
                    "name": row.get("name"),
                    "address": row.get("address"),
                    "funds_usd": row.get("funds_usd"),
                    "has_code": row.get("has_code"),
                }
                for row in (report.get("candidates") or [])[:10]
            ],
        }
        print(_json.dumps(out, indent=2))
        return 0

    if args.cmd == "evm-fork":
        import json as _json
        from eth_scanner.chains.fork_plan import plan_fork
        report = plan_fork(args.chain, execute=bool(args.run))
        print(_json.dumps(report, indent=2))
        return 0 if not report.get("refused") else 2

    if args.cmd == "evm-source":
        import json as _json
        from eth_scanner.chains.source_verify import source_status
        report = source_status(args.chain, args.address)
        print(_json.dumps(report, indent=2))
        return 0

    if args.cmd == "evm-semantics":
        import json as _json
        from eth_scanner.chains.evm import call_with_backoff
        from eth_scanner.chains.evm_discover import _rpc_call
        from eth_scanner.chains.evm_semantics import interpret_block, scan_bsc_forks
        try:
            header = call_with_backoff(
                args.chain,
                "eth_getBlockByNumber",
                ["latest", False],
                rpc=_rpc_call,
            )
            report = interpret_block(args.chain, header)
        except Exception as exc:  # noqa: BLE001
            report = {
                "chain": args.chain,
                "heat_contribution": 0,
                "degraded": True,
                "l1_source": "unknown",
                "rpc_error": type(exc).__name__,
                "note": "Block header was not read. L1 and L2 numbers stay unknown.",
            }
        if args.source:
            text = Path(args.source).read_text(encoding="utf-8", errors="replace")
            report["fork_flags"] = scan_bsc_forks(text)
        print(_json.dumps(report, indent=2))
        return 0

    if args.cmd == "decompile-funded":
        import json as _json
        from eth_scanner.decompile.heimdall import decompile_unverified_funded
        report = decompile_unverified_funded(
            args.address,
            funds_usd=args.funds,
            verified=bool(args.verified),
            bytecode=args.bytecode or "",
        )
        shown = {k: v for k, v in report.items() if k != "content"}
        shown["content_chars"] = len(report.get("content") or "")
        print(_json.dumps(shown, indent=2))
        return 0

    if args.cmd == "decompile-shortlist":
        import json as _json
        from eth_scanner.decompile.heimdall import decompile_shortlist
        report = decompile_shortlist(
            args.address,
            on_shortlist=bool(args.on_shortlist),
            verified=bool(args.verified),
            bytecode=args.bytecode or "",
        )
        public = {
            "address": report.get("address"),
            "status": report.get("skipped") or ("ran" if report.get("ran") else "skipped"),
            "tool": report.get("tool"),
            "leads": [row.get("id") for row in (report.get("leads") or [])],
            "heat": report.get("heat"),
            "pin": (report.get("pin") or {}).get("version"),
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print(
                "decompile-shortlist %s status=%s leads=%d heat=%s"
                % (public["address"], public["status"], len(public["leads"]), public["heat"])
            )
        return 0

    if args.cmd == "certora-check":
        import json as _json
        from eth_scanner.logic.certora_prover import run_certora
        source = Path(args.source).read_text(encoding="utf-8", errors="replace")
        report = run_certora(
            address=str(args.address),
            source=source,
            kind=str(args.kind),
            on_shortlist=bool(args.on_shortlist),
            verified=bool(args.verified),
            timeout_s=int(args.timeout or 120),
        )
        public = {
            "status": report.get("status"),
            "address": report.get("address"),
            "kind": report.get("kind"),
            "violated": [row.get("id") for row in (report.get("violated") or [])],
            "heat": report.get("heat"),
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print(
                "certora-check %s status=%s heat=%s"
                % (public["address"] or args.address, public["status"], public["heat"])
            )
        return 0 if public["status"] != "invalid" else 2

    if args.cmd == "smt-check":
        import json as _json
        from eth_scanner.engines.smt_checker import run_smt
        from eth_scanner.heat import evidence_heat
        text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        report = run_smt(
            text,
            on_shortlist=bool(args.on_shortlist),
            engine=str(args.engine or "chc"),
            timeout_s=int(args.timeout or 10),
        )
        heat, breakdown = evidence_heat(
            funds_usd=None,
            invariant_results=[],
            smt={"ran": bool(report.get("ran")), "points": report.get("points") or 0},
        )
        public = {
            "status": report.get("status"),
            "ran": report.get("ran"),
            "violations": report.get("violations") or [],
            "heat": heat,
            "smt_evidence": breakdown.get("smt_evidence"),
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print("smt-check status=%s heat=%s" % (public["status"], public["heat"]))
        return 0

    if args.cmd == "hevm-value":
        import json as _json
        from eth_scanner.logic.hevm_value import run_hevm_value
        report = run_hevm_value(
            address=str(args.address),
            on_shortlist=bool(args.on_shortlist),
            fork_url=str(args.fork_url or ""),
            bytecode=str(args.bytecode or ""),
            owner=str(args.owner or ""),
            timeout_s=int(args.timeout or 30),
        )
        public = {
            "status": report.get("status"),
            "address": report.get("address"),
            "selector": report.get("selector"),
            "confirmed": report.get("confirmed"),
            "heat": report.get("heat"),
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print(
                "hevm-value %s status=%s heat=%s"
                % (public["address"] or args.address, public["status"], public["heat"])
            )
        return 0 if public["status"] != "invalid" else 2

    if args.cmd == "defihacklabs-index":
        import json as _json
        from eth_scanner.benchmark.defihacklabs import index_report
        from eth_scanner.benchmark.eval import load_labeled
        try:
            labeled = list((load_labeled().get("entries") or []))
        except OSError:
            labeled = []
        print(_json.dumps(index_report(labeled), indent=2))
        return 0

    if args.cmd == "defihacklabs-recall":
        import json as _json
        from eth_scanner.benchmark.incident_recall import live_report
        print(_json.dumps(live_report(), indent=2))
        return 0

    if args.cmd == "advanced-invariants":
        import json as _json
        from eth_scanner.advanced.invariants import report as invariant_report
        print(_json.dumps(invariant_report(), indent=2))
        return 0

    if args.cmd == "fork-sensitivity":
        import json as _json
        from eth_scanner.advanced.fork_sensitivity import compare_view
        print(_json.dumps(compare_view(args.url, args.address or ("0x" + "00" * 20)), indent=2))
        return 0

    if args.cmd == "rescore-evidence":
        import json as _json
        import os
        from eth_scanner import config as _config
        from eth_scanner.engines import rescore as _rescore
        from eth_scanner.store import supabase as _supabase
        settings = _config.load_settings()
        rpc = (os.environ.get("ETH_RPC_URL") or "").strip()
        if not rpc or not settings.persist_remote:
            print(_json.dumps({
                "status": "skipped",
                "reason": "ETH_RPC_URL or Supabase is unset",
                "updated": 0,
                "heat_contribution": 0,
            }, indent=2))
            return 0
        print(_json.dumps(_rescore.rescore_rows(_supabase.open_store(settings), rpc, limit=max(1, args.limit)), indent=2))
        return 0

    if args.cmd == "signal-rerun":
        import json as _json
        import os
        from eth_scanner.desk.signal_rerun import run_signal_rerun
        os.environ["ETH_SCANNER_FORK_VERIFY"] = "1"
        os.environ["ETH_SCANNER_FORK_VERIFY_REDACT"] = "1"
        os.environ.setdefault("ETH_SCANNER_FUZZ_MIN_HEAT", "0")
        report = run_signal_rerun(
            store,
            settings,
            budget_cu=max(0, int(args.budget_cu)),
            deadline_s=max(60.0, float(args.deadline_minutes) * 60.0),
            lease_wait_s=max(0.0, float(args.lease_wait_minutes) * 60.0),
            dry_run=bool(args.dry_run),
            small_value_batch=bool(args.small_value_batch),
            batch_size=max(0, int(args.batch_size)),
            queue_id=str(args.queue or "1"),
            addresses=[str(item) for item in (args.address or [])],
        )
        print(_json.dumps(report, indent=2, default=str))
        return 0

    if args.cmd == "high-prob-batch":
        import json as _json
        from eth_scanner.desk.high_prob import run_high_prob_batch
        report = run_high_prob_batch(
            store,
            settings,
            limit=max(0, int(args.limit)),
            budget_cu=max(0, int(args.budget_cu)),
            deadline_s=max(60.0, float(args.deadline_minutes) * 60.0),
            lease_wait_s=max(0.0, float(args.lease_wait_minutes) * 60.0),
            dry_run=bool(args.dry_run),
        )
        print(_json.dumps(report, indent=2, default=str))
        return 0

    if args.cmd == "backlog-batch":
        import json as _json
        from eth_scanner.desk.backlog import run_backlog_batch
        report = run_backlog_batch(
            store,
            settings,
            budget_cu=max(0, int(args.budget_cu)),
            deadline_s=max(60.0, float(args.deadline_minutes) * 60.0),
            lease_wait_s=max(0.0, float(args.lease_wait_minutes) * 60.0),
            dry_run=bool(args.dry_run),
        )
        print(_json.dumps(report, indent=2, default=str))
        return 0

    if args.cmd == "held-funds-batch":
        import json as _json
        from eth_scanner.desk.held_funds import run_held_funds_batch
        report = run_held_funds_batch(
            store,
            settings,
            limit=max(0, int(args.limit)),
            budget_cu=max(0, int(args.budget_cu)),
            deadline_s=max(60.0, float(args.deadline_minutes) * 60.0),
            lease_wait_s=max(0.0, float(args.lease_wait_minutes) * 60.0),
            dry_run=bool(args.dry_run),
        )
        print(_json.dumps(report, indent=2, default=str))
        return 0

    if args.cmd == "similarity-search":
        import json as _json
        from eth_scanner.similarity.index import index_sources, search
        text = open(args.source, encoding="utf-8").read()
        extra = []
        if args.corpus:
            extra = _json.loads(open(args.corpus, encoding="utf-8").read())
        print(_json.dumps(search(text, index_sources(extra if isinstance(extra, list) else [])), indent=2))
        return 0

    if args.cmd == "bridge-note":
        import json as _json
        from eth_scanner.advanced.bridge_note import bridge_note
        text = ""
        if args.source:
            try:
                text = open(args.source, encoding="utf-8").read()
            except OSError:
                print(_json.dumps({
                    "status": "skipped",
                    "reason": "source missing",
                    "roles": [],
                    "names": [],
                    "heat_contribution": 0,
                }, indent=2))
                return 0
        print(_json.dumps(bridge_note(args.role or [], text), indent=2))
        return 0

    if args.cmd == "message-match":
        import json as _json
        from eth_scanner.advanced.message_match import message_match
        seen = []
        for raw in args.seen or []:
            chain, ident = (raw.split(":", 1) + [""])[:2]
            seen.append({"chain": chain, "id": ident})
        print(_json.dumps(message_match(seen), indent=2))
        return 0

    if args.cmd == "l2-invariants":
        import json as _json
        from eth_scanner.advanced.l2_invariants import l2_invariants
        print(_json.dumps(l2_invariants(
            args.chain,
            l2_head=args.l2_head,
            l1_block=args.l1_block,
            l1_head=args.l1_head,
        ), indent=2))
        return 0

    if args.cmd == "system-graph":
        import json as _json
        from eth_scanner.advanced.system_graph import system_graph
        parts = []
        for raw in args.part or []:
            chain, role, address = (raw.split(":", 2) + ["", "", ""])[:3]
            parts.append({"chain": chain, "role": role, "address": address})
        print(_json.dumps(system_graph(parts), indent=2))
        return 0

    if args.cmd == "protocol-invariants":
        import json as _json
        from eth_scanner.advanced.protocol import protocol_report
        parts = {
            role: getattr(args, role)
            for role in ("vault", "strategy", "oracle", "router")
            if getattr(args, role)
        }
        if not parts:
            print(_json.dumps({
                "status": "skipped",
                "reason": "no protocol parts",
                "kept": [],
                "heat_contribution": 0,
            }, indent=2))
            return 0
        print(_json.dumps(protocol_report(parts), indent=2))
        return 0

    if args.cmd == "learned-rank":
        import json as _json
        from eth_scanner.advanced.rank import learn_order
        if not args.train:
            print(_json.dumps({
                "status": "skipped",
                "reason": "no training rows",
                "weight": 0,
                "order": [],
                "heat_contribution": 0,
            }, indent=2))
            return 0
        train = _json.loads(Path(args.train).read_text(encoding="utf-8"))
        rows = _json.loads(Path(args.rows).read_text(encoding="utf-8")) if args.rows else []
        print(_json.dumps(learn_order(train, rows), indent=2))
        return 0

    if args.cmd == "taint-flow":
        import json as _json
        from eth_scanner.advanced.taint import taint_report
        text = ""
        if args.source:
            text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        print(_json.dumps(taint_report(text), indent=2))
        return 0

    if args.cmd == "cross-contract":
        import json as _json
        from eth_scanner.advanced.reachability import reachability_report
        text = open(args.source, encoding="utf-8").read()
        resolved = {}
        if args.resolved:
            loaded = _json.loads(open(args.resolved, encoding="utf-8").read())
            if isinstance(loaded, dict):
                resolved = {str(k): str(v) for k, v in loaded.items()}
        caller = None
        if args.rpc and args.address:
            from eth_scanner.ingest.rpc_client import rpc_call

            def caller(to: str, data: str) -> str:
                result = rpc_call(args.rpc, "eth_call", [{"to": to, "data": data}, "latest"], timeout_s=8)
                return result if isinstance(result, str) else ""

        print(_json.dumps(reachability_report(text, resolved=resolved, address=args.address, call=caller), indent=2))
        return 0

    if args.cmd == "maybe-triage":
        import json as _json
        from eth_scanner.advanced.triage import triage_report
        print(_json.dumps(triage_report(
            heat=args.heat,
            bucket=args.bucket,
            lower_by=args.lower,
            note=args.note,
        ), indent=2))
        return 0

    if args.cmd == "pyrometer":
        import json as _json
        from eth_scanner.engines.pyrometer_runner import run_pyrometer
        text = ""
        if args.source:
            text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        report = run_pyrometer(text)
        public = {
            "status": report.get("status"),
            "ranges": report.get("ranges") or [],
            "heat_contribution": report.get("heat_contribution"),
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print("pyrometer status=%s heat=%s" % (public["status"], public["heat_contribution"]))
        return 0

    if args.cmd == "wake-detect":
        import json as _json
        from eth_scanner.engines.wake_runner import run_wake
        text = ""
        if args.source:
            text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        print(_json.dumps(run_wake(text), indent=2))
        return 0

    if args.cmd == "wake-fuzz":
        import json as _json
        from eth_scanner.engines.wake_runner import run_wake_fuzz
        report = run_wake_fuzz(
            str(args.project),
            on_shortlist=bool(args.on_shortlist),
            timeout_s=int(args.timeout or 20),
        )
        public = {
            "status": report.get("status"),
            "ran": report.get("ran"),
            "heat": report.get("heat"),
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print("wake-fuzz status=%s heat=%s" % (public["status"], public["heat"]))
        return 0

    if args.cmd == "strong-deep" or (
        args.cmd == "deep" and not args.discover and not args.address
    ):
        return _run_strong_deep_cli(args, settings, store)

    if args.cmd in {"master-list", "monitor", "backfill"} and not (
        (args.cmd == "monitor" and args.discover)
        or (args.cmd == "backfill" and args.discover)
    ):
        if args.cmd == "monitor" and int(getattr(args, "scan", 0) or 0) > 0:
            print(
                "monitor: master-list feed has no per-run cap (--scan ignored); resume cursor covers the rest",
                file=sys.stderr,
            )
        if args.cmd == "backfill":
            print(
                "backfill: master-list feed (pass --discover for historical create walk)",
                file=sys.stderr,
            )
        return _run_master_list_cli(args, settings, store)

    if args.cmd == "deep":
        from eth_scanner.deep.worker import run_deep_claim, run_deep_one
        engines = [e.strip() for e in str(args.engines or "").split(",") if e.strip()]
        reports: list[dict[str, Any]] = []
        source_text: Optional[str] = None
        if args.source:
            source_text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        if args.claim and args.claim > 0:
            reports.extend(run_deep_claim(
                limit=int(args.claim),
                settings=settings,
                store=store,
                engines=engines,
                timeout_s=int(args.timeout),
            ))
        for raw in args.address:
            reports.append(run_deep_one(
                raw,
                settings=settings,
                store=store,
                source_text=source_text,
                engines=engines,
                timeout_s=int(args.timeout),
            ))
        if not reports:
            print("deep: pass --claim N and/or --address 0x…", file=sys.stderr)
            return 2
        if args.json:
            print(json.dumps(reports if len(reports) > 1 else reports[0], indent=2))
        else:
            for rep in reports:
                print(
                    "%s status=%s findings=%d multi_engine=%s"
                    % (
                        rep.get("address"),
                        rep.get("status"),
                        len(rep.get("findings") or []),
                        (rep.get("agreement") or {}).get("multi_engine_clusters"),
                    )
                )
        return 0

    if args.cmd == "static-analyze":
        from eth_scanner.logic.static_run import clamp_timeout, run_static_command
        if not args.address and not args.source:
            print("static-analyze: pass --address and/or --source", file=sys.stderr)
            return 2
        source_text = ""
        if args.source:
            source_text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        report = run_static_command(
            address=str(args.address or ""),
            source=source_text,
            timeout_s=clamp_timeout(args.timeout),
            cache_dir=settings.work_dir / "source-cache",
            store=store,
        )
        if args.json:
            print(json.dumps(report, indent=2))
        else:
            print(
                "static-analyze %s via=%s heat=%s static=%s engines=%d stored=%s"
                % (
                    report.get("address") or "(local)",
                    report.get("source_via") or "none",
                    report.get("heat"),
                    report.get("static_evidence"),
                    len(report.get("engines") or []),
                    (report.get("store") or {}).get("saved"),
                )
            )
        return 0

    if args.cmd == "storage-decode":
        from eth_scanner.chain.storage_fidelity import read_snapshot
        try:
            loaded = json.loads(Path(args.layout).read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            print(json.dumps({
                "status": "invalid",
                "heat": 0,
                "note": "Layout file is not JSON.",
            }, indent=2))
            return 2
        rows = loaded.get("storage_layout") if isinstance(loaded, dict) else loaded
        if not isinstance(rows, list):
            rows = []
        report = read_snapshot(str(args.address), rows, str(args.fork_url or ""))
        public = {
            "status": report.get("status"),
            "address": report.get("address"),
            "values": report.get("values") or [],
            "heat": report.get("heat"),
            "note": report.get("note"),
        }
        if args.json:
            print(json.dumps(public, indent=2))
        else:
            print(
                "storage-decode %s status=%s values=%d heat=%s"
                % (public["address"], public["status"], len(public["values"]), public["heat"])
            )
        return 0 if public["status"] != "invalid" else 2

    if args.cmd == "upgrade-layout":
        from eth_scanner.logic.upgrade_layout import compare_layouts

        def _rows(path: str):
            try:
                loaded = json.loads(Path(path).read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                return None
            rows = loaded.get("storage_layout") if isinstance(loaded, dict) else loaded
            return rows if isinstance(rows, list) else None

        before = _rows(args.before)
        after = _rows(args.after)
        if before is None or after is None:
            print(json.dumps({
                "status": "invalid",
                "heat": 0,
                "note": "Layout file is not JSON.",
            }, indent=2))
            return 2
        report = compare_layouts(before, after)
        public = {
            "status": report.get("status"),
            "clashes": [
                {"kind": row.get("kind"), "label": row.get("label")}
                for row in (report.get("clashes") or [])
            ],
            "heat": report.get("heat"),
            "note": report.get("note"),
        }
        if args.json:
            print(json.dumps(public, indent=2))
        else:
            print("upgrade-layout status=%s clashes=%d heat=%s" % (
                public["status"], len(public["clashes"]), public["heat"],
            ))
        return 0

    if args.cmd == "source-layout":
        from eth_scanner.heat import evidence_heat
        from eth_scanner.logic.source_fetch import fetch_verified_source
        fetched = fetch_verified_source(
            str(args.address),
            cache_dir=settings.work_dir / "source-cache",
        )
        _heat, breakdown = evidence_heat(
            funds_usd=None,
            invariant_results=[],
            source_record=fetched,
        )
        payload = {
            "address": fetched.get("address"),
            "via": fetched.get("via") or "",
            "verified": bool(fetched.get("verified")),
            "cached": bool(fetched.get("cached")),
            "metadata": fetched.get("metadata") or {},
            "storage_layout": fetched.get("storage_layout") or [],
            "storage_slots": breakdown.get("storage_slots", 0),
            "heat": 0,
            "heat_contribution": 0,
            "note": fetched.get("note") or "Layout and metadata add no heat.",
        }
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            print(
                "source-layout %s via=%s slots=%s compiler=%s"
                % (
                    payload["address"],
                    payload["via"] or "none",
                    payload["storage_slots"],
                    (payload["metadata"] or {}).get("compiler") or "none",
                )
            )
        return 0

    if args.cmd == "external-suites":
        from eth_scanner.logic.external_suites import prepare_external_suites
        dest = Path(args.write_dir) if args.write_dir else settings.work_dir / "external-suites"
        report = prepare_external_suites(
            vault=str(args.address),
            asset=str(args.asset or ""),
            dest=dest,
            fork_url="" if not args.run else str(args.fork_url or ""),
            run=bool(args.run),
            contract_class=str(args.contract_class or ""),
        )
        public = {
            "status": report.get("status"),
            "vault": report.get("vault"),
            "asset": report.get("asset"),
            "erc4626": report.get("erc4626"),
            "crytic": report.get("crytic"),
            "properties": report.get("properties") or [],
            "results": report.get("results") or [],
            "heat": report.get("heat"),
            "note": report.get("note"),
        }
        if args.json:
            print(json.dumps(public, indent=2))
        else:
            print(
                "external-suites %s status=%s erc4626=%s crytic=%s heat=%s"
                % (
                    public["vault"] or args.address,
                    public["status"],
                    public["erc4626"],
                    public["crytic"],
                    public["heat"],
                )
            )
        return 0 if public["status"] != "invalid" else 2

    if args.cmd == "weird-tokens":
        from eth_scanner.logic.weird_tokens import run_weird_probes
        vault_source = ""
        asset_source = ""
        if args.vault_source:
            vault_source = Path(args.vault_source).read_text(encoding="utf-8", errors="replace")
        if args.asset_source:
            asset_source = Path(args.asset_source).read_text(encoding="utf-8", errors="replace")
        report = run_weird_probes(
            vault=str(args.address),
            vault_source=vault_source,
            asset_source=asset_source,
            decimals=args.decimals,
            fork_url=str(args.fork_url or ""),
            asset=str(args.asset or ""),
        )
        public = {
            "status": report.get("status"),
            "vault": report.get("vault"),
            "adapter": report.get("adapter"),
            "behaviors": report.get("behaviors") or [],
            "results": [
                {"id": row.get("id"), "status": row.get("status")}
                for row in (report.get("results") or [])
            ],
            "heat": report.get("heat"),
            "note": report.get("note"),
        }
        if args.json:
            print(json.dumps(public, indent=2))
        else:
            print(
                "weird-tokens %s status=%s adapter=%s heat=%s"
                % (public["vault"] or args.address, public["status"], public["adapter"], public["heat"])
            )
        return 0 if public["status"] != "invalid" else 2

    if args.cmd == "sequence-invariants":
        from eth_scanner.logic.sequences import known_models, sequence_heat
        model = str(args.model or "fair")
        if model not in known_models():
            print("sequence-invariants: model must be one of %s" % ", ".join(known_models()), file=sys.stderr)
            return 2
        heat, breakdown, report = sequence_heat(model)
        payload = {
            "model": report["model"],
            "sequences": report["sequences"],
            "depth_cap": report["depth_cap"],
            "heat": heat,
            "static_evidence": breakdown.get("static_evidence", 0),
            "invariants_failed": breakdown.get("invariants_failed", 0),
            "results": report["results"],
            "note": report["heat_note"],
        }
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            failed = [row["id"] for row in report["results"] if row["status"] == "failed"]
            print(
                "sequence-invariants model=%s sequences=%s heat=%s failed=%s"
                % (report["model"], report["sequences"], heat, ",".join(failed) or "none")
            )
        return 0

    if args.cmd == "perturb-invariants":
        from eth_scanner.logic.perturb import perturbation_heat
        heat, breakdown, report = perturbation_heat()
        payload = {
            "heat": heat,
            "invariants_failed": breakdown.get("invariants_failed", 0),
            "dealt_balance": report["dealt_balance"],
            "funded_failures": report["funded_failures"],
            "spot_delta": report["spot_delta"],
            "chainlink_delta": report["chainlink_delta"],
            "results": report["results"],
            "note": report["note"],
        }
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            failed = [row["id"] for row in report["results"] if row["status"] == "failed"]
            print("perturb-invariants heat=%s failed=%s" % (heat, ",".join(failed) or "none"))
        return 0

    if args.cmd == "corpus-scan":
        from eth_scanner.heat import evidence_heat
        from eth_scanner.logic.corpus import corpus_report
        text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        report = corpus_report(text)
        heat, breakdown = evidence_heat(
            funds_usd=None,
            invariant_results=[],
            corpus_findings=report["findings"],
        )
        payload = {
            "heat": heat,
            "corpus_evidence": breakdown.get("corpus_evidence", 0),
            "families_loaded": report["families_loaded"],
            "findings": report["findings"],
            "note": report["note"],
        }
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            rules = [row.get("rule") for row in report["findings"] if row.get("counted")]
            print("corpus-scan heat=%s rules=%s" % (heat, ",".join(str(r) for r in rules) or "none"))
        return 0

    if args.cmd == "clone-match":
        from eth_scanner.heat import evidence_heat
        from eth_scanner.logic.clones import load_index, match_runtime
        code = Path(args.code_file).read_text(encoding="utf-8", errors="replace")
        entries = load_index(Path(args.index) if args.index else None)
        found = match_runtime(code, entries)
        heat, breakdown = evidence_heat(
            funds_usd=None,
            invariant_results=[],
            clone_match=found,
        )
        payload = {
            "heat": heat,
            "clone_evidence": breakdown.get("clone_evidence", 0),
            "match": found,
            "index_size": len(entries),
            "note": "Metadata is stripped before the hash. A match is a lead, not a verdict.",
        }
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            print(
                "clone-match heat=%s kind=%s id=%s"
                % (heat, found.get("kind"), found.get("id") or "none")
            )
        return 0

    if args.cmd == "bytecode-surface":
        from eth_scanner.heat import evidence_heat
        from eth_scanner.logic.bytecode_surface import recover_surface, write_surface_inputs
        code = Path(args.code_file).read_text(encoding="utf-8", errors="replace")
        found = recover_surface(code)
        heat, breakdown = evidence_heat(
            funds_usd=None,
            invariant_results=[],
            bytecode_surface=found,
        )
        payload = {
            "heat": heat,
            "surface_evidence": breakdown.get("surface_evidence", 0),
            "bytecode_surface": breakdown.get("bytecode_surface", False),
            "surface_overlap": breakdown.get("surface_overlap") or "",
            "functions": found.get("functions") or [],
            "storage": found.get("storage") or [],
            "proxy_kind": found.get("proxy_kind") or "",
            "implementation": found.get("implementation") or "",
            "tools": found.get("tools") or {},
            "note": found.get("note") or "Selectors feed the local harness. A delegation is evidence, not a verdict.",
        }
        if args.write_dir:
            payload["wrote"] = write_surface_inputs(Path(args.write_dir), found)
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            print(
                "bytecode-surface heat=%s selectors=%d proxy=%s"
                % (heat, len(payload["functions"]), payload["proxy_kind"] or "none")
            )
        return 0

    if args.cmd == "protocol-specs":
        import json as _json
        from eth_scanner.specs.protocol import generate_specs
        source = Path(args.source).read_text(encoding="utf-8", errors="replace")
        abi = None
        if args.abi:
            abi = _json.loads(Path(args.abi).read_text(encoding="utf-8"))
        report = generate_specs(
            address=str(args.address),
            source=source,
            on_shortlist=bool(args.on_shortlist),
            verified=bool(args.verified),
            abi=abi if isinstance(abi, list) else None,
            cache_dir=Path(args.cache_dir) if args.cache_dir else None,
            dest=Path(args.write_dir) if args.write_dir else None,
            run=bool(args.run),
        )
        public = {
            "status": report.get("status"),
            "address": report.get("address"),
            "generator": report.get("generator"),
            "cache": report.get("cache"),
            "code_hash": report.get("code_hash"),
            "properties": report.get("properties") or [],
            "specs": report.get("specs"),
            "files": report.get("files") or {},
            "heat": 0,
            "heat_breakdown": {"specs": bool(report.get("specs"))},
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print(
                "protocol-specs %s status=%s properties=%d"
                % (public["address"], public["status"], len(public["properties"]))
            )
        return 0 if public["status"] != "invalid" else 2

    if args.cmd == "exploit-replay":
        import json as _json
        from eth_scanner.benchmark.exploit_replay import live_report as replay_report
        from eth_scanner.chain.archive import historical_url, plan_archive, public_plan
        from eth_scanner.ingest.rpc_client import rpc_call

        caller = None
        choice = public_plan(plan_archive(historical=True))
        rpc = historical_url()
        if rpc:
            def caller(method, params, _rpc=rpc):  # type: ignore[no-redef]
                if method in {
                    "eth_sendTransaction",
                    "eth_sendRawTransaction",
                    "eth_sendUnsignedTransaction",
                }:
                    raise ValueError("historical read refuses a broadcast")
                return rpc_call(_rpc, method, params, timeout_s=12)

        report = replay_report(
            Path(args.checkout),
            sample=int(args.sample or 15),
            fetch_source=bool(args.fetch_source),
            caller=caller,
            cu_cap=int(args.cu_cap or 4000),
        )
        report["rpc_source"] = choice["source"]
        if args.json:
            print(_json.dumps(report, indent=2))
        else:
            print(
                "exploit-replay status=%s sampled=%s recall=%s authored=%s cu=%s"
                % (
                    report.get("status"),
                    report.get("sampled"),
                    report.get("recall"),
                    report.get("authored_recall"),
                    (report.get("cu") or {}).get("spent"),
                )
            )
        return 0 if report.get("authored_passes", True) else 1

    if args.cmd == "watch-shaped":
        import json as _json
        import os as _os
        from eth_scanner.chain.cu_budget import CuBudget
        from eth_scanner.ingest.rpc_client import rpc_call
        from eth_scanner.monitor.shaped import fetch_receipts, live_logs, plan_watch, queue_rows, refuse_mempool
        from eth_scanner.types import Target

        def _load(path: str, fallback):
            if not path:
                return fallback
            return _json.loads(Path(path).read_text(encoding="utf-8"))

        watched = [part.strip() for part in str(args.watched or "").split(",") if part.strip()]
        receipts = _load(args.receipts, [])
        cu = None
        rpc = (_os.environ.get("ETH_RPC_URL") or "").strip()
        if args.blocks and rpc and watched and not receipts:
            def caller(method, params, _rpc=rpc):
                refuse_mempool(method)
                return rpc_call(_rpc, method, params, timeout_s=12)

            try:
                head = caller("eth_blockNumber", [])
                number = int(head, 16) if isinstance(head, str) else int(head)
                budget = CuBudget(800)
                budget.charge("eth_blockNumber")
                found = live_logs(caller, head=number, blocks=int(args.blocks), budget=budget)
                tx_hashes = []
                for log in found.get("logs") or []:
                    if isinstance(log, dict) and log.get("transactionHash"):
                        tx_hashes.append(str(log["transactionHash"]))
                receipts = fetch_receipts(caller, tx_hashes, budget, limit=3)
                cu = budget.snapshot()
            except Exception:
                receipts = []
                cu = {"spent": 0, "stopped": True}
        report = plan_watch(
            creates=_load(args.creates, []),
            receipts=receipts,
            watched=watched,
            clone_index=_load(args.index, []),
            hashes=_load(args.hashes, {}),
        )
        if cu is not None:
            report["cu"] = cu
        queued = queue_rows(report)
        enqueued = 0
        if args.enqueue:
            for row in queued:
                funds = row.get("funds_usd")
                store.upsert_target(Target(
                    address=row["address"],
                    status="pending",
                    discovery_source="fresh-deploy",
                    funds_usd=float(funds) if isinstance(funds, (int, float)) else None,
                ))
                enqueued += 1
        public = {
            "status": report.get("status"),
            "shaped": report.get("shaped"),
            "hits": len(report.get("hits") or []),
            "queue": [row.get("address") for row in (report.get("queue") or [])],
            "clones": [row.get("address") for row in (report.get("clones") or [])],
            "enqueued": enqueued,
            "heat": 0,
            "heat_breakdown": {"shaped": bool(report.get("shaped"))},
            "cu": (report.get("cu") or {}).get("spent"),
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print("watch-shaped hits=%s queue=%s" % (public["hits"], len(public["queue"])))
        return 0

    if args.cmd == "fund-flow":
        import json as _json
        from eth_scanner.flow.graph import build_flow
        source = ""
        if args.source:
            source = Path(args.source).read_text(encoding="utf-8", errors="replace")
        selectors = [part.strip() for part in str(args.selectors or "").split(",") if part.strip()]
        report = build_flow(source, address=str(args.address or ""), selectors=selectors)
        public = {
            "status": report.get("status"),
            "address": report.get("address"),
            "nodes": len(report.get("nodes") or []),
            "edges": len(report.get("edges") or []),
            "paths": len(report.get("paths") or []),
            "flow_score": report.get("flow_score"),
            "heat": 0,
            "heat_breakdown": {"flow": bool(report.get("flow")), "flow_score": report.get("flow_score")},
            "note": report.get("note"),
        }
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print(
                "fund-flow nodes=%s edges=%s score=%s"
                % (public["nodes"], public["edges"], public["flow_score"])
            )
        return 0

    if args.cmd == "system-fork":
        import json as _json
        from eth_scanner.forks.system import plan_system, public_report
        source = Path(args.source).read_text(encoding="utf-8", errors="replace")
        caller = None
        if args.run and args.fork_url:
            from eth_scanner.ingest.rpc_client import rpc_call

            def caller(url, method, params):
                if method in {
                    "eth_sendTransaction",
                    "eth_sendRawTransaction",
                    "eth_sendUnsignedTransaction",
                    "eth_newPendingTransactionFilter",
                    "eth_getFilterChanges",
                    "txpool_content",
                    "txpool_inspect",
                    "eth_subscribe",
                }:
                    raise ValueError("system fork refuses a broadcast")
                return rpc_call(url, method, params, timeout_s=8)

        report = plan_system(
            source,
            address=str(args.address or ""),
            fork_url=str(args.fork_url or ""),
            on_shortlist=bool(args.on_shortlist),
            verified=bool(args.verified),
            execute=bool(args.run),
            caller=caller,
            dest=Path(args.write_dir) if args.write_dir else None,
        )
        public = public_report(report)
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print(
                "system-fork status=%s dependencies=%s loaded=%s"
                % (public["status"], len(public["dependencies"]), public["loaded"])
            )
        return 0

    if args.cmd == "fuzz-corpus":
        import json as _json
        from eth_scanner.fuzz.corpus import plan_corpus, public_report as corpus_public
        source = Path(args.source).read_text(encoding="utf-8", errors="replace")
        report = plan_corpus(
            source,
            run_id=str(args.run_id or "local"),
            dest=Path(args.write_dir) if args.write_dir else None,
        )
        public = corpus_public(report)
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print("fuzz-corpus status=%s hash=%s" % (public["status"], public["code_hash"]))
        return 0

    if args.cmd == "disclose":
        import json as _json
        from eth_scanner.disclosure.draft import draft_disclosure, https_get, public_report as draft_public
        report = draft_disclosure(
            address=str(args.address or ""),
            domain=str(args.domain or ""),
            slug=str(args.slug or ""),
            status=str(args.status or "unreviewed"),
            note=str(args.note or ""),
            lookup=bool(args.lookup),
            fetch=https_get if args.lookup else None,
            dest=Path(args.write_dir) if args.write_dir else None,
        )
        public = draft_public(report)
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print("disclose status=%s triage=%s sent=%s" % (public["status"], public["triage"], public["sent"]))
        return 0

    if args.cmd == "archive-plan":
        import json as _json
        from eth_scanner.chain.archive import plan_archive, public_plan
        report = plan_archive(historical=bool(args.historical), method=str(args.method or ""))
        public = public_plan(report)
        if args.json:
            print(_json.dumps(public, indent=2))
        else:
            print("archive-plan source=%s fallback=%s" % (public["source"], public["fallback"]))
        return 0

    if args.cmd == "fork-verify":
        from eth_scanner.engines.fork_verify import (
            apply_fork_verify_to_row,
            fuzz_min_heat,
            fuzz_timeout_s,
            list_high_heat_rows,
            persist_fork_verify,
            run_fork_verify,
        )
        min_heat = int(args.min_heat) if args.min_heat is not None else fuzz_min_heat()
        timeout = int(args.timeout) if args.timeout is not None else fuzz_timeout_s()
        rpc = getattr(settings, "eth_rpc_url", "") or ""
        source_text = ""
        if args.source:
            source_text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        payloads: list[dict] = []
        if args.fixture:
            report = run_fork_verify(
                fixture=args.fixture,
                work_dir=settings.work_dir / "fork-verify",
                timeout_s=timeout,
            )
            payloads.append(report.to_dict())
        elif args.from_store:
            from eth_scanner.ingest.rpc_client import is_rpc_usable, rpc_unusable_reason
            if not rpc or not is_rpc_usable(rpc):
                reason = rpc_unusable_reason(rpc) if rpc else "no ETH_RPC_URL"
                payloads.append({
                    "skipped": True,
                    "status": "skipped",
                    "drainable": False,
                    "skip_reason": reason,
                    "notes": ["fork-verify --from-store skipped — %s" % reason],
                })
            else:
                store = open_store(settings)
                rows = list_high_heat_rows(store, min_heat=min_heat, limit=max(1, int(args.limit)))
                if not rows:
                    payloads.append({
                        "skipped": True,
                        "status": "skipped",
                        "skip_reason": "no store rows at heat >= %s" % min_heat,
                    })
                for row in rows:
                    report = run_fork_verify(
                        address=str(row.get("address") or ""),
                        rpc_url=rpc,
                        heat=int(row.get("heat") or 0),
                        source=source_text,
                        work_dir=settings.work_dir / "fork-verify",
                        timeout_s=timeout,
                        force=True,
                    )
                    item = report.to_dict()
                    item["store_heat_in"] = row.get("heat")
                    item["store_bucket_in"] = row.get("bucket")
                    if not args.dry_run and settings.persist_remote:
                        patched = apply_fork_verify_to_row(row, report)
                        persist_fork_verify(store, row, patched)
                        item["persisted"] = True
                        item["store_heat_out"] = patched.get("heat")
                        item["store_bucket_out"] = patched.get("bucket")
                    else:
                        item["persisted"] = False
                    payloads.append(item)
        else:
            if not args.address:
                print("fork-verify: pass --address, --fixture, or --from-store", file=sys.stderr)
                return 2
            declared = int(args.heat) if args.heat is not None else min_heat
            report = run_fork_verify(
                address=args.address,
                rpc_url=rpc,
                heat=declared,
                source=source_text,
                work_dir=settings.work_dir / "fork-verify",
                timeout_s=timeout,
                force=True,
            )
            payloads.append(report.to_dict())
        if args.json:
            print(json.dumps(payloads if len(payloads) != 1 else payloads[0], indent=2))
        else:
            for item in payloads:
                print(
                    "fork-verify status=%s drainable=%s tool=%s heat_in=%s seq=%s"
                    % (
                        item.get("status"),
                        item.get("drainable"),
                        item.get("tool"),
                        item.get("heat_in"),
                        (item.get("sequence") or item.get("skip_reason") or "")[:160],
                    )
                )
        # Fixture true-positive must actually break; otherwise fail CI.
        if args.fixture == "leaky" and not any(p.get("drainable") for p in payloads):
            return 1
        if args.fixture == "safe" and any(p.get("drainable") for p in payloads):
            return 1
        return 0

    if args.cmd == "conservation-fork":
        from eth_scanner.engines.conservation import (
            apply_conservation,
            lead_names_on_row,
            run_conservation,
            select_targets,
        )
        timeout = int(args.timeout) if args.timeout is not None else None
        payloads: list[dict] = []
        if args.fixture:
            payloads.append(run_conservation(
                fixture=args.fixture,
                timeout_s=timeout,
                work_dir=settings.work_dir / "conservation",
            ))
        elif args.from_store:
            rpc = getattr(settings, "eth_rpc_url", "") or ""
            if not rpc:
                payloads.append({
                    "ran": False,
                    "skipped": True,
                    "records": [],
                    "high_confidence": [],
                    "note": "no RPC URL for the local fork",
                })
            else:
                store = open_store(settings)
                rows = list(store.list_results(limit=200) or [])
                picked = select_targets(rows, limit=max(1, int(args.limit)))
                if not picked:
                    payloads.append({
                        "ran": False,
                        "skipped": True,
                        "records": [],
                        "high_confidence": [],
                        "note": "no stored contract with heat or a lead",
                    })
                for row in picked:
                    report = run_conservation(
                        address=str(row.get("address") or ""),
                        rpc_url=rpc,
                        timeout_s=timeout,
                        work_dir=settings.work_dir / "conservation",
                    )
                    if not args.dry_run and settings.persist_remote and report.get("records"):
                        from eth_scanner.engines.fork_verify import persist_fork_verify
                        from eth_scanner.engines.rescore import adjust_heat
                        patched = apply_conservation(row, list(report["records"]))
                        breakdown = dict(patched.get("heat_breakdown") or {})
                        ids = [str(name) for name in (breakdown.get("gated_lead_ids") or [])]
                        for name in lead_names_on_row(row):
                            if name not in ids:
                                ids.append(name)
                        breakdown["gated_lead_ids"] = ids
                        breakdown["conservation"] = list(patched["heat_breakdown"]["conservation"])
                        adjusted = adjust_heat(
                            heat=int(row.get("heat") or 0),
                            breakdown=breakdown,
                            eoa_stands=None,
                            privileged_stands=None,
                        )
                        patched["heat"] = adjusted["heat"]
                        breakdown["gated_leads"] = adjusted["gated_leads"]
                        breakdown["total"] = adjusted["heat"]
                        patched["heat_breakdown"] = breakdown
                        persist_fork_verify(store, row, patched)
                        report = dict(report)
                        report["persisted"] = True
                    payloads.append(report)
        else:
            if not args.address:
                print("conservation-fork: pass --address, --fixture, or --from-store", file=sys.stderr)
                return 2
            payloads.append(run_conservation(
                address=args.address,
                rpc_url=getattr(settings, "eth_rpc_url", "") or "",
                timeout_s=timeout,
                work_dir=settings.work_dir / "conservation",
            ))
        if args.json:
            print(json.dumps(payloads if len(payloads) != 1 else payloads[0], indent=2))
        else:
            for item in payloads:
                print(
                    "conservation-fork ran=%s records=%d high_confidence=%s note=%s"
                    % (
                        item.get("ran"),
                        len(item.get("records") or []),
                        ",".join(item.get("high_confidence") or []),
                        item.get("note") or "",
                    )
                )
        if args.fixture == "fair" and any(
            row.get("status") == "fail" for item in payloads for row in (item.get("records") or [])
        ):
            return 1
        if args.fixture in {"overpay", "donation", "reenter"} and not any(item.get("high_confidence") for item in payloads):
            return 1
        return 0

    if args.cmd == "fork-props":
        from eth_scanner.fork_props.runner import run_fork_properties
        rows = run_fork_properties(
            args.address,
            contract_class=str(args.contract_class or "vault"),
            rpc_url=getattr(settings, "eth_rpc_url", "") or "",
            run_forge=bool(args.forge),
            timeout_s=float(args.timeout),
        )
        payload = [r.to_dict() for r in rows]
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            for r in payload:
                print("%s %s %s — %s" % (r["status"], r["id"], r["severity"], r["evidence"][:120]))
        return 0

    if args.cmd == "protocol-graph":
        from eth_scanner.protocol_graph.builder import build_protocol_graph
        from eth_scanner.protocol_graph.risk import score_graph_risks
        source_text = ""
        if args.source:
            source_text = Path(args.source).read_text(encoding="utf-8", errors="replace")
        graph = build_protocol_graph(
            args.address,
            source=source_text,
            contract_class=str(args.contract_class or "unknown"),
            rpc_url=getattr(settings, "eth_rpc_url", "") or "",
        )
        risks = score_graph_risks(graph, funds_usd=args.funds, source=source_text)
        payload = {"graph": graph.to_dict(), "risks": risks}
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            print("nodes=%d edges=%d factors=%d max_likelihood=%s" % (
                len(graph.nodes), len(graph.edges),
                len(risks.get("factors") or []), risks.get("max_likelihood"),
            ))
            for f in risks.get("factors") or []:
                print("- %s (L=%s): %s" % (f.get("id"), f.get("likelihood"), f.get("detail")))
        return 0

    if args.cmd == "explain":
        from eth_scanner.triage_ai.explain import explain_finding
        finding = json.loads(Path(args.finding_json).read_text(encoding="utf-8"))
        out = explain_finding(finding, context={"address": args.address})
        if args.json:
            print(json.dumps(out, indent=2))
        else:
            print("%s: %s" % (out.get("status"), out.get("explanation")))
        return 0 if out.get("status") in {"ok", "skipped"} else 1

    if args.cmd == "backfill":
        from eth_scanner.backfill.runner import run_backfill_job
        progress = run_backfill_job(
            settings=settings,
            store=store,
            backfill_id=str(args.id),
            lookback_days=float(args.lookback_days),
            chunk_blocks=int(args.chunk_blocks),
            workers=int(args.workers),
            deadline_minutes=float(args.deadline_minutes),
            min_funds_usd=float(args.min_funds_usd) if args.min_funds_usd is not None else float(settings.min_funds_usd),
            max_full_scans=int(args.max_full_scans),
            reset=bool(args.reset),
        )
        # Contracts processed = cumulative full Lane-A scans; remaining ≈
        # funds≥floor not yet fully scanned (lower bound) plus block window left.
        contracts_processed = int(progress.fully_scanned_total or 0)
        contracts_remaining = max(
            0,
            int(progress.funds_ge_floor_total or 0) - contracts_processed,
        )
        print(
            "backfill status=%(status)s cursor=%(cursor_block)d end=%(end_block)d "
            "start=%(start_block)d covered=%(blocks_covered_this_job)d "
            "blocks_remaining=%(blocks_remaining)d "
            "contracts_processed=%(contracts_processed)d "
            "contracts_remaining=%(contracts_remaining)d "
            "discovered_total=%(discovered_total)d funds_ge_floor_total=%(funds_ge_floor_total)d "
            "fully_scanned_total=%(fully_scanned_total)d heat_positive_total=%(heat_positive_total)d "
            "discovered=%(discovered_this_job)d funds_ge_floor=%(funds_ge_floor_this_job)d "
            "scanned=%(fully_scanned_this_job)d heat_gt0=%(heat_positive_this_job)d "
            "duration_s=%(duration_s)s eta_hours=%(eta_hours)s source=%(source)s"
            % {
                **progress.to_dict(),
                "eta_hours": progress.eta_hours,
                "contracts_processed": contracts_processed,
                "contracts_remaining": contracts_remaining,
            },
            file=sys.stderr,
        )
        if args.json:
            print(json.dumps(progress.to_dict(), indent=2))
        else:
            print(progress.message or progress.status)
            for sample in progress.heat_positive_samples[:10]:
                print(
                    "heat>0 %s heat=%s class=%s funds=%s"
                    % (sample.get("address"), sample.get("heat"), sample.get("contract_class"), sample.get("funds_usd"))
                )
        return 0 if progress.status in {"running", "done", "noop"} else 1

    if args.cmd == "fresh-deploys":
        import time as _time
        from eth_scanner.discover.fresh import FRESH_SOURCE, run_fresh_deploy_discovery

        started = _time.monotonic()
        stats = run_fresh_deploy_discovery(
            store=store,
            rpc_url=getattr(settings, "eth_rpc_url", "") or "",
            lookback=getattr(args, "lookback_blocks", None),
            max_blocks=getattr(args, "max_blocks", None),
            min_funds_usd=getattr(args, "min_funds_usd", None),
            reset=bool(getattr(args, "reset", False)),
        )
        scanned: list = []
        scan_n = int(getattr(args, "scan", 0) or 0)
        if scan_n > 0 and stats.status in {"done", "running", "noop"}:
            deadline_min = float(getattr(args, "deadline_minutes", 4.0) or 4.0)
            scanned = lane_a.claim_and_drain(
                max_scans=scan_n,
                workers=max(1, int(getattr(args, "workers", 4) or 4)),
                deadline_monotonic=started + max(30.0, deadline_min * 60.0),
                settings=settings,
                store=store,
                discovery_source=FRESH_SOURCE,
            )
        payload = {
            **stats.to_dict(),
            "scanned": len(scanned),
            "duration_s": round(_time.monotonic() - started, 1),
        }
        print(
            "fresh-deploys status=%(status)s rpc=%(rpc_configured)s blocks=%(from_block)s-%(to_block)s "
            "head=%(head_block)s cursor=%(cursor_start)s->%(cursor_next)s creates=%(creates_found)d "
            "enqueued=%(enqueued)d requeued=%(requeued)d below_floor=%(below_floor)d "
            "already=%(already_present)d scanned=%(scanned)d source=%(source)s duration_s=%(duration_s)s"
            % payload,
            file=sys.stderr,
        )
        if stats.message:
            print("fresh-deploys %s" % stats.message, file=sys.stderr)
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            print(stats.message or stats.status)
            for addr in (stats.enqueued_addresses or [])[:20]:
                print("enqueued %s" % addr)
            for addr in (stats.below_floor_addresses or [])[:10]:
                print("below-floor %s" % addr)
        if stats.status == "error":
            return 1
        return 0

    if args.cmd == "discover":
        from eth_scanner.monitor.watch import seed_recent_deployments
        from eth_scanner.discover.recent import discover_recent_deployments
        keys = ",".join(getattr(settings, "etherscan_api_keys", None) or []) or (
            os.environ.get("ETHERSCAN_API_KEYS") or ""
        )
        prefer_verified: Optional[bool] = False if args.allow_unverified else None
        if args.enqueue:
            rows, stats = seed_recent_deployments(
                store,
                rpc_url=getattr(settings, "eth_rpc_url", "") or "",
                etherscan_keys=keys,
                lookback_hours=int(args.lookback_hours),
                max_blocks=int(args.max_blocks),
                max_results=int(args.max_results),
                prefer_verified=prefer_verified,
            )
        else:
            rows, stats = discover_recent_deployments(
                rpc_url=getattr(settings, "eth_rpc_url", "") or "",
                etherscan_keys=keys or (os.environ.get("ETHERSCAN_API_KEYS") or ""),
                lookback_hours=int(args.lookback_hours),
                max_blocks=int(args.max_blocks),
                max_results=int(args.max_results),
                prefer_verified=prefer_verified,
            )
        payload = {
            "stats": stats.to_dict(),
            "enqueued": bool(args.enqueue),
            "contracts": [r.to_dict() for r in rows],
        }
        # Always log summary counts (even with --json on stderr).
        print(
            "discovery creates_found=%d verified_kept=%d unverified_skipped=%d "
            "known_safe_skipped=%d prefer_verified=%s keys=%s kept=%d"
            % (
                stats.creates_found,
                stats.verified_kept,
                stats.unverified_skipped,
                stats.known_safe_skipped,
                stats.prefer_verified,
                stats.keys_configured,
                len(rows),
            ),
            file=sys.stderr,
        )
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            print("discovered=%d enqueue=%s" % (len(rows), bool(args.enqueue)))
            for r in payload["contracts"][:20]:
                print("%s block=%s verified=%s name=%s" % (
                    r["address"], r["deployed_block"], r.get("verified"), r.get("contract_name") or "—",
                ))
        return 0

    if args.cmd == "monitor":
        import time as _time
        from eth_scanner.monitor.watch import scan_watchlist
        prefer_verified = False if args.allow_unverified else None
        started = _time.monotonic()
        alerts, disc_stats, discovered = scan_watchlist(
            store,
            rpc_url=getattr(settings, "eth_rpc_url", "") or "",
            limit=int(args.limit),
            seed_discoveries=not bool(args.no_discover),
            lookback_hours=int(args.lookback_hours),
            max_blocks=int(getattr(args, "max_blocks", 800) or 800),
            prefer_verified=prefer_verified,
        )
        scan_results: list[dict[str, Any]] = []
        workers = max(1, int(getattr(args, "workers", 8) or 8))
        deadline_min = float(getattr(args, "deadline_minutes", 40.0) or 40.0)
        deadline = started + max(60.0, deadline_min * 60.0)
        if int(args.scan or 0) > 0:
            drained = lane_a.claim_and_drain(
                max_scans=int(args.scan),
                workers=workers,
                deadline_monotonic=deadline,
                settings=settings,
                store=store,
            )
            scan_results = [row for _addr, row in drained]
        duration_s = round(_time.monotonic() - started, 1)
        if args.persist:
            persist_fn = getattr(store, "save_alerts", None)
            if callable(persist_fn):
                persist_fn([a.to_dict() for a in alerts])
            else:
                print("monitor: store cannot persist alerts", file=sys.stderr)
        engine_stats = _aggregate_engine_stats(scan_results)
        summary = {
            "creates_found": disc_stats.creates_found,
            "verified_kept": disc_stats.verified_kept,
            "unverified_skipped": disc_stats.unverified_skipped,
            "known_safe_skipped": disc_stats.known_safe_skipped,
            "prefer_verified": disc_stats.prefer_verified,
            "keys_configured": disc_stats.keys_configured,
            "discovered_enqueued": len(discovered),
            "scanned": len(scan_results),
            "alerts": len(alerts),
            "workers": workers,
            "duration_s": duration_s,
            **engine_stats,
        }
        # Human-readable counts always on stderr for Actions logs.
        print(
            "monitor creates_found=%(creates_found)d verified_kept=%(verified_kept)d "
            "unverified_skipped=%(unverified_skipped)d discovered_enqueued=%(discovered_enqueued)d "
            "scanned=%(scanned)d workers=%(workers)d duration_s=%(duration_s)s "
            "prefer_verified=%(prefer_verified)s keys=%(keys_configured)s "
            "slither_run=%(slither_run)d slither_executed=%(slither_executed)d slither_skipped=%(slither_skipped)d "
            "mythril_run=%(mythril_run)d mythril_executed=%(mythril_executed)d mythril_skipped=%(mythril_skipped)d "
            "fuzzed=%(fuzzed)d fuzz_executed=%(fuzz_executed)d fuzz_skipped=%(fuzz_skipped)d "
            "fuzz_properties=%(fuzz_properties)d fuzz_failures=%(fuzz_failures)d "
            "halmos_run=%(halmos_run)d halmos_executed=%(halmos_executed)d halmos_skipped=%(halmos_skipped)d "
            "halmos_properties=%(halmos_properties)d "
            "halmos_properties_executed=%(halmos_properties_executed)d "
            "halmos_properties_skipped=%(halmos_properties_skipped)d "
            "halmos_failures=%(halmos_failures)d "
            "oracle_run=%(oracle_run)d oracle_executed=%(oracle_executed)d oracle_skipped=%(oracle_skipped)d "
            "oracle_confirmed=%(oracle_confirmed)d "
            "admin_run=%(admin_run)d admin_executed=%(admin_executed)d admin_skipped=%(admin_skipped)d "
            "admin_confirmed=%(admin_confirmed)d "
            "storage_run=%(storage_run)d storage_executed=%(storage_executed)d storage_skipped=%(storage_skipped)d "
            "storage_confirmed=%(storage_confirmed)d "
            "clone_executed=%(clone_executed)d clone_skipped=%(clone_skipped)d clone_leads=%(clone_leads)d "
            "leads=%(leads)d confirmed=%(confirmed)d heat_gt0=%(heat_gt0)d"
            % summary,
            file=sys.stderr,
        )
        payload = {
            "summary": summary,
            "discovery_stats": disc_stats.to_dict(),
            "alerts": [a.to_dict() for a in alerts],
            "scans": scan_results,
        }
        if args.json:
            print(json.dumps(payload, indent=2))
        else:
            print(
                "alerts=%d scans=%d creates_found=%d verified_kept=%d unverified_skipped=%d duration_s=%s"
                % (
                    len(alerts),
                    len(scan_results),
                    disc_stats.creates_found,
                    disc_stats.verified_kept,
                    disc_stats.unverified_skipped,
                    duration_s,
                )
            )
            for a in alerts:
                print("%s %s %s" % (a.kind, a.address, a.detail))
            for s in scan_results:
                print(
                    "scan %s bucket=%s heat=%s drop=%s funds=%s"
                    % (s.get("address"), s.get("bucket"), s.get("heat"), s.get("drop_reason"), s.get("funds_usd"))
                )
        return 0

    if args.cmd == "enqueue":
        from eth_scanner.types import Target
        for raw in args.addresses:
            t = Target(address=normalize_address(raw), tvl_usd=args.tvl, status="pending")
            store.upsert_target(t)
            print(t.address)
        print("store=%s" % ("remote" if settings.persist_remote else "dry-run %s" % settings.work_dir), file=sys.stderr)
        return 0

    if args.cmd == "list":
        if args.results:
            rows = store.list_results()
        else:
            rows = store.list_targets(bucket=args.bucket)
        print(json.dumps(rows, indent=2))
        return 0

    if args.cmd == "receipt":
        addr = normalize_address(args.address)
        rows = store.list_results(addr, limit=1)
        if not rows:
            print("receipt: no stored result for %s" % addr, file=sys.stderr)
            return 2
        dest_dir, dest_file = _receipt_dest(args, settings, n_results=1)
        path = write_run_receipt(
            address=addr,
            lane=args.lane.upper(),
            result=rows[0],
            artifact=pick_source_artifact(store.list_artifacts(addr)),
            target=store.get_target(addr),
            dest_dir=dest_dir,
            dest_file=dest_file,
            worker_id=settings.worker_id,
        )
        print(path)
        print("receipt %s" % path, file=sys.stderr)
        return 0

    if args.cmd == "lane-a":
        addrs = list(args.address)
        if args.file:
            addrs.extend(_read_addrs(Path(args.file)))
        source = Path(args.source) if args.source else None
        results = []
        if addrs:
            results = lane_a.run_batch(addrs, settings=settings, store=store, source_path=source, tvl_usd=args.tvl)
        elif args.claim:
            results = lane_a.claim_and_run(args.claim, settings=settings)
        else:
            print("lane-a: pass --address, --file, or --claim N", file=sys.stderr)
            return 2
        paths = _emit_receipts(results, settings, store, args, lane="A")
        _print_results(results, settings, paths)
        return 0

    if args.cmd == "lane-b":
        addrs = list(args.address)
        source_text = Path(args.source).read_text(encoding="utf-8") if args.source else None
        results = []
        if addrs:
            for raw in addrs:
                r = lane_b.run_one(raw, settings=settings, store=store, source_text=source_text, tvl_usd=args.tvl)
                results.append((normalize_address(raw), r))
        else:
            results = lane_b.claim_and_run(args.claim, settings=settings)
        paths = _emit_receipts(results, settings, store, args, lane="B")
        _print_results(results, settings, paths)
        return 0

    p.error("unknown command")
    return 2


def _run_blend_cli(args: Any) -> int:
    """Print a Blend receipt or a list page. No store, no broadcast."""
    from eth_scanner.deep.blend.orchestrator import run_blend
    from eth_scanner.feed.lists import catalog, page_contracts, select_deep

    if args.catalog:
        print(json.dumps(catalog()))
        return 0
    if args.select:
        if not args.list_id:
            print("blend: --select needs --list list-1 or list-2", file=sys.stderr)
            return 2
        print(json.dumps(page_contracts(args.list_id, offset=args.offset, limit=args.limit)))
        return 0
    if args.fixture:
        report = run_blend(fixture=args.fixture, list_id=args.list_id)
    elif args.address:
        rows = []
        if args.list_id:
            rows = select_deep(args.list_id, address=args.address)
        fixture = None
        funds = None
        name = ""
        if rows:
            fixture = rows[0].get("fixture")
            funds = rows[0].get("est_usd_held")
            name = rows[0].get("protocol") or ""
        if fixture:
            report = run_blend(fixture=str(fixture), list_id=args.list_id)
        else:
            report = run_blend(
                address=args.address,
                funds_usd=funds,
                contract_name=name,
                list_id=args.list_id,
                fork_url=(os.environ.get("ETH_RPC_URL") or ""),
                timeout_s=int(args.timeout or 90),
            )
    else:
        print("blend: pass --fixture, --address, --catalog, or --select", file=sys.stderr)
        return 2
    print(json.dumps(report))
    return 0


def _read_addrs(path: Path) -> list[str]:
    out: list[str] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip()
        if line:
            out.append(line)
    return out


def _receipt_dest(args: Any, settings: Settings, n_results: int) -> tuple[Optional[Path], Optional[Path]]:
    raw = getattr(args, "receipt", None)
    dest_dir = getattr(args, "receipt_dir", None)
    dest_file: Optional[Path] = None
    if dest_dir:
        return Path(dest_dir), None
    if raw:
        p = Path(raw)
        if n_results > 1 or p.is_dir() or str(raw).endswith(("/", "\\")):
            return p, None
        if p.suffix.lower() == ".md" or n_results == 1:
            return p.parent if str(p.parent) != "" else default_receipt_dir(settings.work_dir), p
        return p, None
    return default_receipt_dir(settings.work_dir), dest_file


def _emit_receipts(results, settings: Settings, store, args: Any, *, lane: str) -> list[Optional[Path]]:
    if getattr(args, "no_receipt", False):
        return [None] * len(results)
    dest_dir, dest_file = _receipt_dest(args, settings, n_results=len(results))
    paths: list[Optional[Path]] = []
    for addr, res in results:
        this_file = dest_file if dest_file is not None and len(results) == 1 else None
        artifact = pick_source_artifact(store.list_artifacts(addr))
        target = store.get_target(addr)
        path = write_run_receipt(
            address=addr,
            lane=lane,
            result=res if isinstance(res, FunnelResult) else res,
            artifact=artifact,
            target=target,
            dest_dir=None if this_file else dest_dir,
            dest_file=this_file,
            worker_id=settings.worker_id,
        )
        paths.append(path)
    return paths


def _print_results(results, settings, paths: Optional[list[Optional[Path]]] = None) -> None:
    payload = []
    paths = paths or [None] * len(results)
    for (addr, res), path in zip(results, paths):
        payload.append({
            "address": addr,
            "bucket": res.bucket,
            "dropped": res.dropped,
            "drop_reason": res.drop_reason,
            "heat": res.heat,
            "src_confidence": res.src_confidence,
            "ir_confidence": res.ir_confidence,
            "value_movers": res.value_movers,
            "contract_class": res.contract_class,
            "scope": res.scope,
            "stage_trace": to_plain(res.stage_trace),
            "notes": res.notes,
            "funds_usd": getattr(res, "funds_usd", None),
            "funds_breakdown": getattr(res, "funds_breakdown", None) or [],
            "funds_status": getattr(res, "funds_status", None),
            "funds_checked_at": getattr(res, "funds_checked_at", None),
            "invariant_results": getattr(res, "invariant_results", None) or [],
            "heat_breakdown": getattr(res, "heat_breakdown", None) or {},
            "known_safe": bool(getattr(res, "known_safe", False)),
            "contract_name": getattr(res, "contract_name", None),
            "receipt_path": str(path) if path else None,
        })
    print(json.dumps(payload, indent=2))
    mode = "supabase" if settings.persist_remote else "dry-run:%s" % settings.work_dir
    print("wrote %d result(s) via %s" % (len(results), mode), file=sys.stderr)
    for path in paths:
        if path:
            print("receipt %s" % path, file=sys.stderr)


if __name__ == "__main__":
    sys.exit(main())
