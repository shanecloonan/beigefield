/**
 * Aggregate Blend desk stats. Read-only.
 * One finished scan per address: scanned total, Yes / Maybe / No, top heat.
 * Totals cover every row in public.test_scan_runs for the selected chain.
 */

import { NextResponse } from "next/server";
import { DEFAULT_CHAIN, LEADERBOARD_LIMIT, normalizeChain, summarizeBlendRuns } from "@/lib/eth-scanner/blend-board";
import {
  BLEND_SCAN_SOURCE,
  loadBlendScanRows,
  type BlendScanStore,
} from "@/lib/eth-scanner/blend-stats";
import { createServiceSupabaseClient } from "@/lib/eth-scanner/service-supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

function fail(chain: string, connected: boolean, error: string, extra: Record<string, unknown> = {}) {
  return json(
    {
      ok: false,
      connected,
      complete: false,
      chain,
      source: BLEND_SCAN_SOURCE,
      error,
      ...extra,
    },
    503,
  );
}

export async function GET(request: Request) {
  const requested = normalizeChain(new URL(request.url).searchParams.get("chain") || DEFAULT_CHAIN);
  const sb = createServiceSupabaseClient();
  if (!sb) return fail(requested, false, "Scan store is not connected.");
  try {
    const loaded = await loadBlendScanRows(sb as unknown as BlendScanStore, requested);
    if (!loaded.complete) {
      return fail(requested, true, "Scan totals are incomplete.", {
        tableRowCount: loaded.tableRowCount,
      });
    }
    const board = summarizeBlendRuns(loaded.rows, LEADERBOARD_LIMIT, Date.now(), requested);
    return json({
      ok: true,
      connected: true,
      complete: true,
      chain: board.chain,
      source: BLEND_SCAN_SOURCE,
      tableRowCount: loaded.tableRowCount,
      rowCount: loaded.rowCount,
      truncated: false,
      scanned: board.scanned,
      totals: board.totals,
      leaderboard: board.leaderboard,
      flagged: board.flagged,
      requeue: board.requeue,
    });
  } catch {
    return fail(requested, true, "Scan totals could not be loaded.");
  }
}
