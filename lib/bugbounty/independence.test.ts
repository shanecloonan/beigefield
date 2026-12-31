import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { summarizeBlendRuns as summarizeBlend } from "../eth-scanner/blend-board";
import { summarizeBlendRuns as summarizeBugBounty } from "./board";
import { parseBountySpreadsheet as parseBlendSheet } from "../eth-scanner/bounty-spreadsheet";
import { parseBountySpreadsheet as parseBugBountySheet } from "./bounty-spreadsheet";
import { groupByEngineRule as groupBlend } from "../eth-scanner/desk/blend-groups";
import { groupByEngineRule as groupBugBounty } from "./groups";
import { summarizeScanRate as summarizeBlendRate } from "../eth-scanner/scan-rate";
import { summarizeScanRate as summarizeBugBountyRate } from "./scan-rate";

const ROOT = new URL("../..", import.meta.url);

function read(rel: string): string {
  return readFileSync(new URL(rel, ROOT), "utf8");
}

function walk(dir: string): string[] {
  const abs = new URL(dir, ROOT);
  const out: string[] = [];
  for (const name of readdirSync(abs)) {
    const rel = join(dir, name);
    const path = new URL(rel, ROOT);
    if (statSync(path).isDirectory()) out.push(...walk(rel));
    else out.push(rel);
  }
  return out;
}

const BLEND_DESK_IMPORTS = [
  "@/lib/eth-scanner/blend-board",
  "@/lib/eth-scanner/blend-stats",
  "@/lib/eth-scanner/scan-rate",
  "@/lib/eth-scanner/bounty-spreadsheet",
  "@/lib/eth-scanner/bounty-queue",
  "@/lib/eth-scanner/chain-filters",
  "@/lib/eth-scanner/desk/blend-groups",
  "@/lib/eth-scanner/lists",
  "@/lib/eth-scanner/scan-lists",
  "@/lib/eth-scanner/run-blend",
  "@/lib/eth-scanner/random-verified",
  "@/lib/eth-scanner/python-runtime",
  "@/lib/eth-scanner/capabilities",
  "./blend-board",
  "./blend-stats",
  "./blend-app",
];

