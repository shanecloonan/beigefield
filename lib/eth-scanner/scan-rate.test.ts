import assert from "node:assert/strict";
import test from "node:test";
import { scanCompletions, scanPaces, summarizeScanRate } from "./scan-rate";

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
    { address: A, at: "2026-12-30T08:00:00.000Z", atMs: Date.parse("2026-12-30T08:00:00.000Z") },
    { address: B, at: "2026-12-30T08:00:18.000Z", atMs: Date.parse("2026-12-30T08:00:18.000Z") },
    { address: C, at: "2026-12-30T09:00:00.000Z", atMs: Date.parse("2026-12-30T09:00:00.000Z") },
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
