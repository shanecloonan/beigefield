/**
 * Scan-rate math for the Bug Bounty desk.
 * A lane-a row and the blend row that follows it are one scan.
 * The gap to the previous completion is how long that scan took, unless the
 * pipeline was idle.
 */

import { heatOf, scanOrigin, verdictOf, type ScanOrigin } from "@/lib/bugbounty/board";

export const SCAN_RATE_IDLE_MS = 12 * 60 * 1000;
export const SCAN_RATE_PAIR_MS = 8_000;
export const SCAN_RATE_HISTORY_ID = "bugbounty-scan-rate";
export const SCAN_RATE_KEEP_HOURS = 24 * 90;

export type ScanRateRow = {
  address?: unknown;
  kind?: unknown;
  created_at?: unknown;
  contract_name?: unknown;
  blend_bucket?: unknown;
  bucket?: unknown;
  heat?: unknown;
  blend_heat?: unknown;
  status?: unknown;
  heat_breakdown?: unknown;
  notes?: unknown;
  drop_reason?: unknown;
  discovery_source?: unknown;
  list_id?: unknown;
};

export type ScanCompletion = {
  address: string;
  at: string;
  atMs: number;
  row: ScanRateRow;
};

export type ScanLogEntry = {
  address: string;
  name: string | null;
  result: string;
  score: number;
  ms: number | null;
  at: string;
  origin: ScanOrigin;
};

export type ScanPace = {
  address: string;
  at: string;
  ms: number;
};

export type ScanRateHour = {
  hour: string;
  scans: number;
  avgMs: number;
  lastMs: number;
};

export type ScanRateSummary = {
  latestMs: number | null;
  averageMs: number | null;
  scansPerHour: number | null;
  recent: ScanPace[];
  hours: ScanRateHour[];
};

function addressOf(value: unknown): string {
  return String(value || "").trim().toLowerCase();
}

