import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CHAIN_FILTERS, DEFAULT_CHAIN, normalizeChain } from "./chain-filters";

describe("blend chain filter", () => {
  it("keeps Ethereum as the default and lists the other EVM chains", () => {
    assert.equal(DEFAULT_CHAIN, "ethereum");
    assert.deepEqual(
      CHAIN_FILTERS.map((item) => item.id),
      ["ethereum", "bsc", "arbitrum", "base", "optimism", "polygon", "solana", "all"],
    );
    assert.equal(normalizeChain(""), "ethereum");
    assert.equal(normalizeChain("op"), "optimism");
    assert.equal(normalizeChain("matic"), "polygon");
    assert.equal(normalizeChain("bnb"), "bsc");
  });

  it("badges a chain on the blend board and schedules a modest monitor", () => {
    const board = readFileSync(new URL("../../app/blend/blend-app.tsx", import.meta.url), "utf8");
    assert.match(board, /border-brand-700/);
    assert.match(board, /\{row\.chain \|\| "ethereum"\}/);
    assert.match(board, /scanDate\(row\.scanned_at\)/);
    assert.match(board, /scanDate\(row\.at\)/);
    assert.match(board, /Upload spreadsheet/);
    assert.ok(board.indexOf("bounty-heading") < board.indexOf("board-heading"));
    assert.match(board, /contract address/);
    assert.match(board, /\/api\/blend\/bounty/);
    assert.match(board, /\/api\/blend\/rate/);
    assert.match(board, /Scan rate/);
    assert.match(board, /Live scan/);
    assert.match(board, /Latest scans/);
    assert.match(board, /Last 24 hours/);
    assert.match(board, /Auto scan/);
    assert.match(board, /Manual list/);
    assert.match(board, /<select/);
    assert.match(board, /<details/);
    assert.match(board, />Info</);
    assert.match(board, /Bug Bounty Potential/);
    assert.match(board, /review_notes/);
    assert.match(board, /Unchecked/);
    assert.doesNotMatch(board, /Drain found|Already drained|no drain/);
    assert.match(board, /blend-scan-beam/);
    const status = readFileSync(new URL("../../app/api/blend/status/route.ts", import.meta.url), "utf8");
    assert.match(status, /blend_pipeline_stages/);
    assert.match(status, /stages/);
    assert.match(board, /timeZone: "UTC"/);
    const workflow = readFileSync(
      new URL("../../.github/workflows/evm-scanner-monitor.yml", import.meta.url),
      "utf8",
    );
    assert.match(workflow, /20 \*\/6 \* \* \*/);
    for (const chain of ["bsc", "arbitrum", "base", "optimism", "polygon"]) {
      assert.match(workflow, new RegExp(chain));
    }
    assert.match(workflow, /discover soft-failed/);
    assert.match(workflow, /max-parallel: 1/);
    const eth = readFileSync(
      new URL("../../.github/workflows/eth-scanner-monitor.yml", import.meta.url),
      "utf8",
    );
    assert.match(eth, /\*\/10 \* \* \* \*/);
  });
});
