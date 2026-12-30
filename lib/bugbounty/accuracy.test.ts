import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { receiptDetails, summarizeBlendRuns, verdictOf } from "./board";

type FixtureReport = {
  bucket: string;
  heat: number;
  findings?: { kind?: string; rule?: string; agreement_score?: number; engines_agreeing?: string[] }[];
  heat_breakdown?: Record<string, unknown>;
  target?: { funds_usd?: number };
  bug_classes?: string[];
  drain_probability?: number;
};

const ADDR = {
  leaky: "0x1111111111111111111111111111111111111111",
  safe: "0x2222222222222222222222222222222222222222",
  strategy: "0x3333333333333333333333333333333333333333",
  evidence: "0x4444444444444444444444444444444444444444",
  incentive: "0x5555555555555555555555555555555555555555",
  knownSafe: "0x514910771af9ca656af840dff83e8264ecf986ca",
  empty: "0x6666666666666666666666666666666666666666",
};

function loadFixtures(): Record<string, FixtureReport> {
  const script = `
import json
from eth_scanner.deep.blend.orchestrator import run_blend
from eth_scanner.deep.blend.fixtures import FIXTURES, logs_for
out = {name: run_blend(fixture=name) for name in ["leaky", "safe", "leaky-strategy", "evidence-only", "incentive"]}
out["known-safe"] = run_blend(
    logs=logs_for(FIXTURES["leaky"]),
    address="0x514910771af9ca656af840dff83e8264ecf986ca",
    contract_name="LinkToken",
    funds_usd=5000000,
)
out["empty"] = run_blend(logs=logs_for(FIXTURES["leaky"]), funds_usd=0, address="0x" + "66" * 20)
print(json.dumps(out))
`;
  const ran = spawnSync("python3", ["-c", script], {
    cwd: new URL("../../eth-scanner", import.meta.url),
    env: { ...process.env, PYTHONPATH: "src" },
    encoding: "utf8",
  });
  assert.equal(ran.status, 0, ran.stderr || "fixture scan failed");
  return JSON.parse(ran.stdout) as Record<string, FixtureReport>;
}

function stored(address: string, name: string, report: FixtureReport, created: string) {
  return {
    address,
    kind: "blend",
    status: "done",
    created_at: created,
    heat: report.heat,
    blend_heat: report.heat,
    blend_bucket: report.bucket,
    contract_name: name,
    funds_usd: report.target?.funds_usd ?? null,
    proven_caller_profit: (report.findings || []).some((finding) => finding.kind === "drain-proof"),
    known_safe: Boolean(report.heat_breakdown?.known_safe),
    heat_breakdown: {},
    bug_classes: report.bug_classes || [],
    blend_receipt: {
      bucket: report.bucket,
      heat: report.heat,
      findings: report.findings || [],
      heat_breakdown: report.heat_breakdown || {},
      bug_classes: report.bug_classes || [],
    },
  };
}

describe("bug bounty accuracy on known fixtures", () => {
  const reports = loadFixtures();

  it("keeps the scanner verdict for leaky, safe, strategy, evidence, and incentive fixtures", () => {
    const cases: [string, string, string][] = [
      ["leaky", ADDR.leaky, "yes"],
      ["safe", ADDR.safe, "no"],
      ["leaky-strategy", ADDR.strategy, "yes"],
      ["evidence-only", ADDR.evidence, "maybe"],
      ["incentive", ADDR.incentive, "maybe"],
      ["known-safe", ADDR.knownSafe, "maybe"],
      ["empty", ADDR.empty, "maybe"],
    ];
    for (const [name, address, verdict] of cases) {
      const row = stored(address, name, reports[name], "2026-12-01T00:00:00Z");
      assert.equal(verdictOf(row).verdict, verdict, name);
    }
  });

  it("does not let a later lane-a row erase a proven drain, and ranks Yes first", () => {
    const rows = [
      stored(ADDR.leaky, "leaky", reports.leaky, "2026-12-01T00:00:00Z"),
      stored(ADDR.safe, "safe", reports.safe, "2026-12-01T00:00:00Z"),
      stored(ADDR.strategy, "leaky-strategy", reports["leaky-strategy"], "2026-12-01T00:00:00Z"),
      stored(ADDR.evidence, "evidence-only", reports["evidence-only"], "2026-12-01T00:00:00Z"),
      stored(ADDR.incentive, "incentive", reports.incentive, "2026-12-01T00:00:00Z"),
      stored(ADDR.knownSafe, "LinkToken", reports["known-safe"], "2026-12-01T00:00:00Z"),
      stored(ADDR.empty, "empty", reports.empty, "2026-12-01T00:00:00Z"),
      {
        address: ADDR.leaky,
        kind: "lane-a",
        status: "done",
        created_at: "2026-12-02T00:00:00Z",
        heat: 0,
        bucket: "lane-a-cool",
        funds_usd: 1000,
      },
      {
        address: "0x7777777777777777777777777777777777777777",
        kind: "blend",
        status: "done",
        created_at: "2026-12-01T00:00:00Z",
        heat: 8,
        blend_heat: 8,
        blend_bucket: "maybe",
        funds_usd: 9000,
        contract_name: "hot-maybe",
      },
    ];
    const board = summarizeBlendRuns(rows, 100, Date.parse("2026-12-03T00:00:00Z"));
    const leaky = board.leaderboard.find((row) => row.address === ADDR.leaky);
    assert.equal(leaky?.verdict, "yes");
    assert.equal(leaky?.heat, reports.leaky.heat);
    assert.equal(leaky?.contract_name, "leaky");
    assert.equal(board.totals.yes, 2);
    assert.equal(board.leaderboard[0].verdict, "yes");
    assert.equal(board.leaderboard[1].verdict, "yes");
    assert.ok(board.leaderboard.findIndex((row) => row.contract_name === "hot-maybe") > 1);
    const known = board.leaderboard.find((row) => row.address === ADDR.knownSafe);
    assert.equal(known?.verdict, "maybe");
    assert.ok(known?.review_notes.includes("known safe"));
    assert.ok(known?.review_notes.includes("caller profit gated"));
    const empty = board.leaderboard.find((row) => row.address === ADDR.empty);
    assert.ok(empty?.review_notes.includes("no value held"));
    assert.equal(leaky?.review_notes.includes("funds unchecked"), false);
  });

  it("shows stored bug classes and engine agreement without changing the verdict", () => {
    const leaky = stored(ADDR.leaky, "leaky", reports.leaky, "2026-12-01T00:00:00Z");
    const safe = stored(ADDR.safe, "safe", reports.safe, "2026-12-01T00:00:00Z");
    const leakyDetails = receiptDetails(leaky);
    assert.equal(verdictOf(leaky).verdict, "yes");
    assert.equal(leakyDetails.finding_rule, "no_third_party_balance_drop");
    assert.ok(leakyDetails.bug_classes.includes("unprivileged-caller-profit"));
    assert.equal(leakyDetails.engines_agreeing.length, 4);
    assert.equal(leakyDetails.agreement_score, 1);
    assert.equal(verdictOf(safe).verdict, "no");
    assert.equal(receiptDetails(safe).finding_rule, null);
    const board = summarizeBlendRuns([leaky, safe], 100, Date.parse("2026-12-03T00:00:00Z"));
    assert.equal(board.leaderboard[0].verdict, "yes");
    assert.equal(board.leaderboard[0].finding_rule, "no_third_party_balance_drop");
    assert.equal(board.totals.yes, 1);
    assert.equal(board.totals.no, 1);
  });
});