function timeOf(value: unknown): number {
  const parsed = Date.parse(String(value || ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

/** One completion per contract scan. A blend row closes the lane-a row before it. */
export function scanCompletions(rows: ScanRateRow[]): ScanCompletion[] {
  const ordered = rows
    .map((row) => ({
      address: addressOf(row.address),
      at: String(row.created_at || ""),
      atMs: timeOf(row.created_at),
      kind: String(row.kind || ""),
      row,
    }))
    .filter((row) => row.address && row.atMs > 0)
    .sort((a, b) => a.atMs - b.atMs || a.address.localeCompare(b.address));

  const out: ScanCompletion[] = [];
  for (const row of ordered) {
    const prev = out[out.length - 1];
    if (prev && prev.address === row.address && row.atMs - prev.atMs <= SCAN_RATE_PAIR_MS) {
      prev.at = row.at;
      prev.atMs = row.atMs;
      if (row.kind === "blend" || String(prev.row.kind || "") !== "blend") {
        const kept = prev.row;
        prev.row = row.row;
        if (!prev.row.discovery_source && kept.discovery_source) prev.row = { ...prev.row, discovery_source: kept.discovery_source };
        if (!prev.row.list_id && kept.list_id) prev.row = { ...prev.row, list_id: kept.list_id };
      } else if (!prev.row.discovery_source && row.row.discovery_source) {
        prev.row = { ...prev.row, discovery_source: row.row.discovery_source, list_id: prev.row.list_id || row.row.list_id };
      }
      continue;
    }
    out.push({ address: row.address, at: row.at, atMs: row.atMs, row: row.row });
  }
  return out;
}

/** Cycle time for each scan after the first in an active burst. */
export function scanPaces(completions: ScanCompletion[], idleMs = SCAN_RATE_IDLE_MS): ScanPace[] {
  const paces: ScanPace[] = [];
  for (let i = 1; i < completions.length; i += 1) {
    const ms = completions[i].atMs - completions[i - 1].atMs;
    if (ms <= 0 || ms > idleMs) continue;
    paces.push({ address: completions[i].address, at: completions[i].at, ms });
  }
  return paces;
}

function hourKey(atMs: number): string {
  return new Date(atMs).toISOString().slice(0, 13) + ":00:00.000Z";
}

export function hourlyRates(paces: ScanPace[]): ScanRateHour[] {
  const buckets = new Map<string, { total: number; scans: number; lastMs: number }>();
  for (const pace of paces) {
    const hour = hourKey(Date.parse(pace.at));
    const prev = buckets.get(hour) || { total: 0, scans: 0, lastMs: 0 };
    prev.total += pace.ms;
    prev.scans += 1;
    prev.lastMs = pace.ms;
    buckets.set(hour, prev);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([hour, bucket]) => ({
      hour,
      scans: bucket.scans,
      avgMs: Math.round(bucket.total / bucket.scans),
      lastMs: bucket.lastMs,
    }));
}

export function mergeHourHistory(saved: ScanRateHour[], fresh: ScanRateHour[], keepHours = SCAN_RATE_KEEP_HOURS): ScanRateHour[] {
  const byHour = new Map<string, ScanRateHour>();
  for (const row of saved) {
    if (row?.hour) byHour.set(row.hour, row);
  }
  for (const row of fresh) byHour.set(row.hour, row);
  const cutoff = Date.now() - keepHours * 60 * 60 * 1000;
  return [...byHour.values()]
    .filter((row) => Date.parse(row.hour) >= cutoff)
    .sort((a, b) => a.hour.localeCompare(b.hour));
}

export function summarizeScanRate(rows: ScanRateRow[], savedHours: ScanRateHour[] = []): ScanRateSummary {
  const paces = scanPaces(scanCompletions(rows));
  const recent = paces.slice(-24);
  const averageMs = paces.length
    ? Math.round(paces.reduce((sum, pace) => sum + pace.ms, 0) / paces.length)
    : null;
  const latestMs = paces.length ? paces[paces.length - 1].ms : null;
  const hours = mergeHourHistory(savedHours, hourlyRates(paces));
  const windowMs = paces.length >= 2
    ? Date.parse(paces[paces.length - 1].at) - Date.parse(paces[0].at)
    : 0;
  const scansPerHour = windowMs > 0 ? Math.round(((paces.length - 1) / windowMs) * 3_600_000) : null;
  return { latestMs, averageMs, scansPerHour, recent, hours };
}

/** Newest scans from the last day, with the cycle time when that scan has one. */
export function scanLog(rows: ScanRateRow[], now = Date.now(), windowMs = 24 * 60 * 60 * 1000): ScanLogEntry[] {
  const completions = scanCompletions(rows);
  const paces = new Map(scanPaces(completions).map((pace) => [`${pace.address}|${pace.at}`, pace.ms]));
  const cutoff = now - windowMs;
  return completions
    .filter((item) => item.atMs >= cutoff)
    .sort((a, b) => b.atMs - a.atMs)
    .map((item) => {
      const name = String(item.row.contract_name || "").trim();
      return {
        address: item.address,
        name: name || null,
        result: verdictOf(item.row).label,
        score: heatOf(item.row),
        ms: paces.get(`${item.address}|${item.at}`) ?? null,
        at: item.at,
        origin: scanOrigin(item.row),
      };
    });
}

export function hoursFromStats(stats: unknown): ScanRateHour[] {
  if (!stats || typeof stats !== "object") return [];
  const hours = (stats as { hours?: unknown }).hours;
  if (!Array.isArray(hours)) return [];
  return hours
    .map((row) => {
      if (!row || typeof row !== "object") return null;
      const item = row as Record<string, unknown>;
      const hour = String(item.hour || "");
      const scans = Number(item.scans);
      const avgMs = Number(item.avgMs);
      const lastMs = Number(item.lastMs);
      if (!hour || !Number.isFinite(scans) || !Number.isFinite(avgMs)) return null;
      return { hour, scans, avgMs, lastMs: Number.isFinite(lastMs) ? lastMs : avgMs };
    })
    .filter((row): row is ScanRateHour => row != null);
}