describe("bug bounty desk copy", () => {
  it("does not import the blend desk modules", () => {
    const files = [
      ...walk("lib/bugbounty"),
      ...walk("app/bugbounty"),
      ...walk("app/api/bugbounty"),
    ].filter((file) => (file.endsWith(".ts") || file.endsWith(".tsx")) && !file.endsWith(".test.ts"));
    assert.ok(files.length >= 10);
    for (const file of files) {
      const source = read(file);
      assert.equal(source.includes("export * from"), false, file);
      assert.equal(source.includes('from "@/lib/eth-scanner/blend-board"'), false, file);
      for (const needle of BLEND_DESK_IMPORTS) {
        assert.equal(source.includes(needle), false, `${file} imports ${needle}`);
      }
      assert.equal(source.includes("/api/blend"), false, file);
      assert.equal(source.includes("blend-scan-"), false, file);
    }
    assert.match(read("lib/bugbounty/scan-rate.ts"), /bugbounty-scan-rate/);
    assert.equal(read("lib/eth-scanner/scan-rate.ts").includes("bugbounty-scan-rate"), false);
    assert.match(read("app/blend/blend-app.tsx"), /blend-scan-beam/);
    assert.match(read("app/bugbounty/bugbounty-app.tsx"), /bugbounty-scan-beam/);
  });

  it("matches blend verdicts, ranking, spreadsheet parsing, grouping, and scan rate when no core surface is stored", () => {
    const rows = [
      {
        address: "0x1111111111111111111111111111111111111111",
        blend_bucket: "drain-found",
        blend_heat: 9,
        heat: 2,
        status: "done",
        funds_usd: 4000,
        contract_name: "Vault",
        created_at: "2026-01-02T00:00:00Z",
        discovery_source: "master_list",
        list_id: "list-1",
      },
      {
        address: "0x2222222222222222222222222222222222222222",
        heat: 3,
        bucket: "manual-review",
        status: "done",
        tvl_usd: 80,
        created_at: "2026-01-03T00:00:00Z",
      },
      {
        address: "0x3333333333333333333333333333333333333333",
        blend_bucket: "no",
        heat: 0,
        status: "dropped",
        money_at_risk_usd: 10,
      },
    ];
    const now = Date.parse("2026-01-04T00:00:00Z");
    const bugbounty = summarizeBugBounty(rows, 100, now);
    const blend = summarizeBlend(rows, 100, now);
    assert.equal(bugbounty.scanned, blend.scanned);
    assert.deepEqual(bugbounty.totals, blend.totals);
    assert.deepEqual(
      bugbounty.leaderboard.map((row) => [row.address, row.verdict, row.peak_heat]),
      blend.leaderboard.map((row) => [row.address, row.verdict, row.peak_heat]),
    );

    const csv = new TextEncoder().encode(
      "contract address\n0x1111111111111111111111111111111111111111\nnot-an-address\n",
    ).buffer;
    assert.deepEqual(parseBugBountySheet(csv, "bounty.csv"), parseBlendSheet(csv, "bounty.csv"));

    const findings = [
      { engine: "ityfuzz", rule: "reentrancy", label: "Bug Bounty Potential" as const },
      { engine: "halmos", rule: "reentrancy", label: "evidence only" as const },
    ];
    assert.deepEqual(groupBugBounty(findings), groupBlend(findings));

    const rateRows = [
      { address: "0x1111111111111111111111111111111111111111", kind: "lane-a", created_at: "2026-01-03T00:00:00Z" },
      {
        address: "0x1111111111111111111111111111111111111111",
        kind: "blend",
        created_at: "2026-01-03T00:02:00Z",
        blend_bucket: "maybe",
        heat: 2,
      },
      { address: "0x2222222222222222222222222222222222222222", kind: "lane-a", created_at: "2026-01-03T00:03:00Z" },
      {
        address: "0x2222222222222222222222222222222222222222",
        kind: "blend",
        created_at: "2026-01-03T00:06:00Z",
        blend_bucket: "no",
        heat: 0,
      },
    ];
    assert.deepEqual(summarizeBugBountyRate(rateRows), summarizeBlendRate(rateRows));
  });

  it("relabels the page and keeps blend noindex and feature flags", () => {
    const page = read("app/bugbounty/page.tsx");
    const app = read("app/bugbounty/bugbounty-app.tsx");
    const blendPage = read("app/blend/page.tsx");
    const blendApp = read("app/blend/blend-app.tsx");
    assert.match(page, /title: "Bug Bounty"/);
    assert.match(page, /robots: \{ index: false, follow: false \}/);
    assert.match(blendPage, /robots: \{ index: false, follow: false \}/);
    assert.match(app, /Beigefield · Bug Bounty/);
    assert.match(app, />Bug Bounty</);
    assert.match(app, /\/api\/bugbounty\/stats/);
    assert.match(app, /\/api\/bugbounty\/bounty/);
    assert.match(app, /\/api\/bugbounty\/rate/);
    assert.match(app, /\/api\/bugbounty\/phases/);
    assert.match(app, /Phases/);
    assert.match(app, /Bug Bounty Potential/);
    assert.equal(app.includes(">Blend<"), false);
    assert.match(blendApp, />Blend</);
    assert.match(blendApp, /\/api\/blend\/stats/);

    for (const route of [
      "app/api/bugbounty/route.ts",
      "app/api/bugbounty/stats/route.ts",
      "app/api/bugbounty/status/route.ts",
      "app/api/bugbounty/rate/route.ts",
      "app/api/bugbounty/bounty/route.ts",
      "app/api/bugbounty/random/route.ts",
      "app/api/bugbounty/phases/route.ts",
    ]) {
      const source = read(route);
      assert.match(source, /X-Robots-Tag": "noindex, nofollow"/);
    }
    assert.match(read("app/api/bugbounty/random/route.ts"), /blendRandomEnabled/);
    assert.match(read("app/api/bugbounty/random/route.ts"), /ETH_SCANNER_BLEND_RANDOM/);
    assert.match(read("app/api/bugbounty/route.ts"), /runBlendCli/);
    assert.match(read("app/api/bugbounty/route.ts"), /applyCoreScan/);
    assert.equal(read("app/api/blend/route.ts").includes("applyCoreScan"), false);
    assert.equal(read("lib/eth-scanner/blend-board.ts").includes("bugbounty-core"), false);
    assert.match(read("app/api/bugbounty/stats/route.ts"), /@\/lib\/bugbounty\/board/);
    assert.match(read("app/api/bugbounty/bounty/route.ts"), /@\/lib\/bugbounty\/bounty-queue/);
  });
});
