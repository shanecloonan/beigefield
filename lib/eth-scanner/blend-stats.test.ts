import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { summarizeBlendRuns } from "./blend-board";
import {
  BLEND_SCAN_PAGE,
  BLEND_SCAN_SOURCE,
  loadBlendScanRows,
  scanRowsForChain,
  uniqueScanRows,
  type BlendScanFilter,
  type BlendScanQueryResult,
  type BlendScanStore,
} from "./blend-stats";

type FakeRow = {
  id: string;
  chain?: string;
  address: string;
  heat?: number;
  blend_heat?: number;
  blend_bucket?: string;
  bucket?: string;
  created_at: string;
  status: string;
};

function addr(n: number): string {
  return `0x${n.toString(16).padStart(40, "0")}`;
}

function makeRows(count: number, extras: Partial<FakeRow> = {}): FakeRow[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `id-${i + 1}`,
    chain: extras.chain ?? "ethereum",
    address: addr(i + 1),
    heat: extras.heat ?? 0,
    blend_bucket: extras.blend_bucket ?? "no",
    created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
    status: extras.status ?? "done",
  }));
}

function fakeStore(
  rows: FakeRow[],
  options: { failPage?: number; missingBlend?: boolean; failCount?: boolean } = {},
): BlendScanStore {
  return {
    from() {
      const ctx = {
        columns: "",
        head: false,
        from: 0,
        to: 0,
        limit: null as number | null,
      };
      const run = async (): Promise<BlendScanQueryResult> => {
        if (options.missingBlend && ctx.columns.includes("blend_heat")) {
          return { data: null, error: { message: "column blend_heat does not exist" } };
        }
        if (ctx.head) {
          if (options.failCount) return { data: null, error: { message: "count failed" }, count: null };
          return { data: null, error: null, count: rows.length };
        }
        if (ctx.limit != null) return { data: rows.slice(0, ctx.limit), error: null };
        const pageIndex = Math.floor(ctx.from / BLEND_SCAN_PAGE);
        if (options.failPage != null && pageIndex === options.failPage) {
          return { data: null, error: { message: "page failed" } };
        }
        return { data: rows.slice(ctx.from, ctx.to + 1), error: null };
      };
      const filter = {
        select(columns: string, opts?: { count?: "exact"; head?: boolean }) {
          ctx.columns = columns;
          ctx.head = Boolean(opts?.head);
          return filter;
        },
        order() {
          return filter;
        },
        range(from: number, to: number) {
          ctx.from = from;
          ctx.to = to;
          ctx.limit = null;
          return run();
        },
        limit(count: number) {
          ctx.limit = count;
          return run();
        },
        then(resolve: (value: BlendScanQueryResult) => unknown, reject?: (reason: unknown) => unknown) {
          return run().then(resolve, reject);
        },
      } as BlendScanFilter;
      return filter;
    },
  };
}

test("the loader pages past the old 20,000-row cap", async () => {
  const rows = makeRows(25_000);
  const loaded = await loadBlendScanRows(fakeStore(rows), "ethereum");
  assert.equal(loaded.complete, true);
  assert.equal(loaded.tableRowCount, 25_000);
  assert.equal(loaded.rowCount, 25_000);
  assert.equal(loaded.rows.length, 25_000);
  const board = summarizeBlendRuns(loaded.rows, 100, Date.now(), "ethereum");
  assert.equal(board.scanned, 25_000);
  assert.equal(board.totals.no, 25_000);
});

test("chain row counts ignore other chains and treat a blank chain as Ethereum", async () => {
  const rows = [
    ...makeRows(3),
    { id: "blank", address: addr(90), created_at: "2026-02-01T00:00:00Z", status: "done", blend_bucket: "maybe" },
    { id: "bsc", chain: "bsc", address: addr(91), created_at: "2026-02-02T00:00:00Z", status: "done", blend_bucket: "no" },
  ];
  assert.equal(scanRowsForChain(rows, "ethereum").length, 4);
  assert.equal(scanRowsForChain(rows, "bsc").length, 1);
  const loaded = await loadBlendScanRows(fakeStore(rows), "bsc");
  assert.equal(loaded.complete, true);
  assert.equal(loaded.tableRowCount, 5);
  assert.equal(loaded.rowCount, 1);
  const board = summarizeBlendRuns(loaded.rows, 100, Date.now(), "bsc");
  assert.equal(board.scanned, 1);
});

test("a failed page is an error, not a partial total", async () => {
  await assert.rejects(() => loadBlendScanRows(fakeStore(makeRows(2_500), { failPage: 1 })), /page failed/);
});

test("a missing count is an error", async () => {
  await assert.rejects(() => loadBlendScanRows(fakeStore(makeRows(3), { failCount: true })), /count failed/);
});

test("column fallback still loads the table when blend columns are absent", async () => {
  const loaded = await loadBlendScanRows(fakeStore(makeRows(4), { missingBlend: true }), "ethereum");
  assert.equal(loaded.complete, true);
  assert.equal(loaded.rows.length, 4);
  assert.equal(loaded.columns.includes("blend_heat"), false);
});

test("duplicate ids from overlapping pages count once", () => {
  const row = { id: "same", address: addr(1), status: "done" };
  assert.equal(uniqueScanRows([row, { ...row }, { id: "other", address: addr(2) }]).length, 2);
});

test("the stats route and page name the source table and refuse partial totals", () => {
  const route = readFileSync(new URL("../../app/api/blend/stats/route.ts", import.meta.url), "utf8");
  const page = readFileSync(new URL("../../app/blend/blend-app.tsx", import.meta.url), "utf8");
  assert.equal(route.includes("MAX_ROWS"), false);
  assert.equal(route.includes("20_000"), false);
  assert.match(route, /loadBlendScanRows/);
  assert.match(route, /complete: true/);
  assert.match(route, /Scan totals are incomplete/);
  assert.match(page, /public\.test_scan_runs/);
  assert.match(page, /latest finished scan/);
  assert.match(page, /scan rows/);
  assert.match(page, /boardError/);
  assert.match(page, /Scan totals unavailable/);
  assert.equal(BLEND_SCAN_SOURCE, "public.test_scan_runs");
});
