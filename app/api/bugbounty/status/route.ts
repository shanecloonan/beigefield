/**
 * Live view of the automatic scan cycle. Read-only.
 * The monitor and backfill jobs own the loop. This route does not start it.
 */

import { NextResponse } from "next/server";
import { heatOf, scanOrigin, verdictOf, type BlendRunLike } from "@/lib/bugbounty/board";
import { classifyOutcome, loadMasterLists, normalizeAddress, runMatchesList } from "@/lib/eth-scanner/lists";
import { createServiceSupabaseClient } from "@/lib/eth-scanner/service-supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

type CycleRow = {
  status?: string;
  stats?: Record<string, unknown> | null;
  last_error?: string | null;
};

type RunRow = BlendRunLike & {
  address?: string;
  bucket?: string;
  heat?: number;
  discovery_source?: string;
  list_id?: string;
  dedupe_key?: string;
  created_at?: string;
  notes?: unknown;
  heat_breakdown?: unknown;
};

const RUN_COLUMNS =
  "address,bucket,heat,blend_heat,blend_bucket,kind,discovery_source,list_id,dedupe_key,created_at,notes,heat_breakdown,proven_caller_profit,known_safe,blend_receipt";
const RUN_COLUMNS_FALLBACK =
  "address,bucket,heat,discovery_source,list_id,dedupe_key,created_at,notes,heat_breakdown";

export async function GET() {
  const loaded = loadMasterLists();
  const sb = createServiceSupabaseClient();
  let cycle: CycleRow | null = null;
  let runs: RunRow[] = [];
  let stages: { stage: string; status: string }[] = [];
  if (sb) {
    try {
      const cursor = await sb.from("eth_scan_backfill").select("id,status,stats,last_error").eq("id", "scan-cycle").limit(1);
      const row = !cursor.error && Array.isArray(cursor.data) ? cursor.data[0] : null;
      if (row && typeof row === "object") {
        const record = row as CycleRow;
        cycle = {
          status: record.status,
          stats: record.stats && typeof record.stats === "object" ? record.stats : {},
          last_error: record.last_error,
        };
      }
      const recent = await sb
        .from("test_scan_runs")
        .select(RUN_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(80);
      if (!recent.error && recent.data) runs = recent.data as RunRow[];
      else {
        const fallback = await sb
          .from("test_scan_runs")
          .select(RUN_COLUMNS_FALLBACK)
          .order("created_at", { ascending: false })
          .limit(80);
        if (!fallback.error && fallback.data) runs = fallback.data as RunRow[];
      }
      const current = String((cycle?.stats && typeof cycle.stats === "object" ? cycle.stats.current_address : "") || "").trim().toLowerCase();
      if (current) {
        const journal = await sb
          .from("blend_pipeline_stages")
          .select("stage,status,created_at")
          .eq("address", current)
          .order("created_at", { ascending: true })
          .limit(40);
        if (!journal.error && journal.data) {
          const latest = new Map<string, string>();
          for (const item of journal.data as { stage?: string; status?: string }[]) {
            const name = String(item.stage || "").trim();
            if (!name) continue;
            latest.set(name, String(item.status || "ok"));
          }
          stages = [...latest.entries()].map(([stage, status]) => ({ stage, status }));
        }
      }
    } catch {
      cycle = null;
      runs = [];
      stages = [];
    }
  }
  const stats: Record<string, unknown> = cycle?.stats && typeof cycle.stats === "object" ? cycle.stats : {};
  const lists = loaded.lists.map((list) => {
    const seen = new Set<string>();
    const buckets = { drain: 0, maybe: 0, no: 0 };
    for (const run of runs) {
      if (!runMatchesList(run, list.id)) continue;
      const addr = normalizeAddress(run.address);
      if (!addr || seen.has(addr)) continue;
      seen.add(addr);
      const verdict = verdictOf(run).verdict;
      const outcome = verdict === "yes" ? "drain" : verdict === "maybe" || verdict === "no" ? verdict : classifyOutcome(run);
      if (outcome) buckets[outcome] += 1;
    }
    return {
      id: list.id,
      name: list.name,
      total: list.total,
      scanned: seen.size,
      unscanned: Math.max(0, list.total - seen.size),
      buckets,
    };
  });
  const randomStream = runs
    .filter((run) => run.discovery_source === "random_scan")
    .slice(0, 12)
    .map((run) => ({
      address: run.address || "",
      bucket: verdictOf(run).verdict === "yes" ? "drain-found" : verdictOf(run).bucket,
      heat: heatOf(run),
      at: run.created_at || null,
      origin: scanOrigin(run),
    }));
  return json({
    ok: true,
    automatic: true,
    manual_start_required: false,
    schedule: "The monitor job runs every 10 minutes and the backfill job every 15. They share one lease. No button starts the loop.",
    phase: String(stats.phase || "scheduled"),
    status: cycle?.status || "scheduled",
    message: String(cycle?.last_error || stats.message || "Waiting for the next scheduled run. Lists are scanned first, then random contracts."),
    current_address: String(stats.current_address || ""),
    stages,
    random_scanned_this_run: Number(stats.random_scanned || 0),
    random_enabled: loaded.random_scan.enabled,
    lists,
    random_stream: randomStream,
    connected: Boolean(sb),
    passes: [
      "ityfuzz", "halmos", "medusa", "echidna",
      "syzkaller", "restler", "daikon", "lithium", "jepsen",
      "randoop", "learnlib", "stateright", "pict", "openspiel", "picire",
    ],
  });
}
