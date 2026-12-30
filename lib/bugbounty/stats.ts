/**
 * Load Bug Bounty desk scan rows from public.test_scan_runs.
 * Pages through the whole table. A short read is incomplete, never a total.
 */

import { chainOf, type BlendRunLike } from "@/lib/bugbounty/board";
import { DEFAULT_CHAIN, normalizeChain } from "@/lib/bugbounty/chain-filters";

export const BLEND_SCAN_TABLE = "test_scan_runs";
export const BLEND_SCAN_SOURCE = "public.test_scan_runs";
export const BLEND_SCAN_PAGE = 1000;
export const BLEND_SCAN_CONCURRENCY = 8;
/** Hard stop so a runaway table cannot hang the route. Hitting it is incomplete. */
export const BLEND_SCAN_SAFETY_CAP = 250_000;

export const BLEND_SCAN_COLUMN_SETS = [
  "id,chain,address,heat,blend_heat,blend_bucket,bucket,funds_usd,tvl_usd,money_at_risk_usd,funds_checked_at,contract_name,created_at,status,heat_breakdown,notes,drop_reason,discovery_source,list_id,kind,proven_caller_profit,known_safe,evidence_only,blend_receipt,drain_probability,bug_classes,agreement_score,engines_agreeing",
  "id,chain,address,heat,blend_heat,blend_bucket,bucket,funds_usd,tvl_usd,money_at_risk_usd,funds_checked_at,contract_name,created_at,status,heat_breakdown,notes,drop_reason,discovery_source,list_id",
  "id,chain,address,heat,blend_heat,blend_bucket,bucket,funds_usd,tvl_usd,money_at_risk_usd,contract_name,created_at,status,heat_breakdown,notes,drop_reason",
  "id,address,heat,blend_heat,blend_bucket,bucket,funds_usd,tvl_usd,money_at_risk_usd,contract_name,created_at,status,heat_breakdown,notes,drop_reason",
  "id,address,heat,bucket,funds_usd,tvl_usd,money_at_risk_usd,contract_name,created_at,status,heat_breakdown,notes,drop_reason",
  "id,address,heat,bucket,created_at,status,heat_breakdown,notes,drop_reason",
] as const;

export type BlendScanQueryError = { message?: string } | null;

export type BlendScanQueryResult = {
  data: BlendRunLike[] | null;
  error: BlendScanQueryError;
  count?: number | null;
};

export type BlendScanFilter = {
  select: (columns: string, options?: { count?: "exact"; head?: boolean }) => BlendScanFilter;
  order: (column: string, options?: { ascending?: boolean }) => BlendScanFilter;
  range: (from: number, to: number) => PromiseLike<BlendScanQueryResult>;
  limit: (count: number) => PromiseLike<BlendScanQueryResult>;
} & PromiseLike<BlendScanQueryResult>;

export type BlendScanStore = {
  from: (table: string) => BlendScanFilter;
};

export type BlendScanLoad = {
  columns: string;
  rows: BlendRunLike[];
  tableRowCount: number;
  rowCount: number;
  complete: boolean;
};

function schemaMiss(error: BlendScanQueryError): boolean {
  return Boolean(error && /column|schema cache/i.test(error.message || ""));
}

function queryError(error: BlendScanQueryError, fallback: string): Error {
  return new Error(error?.message || fallback);
}

function rowId(row: BlendRunLike): string {
  const id = (row as { id?: unknown }).id;
  return id == null ? "" : String(id);
}

/** Keep the first copy of each id. Offset pages can overlap if the table grows. */
export function uniqueScanRows(rows: BlendRunLike[]): BlendRunLike[] {
  const seen = new Set<string>();
  const out: BlendRunLike[] = [];
  for (const row of rows) {
    const id = rowId(row);
    if (id) {
      if (seen.has(id)) continue;
      seen.add(id);
    }
    out.push(row);
  }
  return out;
}

async function resolveColumns(store: BlendScanStore): Promise<string> {
  let last: BlendScanQueryError = null;
  for (const columns of BLEND_SCAN_COLUMN_SETS) {
    const { error } = await store.from(BLEND_SCAN_TABLE).select(columns).limit(1);
    if (!error) return columns;
    last = error;
    if (!schemaMiss(error)) throw queryError(error, "Could not read scan columns.");
  }
  throw queryError(last, "Could not read scan columns.");
}

async function countRows(store: BlendScanStore, columns: string): Promise<number> {
  const { error, count } = await store
    .from(BLEND_SCAN_TABLE)
    .select(columns, { count: "exact", head: true });
  if (error) throw queryError(error, "Could not count scan rows.");
  if (count == null || !Number.isFinite(count) || count < 0) {
    throw new Error("Scan row count was missing.");
  }
  return count;
}

async function readPage(
  store: BlendScanStore,
  columns: string,
  from: number,
): Promise<BlendRunLike[]> {
  const { data, error } = await store
    .from(BLEND_SCAN_TABLE)
    .select(columns)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + BLEND_SCAN_PAGE - 1);
  if (error) throw queryError(error, "Could not read scan rows.");
  return (data ?? []) as BlendRunLike[];
}

async function readAllPages(store: BlendScanStore, columns: string): Promise<{ rows: BlendRunLike[]; hitCap: boolean }> {
  const rows: BlendRunLike[] = [];
  for (let from = 0; from < BLEND_SCAN_SAFETY_CAP; from += BLEND_SCAN_PAGE * BLEND_SCAN_CONCURRENCY) {
    const batch: Promise<BlendRunLike[]>[] = [];
    for (let i = 0; i < BLEND_SCAN_CONCURRENCY; i += 1) {
      const offset = from + i * BLEND_SCAN_PAGE;
      if (offset >= BLEND_SCAN_SAFETY_CAP) break;
      batch.push(readPage(store, columns, offset));
    }
    const pages = await Promise.all(batch);
    for (const page of pages) rows.push(...page);
    if (pages.some((page) => page.length < BLEND_SCAN_PAGE)) {
      return { rows: uniqueScanRows(rows), hitCap: false };
    }
  }
  return { rows: uniqueScanRows(rows), hitCap: true };
}

/** Rows that belong to the selected chain. A blank chain is Ethereum. */
export function scanRowsForChain(rows: BlendRunLike[], chain = DEFAULT_CHAIN): BlendRunLike[] {
  const selected = normalizeChain(chain);
  if (selected === "all") return rows;
  return rows.filter((row) => chainOf(row) === selected);
}

/**
 * Read every scan row. complete is false when the table grew past the safety
 * cap or the loaded length does not cover the counted rows.
 */
export async function loadBlendScanRows(store: BlendScanStore, chain = DEFAULT_CHAIN): Promise<BlendScanLoad> {
  const columns = await resolveColumns(store);
  const counted = await countRows(store, columns);
  if (counted === 0) {
    return { columns, rows: [], tableRowCount: 0, rowCount: 0, complete: true };
  }
  if (counted > BLEND_SCAN_SAFETY_CAP) {
    return { columns, rows: [], tableRowCount: counted, rowCount: 0, complete: false };
  }
  const loaded = await readAllPages(store, columns);
  const tableRowCount = await countRows(store, columns);
  const complete = !loaded.hitCap && loaded.rows.length >= tableRowCount && tableRowCount <= BLEND_SCAN_SAFETY_CAP;
  return {
    columns,
    rows: complete ? loaded.rows : [],
    tableRowCount,
    rowCount: complete ? scanRowsForChain(loaded.rows, chain).length : 0,
    complete,
  };
}
