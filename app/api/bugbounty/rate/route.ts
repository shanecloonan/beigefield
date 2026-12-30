/**
 * Live Bug Bounty scan rate. Reads recent public.test_scan_runs completions and
 * saves the hourly history on the existing eth_scan_backfill cursor.
 */

import { NextResponse } from "next/server";
import {
  SCAN_RATE_HISTORY_ID,
  hoursFromStats,
  scanLog,
  summarizeScanRate,
  type ScanRateRow,
} from "@/lib/bugbounty/scan-rate";
import { createServiceSupabaseClient } from "@/lib/eth-scanner/service-supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOOKBACK_MS = 48 * 60 * 60 * 1000;
const PAGE = 1000;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

export async function GET() {
  const sb = createServiceSupabaseClient();
  if (!sb) return json({ ok: false, error: "Scan store is not connected." }, 503);
  try {
    const since = new Date(Date.now() - LOOKBACK_MS).toISOString();
    const rows: ScanRateRow[] = [];
    for (let from = 0; from < 20_000; from += PAGE) {
      const { data, error } = await sb
        .from("test_scan_runs")
        .select("address,kind,created_at,contract_name,blend_bucket,bucket,heat,blend_heat,status,heat_breakdown,notes,drop_reason,discovery_source,list_id,proven_caller_profit,known_safe,blend_receipt")
        .gte("created_at", since)
        .order("created_at", { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) return json({ ok: false, error: "Scan rate could not be loaded." }, 503);
      const page = (data ?? []) as ScanRateRow[];
      rows.push(...page);
      if (page.length < PAGE) break;
    }

    const saved = await sb.from("eth_scan_backfill").select("stats").eq("id", SCAN_RATE_HISTORY_ID).limit(1);
    const savedHours = hoursFromStats(Array.isArray(saved.data) ? saved.data[0]?.stats : null);
    const summary = summarizeScanRate(rows, savedHours);
    const now = new Date().toISOString();
    await sb.from("eth_scan_backfill").upsert(
      {
        id: SCAN_RATE_HISTORY_ID,
        start_block: 0,
        end_block: summary.hours.length,
        cursor_block: summary.hours.length,
        status: "done",
        source: "bugbounty-scan-rate",
        stats: { hours: summary.hours, updated_at: now },
        updated_at: now,
      },
      { onConflict: "id" },
    );

    return json({
      ok: true,
      latest_ms: summary.latestMs,
      average_ms: summary.averageMs,
      scans_per_hour: summary.scansPerHour,
      recent: summary.recent,
      hours: summary.hours.slice(-48),
      log: scanLog(rows),
      saved_at: now,
    });
  } catch {
    return json({ ok: false, error: "Scan rate could not be loaded." }, 503);
  }
}
