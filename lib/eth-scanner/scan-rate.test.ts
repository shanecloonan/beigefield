import assert from "node:assert/strict";
import test from "node:test";
import { scanCompletions, scanLog, scanPaces, summarizeScanRate } from "./scan-rate";

const A = "0x1111111111111111111111111111111111111111";
const B = "0x2222222222222222222222222222222222222222";
const C = "0x3333333333333333333333333333333333333333";

test("a lane-a row and the blend row after it count as one scan", () => {
  const completions = scanCompletions([
    { address: A, kind: "lane-a", created_at: "2026-12-30T08:00:00.000Z" },
    { address: A, kind: "blend", created_at: "2026-12-30T08:00:01.000Z" },
    { address: B, kind: "lane-a", created_at: "2026-12-30T08:00:20.000Z" },
    { address: B, kind: "blend", created_at: "2026-12-30T08:00:21.000Z" },
  ]);
  assert.equal(completions.length, 2);
  assert.equal(completions[0].at, "2026-12-30T08:00:01.000Z");
  assert.equal(completions[1].address, B);
});

test("idle gaps are left out of the per-scan pace", () => {
  const paces = scanPaces([
    { address: A, at: "2026-12-30T08:00:00.000Z", atMs: Date.parse("2026-12-30T08:00:00.000Z"), row: { address: A } },
    { address: B, at: "2026-12-30T08:00:18.000Z", atMs: Date.parse("2026-12-30T08:00:18.000Z"), row: { address: B } },
    { address: C, at: "2026-12-30T09:00:00.000Z", atMs: Date.parse("2026-12-30T09:00:00.000Z"), row: { address: C } },
  ]);
  assert.equal(paces.length, 1);
  assert.equal(paces[0].ms, 18_000);
  assert.equal(paces[0].address, B);
});

test("the summary keeps the latest pace, the average, and hourly history", () => {
  const summary = summarizeScanRate([
    { address: A, kind: "blend", created_at: "2026-12-30T08:00:00.000Z" },
    { address: B, kind: "blend", created_at: "2026-12-30T08:00:10.000Z" },
    { address: C, kind: "blend", created_at: "2026-12-30T08:00:30.000Z" },
  ]);
  assert.equal(summary.latestMs, 20_000);
  assert.equal(summary.averageMs, 15_000);
  assert.equal(summary.recent.length, 2);
  assert.equal(summary.hours.length, 1);
  assert.equal(summary.hours[0].scans, 2);
});

test("the day log keeps the blend result, score, duration, and time", () => {
  const now = Date.parse("2026-12-30T08:01:00.000Z");
  const log = scanLog(
    [
      { address: A, kind: "lane-a", created_at: "2026-12-30T08:00:00.000Z", heat: 0, blend_bucket: null },
      { address: A, kind: "blend", created_at: "2026-12-30T08:00:01.000Z", contract_name: "Vault", blend_bucket: "no", blend_heat: 0, heat: 0, discovery_source: "master_list", list_id: "list-2" },
      { address: B, kind: "blend", created_at: "2026-12-30T08:00:19.000Z", contract_name: "Pool", blend_bucket: "maybe", blend_heat: 4, heat: 1, discovery_source: "random_scan" },
      { address: C, kind: "blend", created_at: "2026-12-28T08:00:00.000Z", blend_bucket: "no", heat: 0 },
    ],
    now,
  );
  assert.equal(log.length, 2);
  assert.equal(log[0].name, "Pool");
  assert.equal(log[0].result, "Maybe");
  assert.equal(log[0].score, 4);
  assert.equal(log[0].ms, 18_000);
  assert.equal(log[0].origin, "Auto scan");
  assert.equal(log[1].name, "Vault");
  assert.equal(log[1].result, "No");
  assert.equal(log[1].ms, null);
  assert.equal(log[1].origin, "Manual list");
});
