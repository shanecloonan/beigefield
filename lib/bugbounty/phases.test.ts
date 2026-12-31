import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeBlendRuns } from "./board";
import { readFixture, runFixturePhases, sourceSignals } from "./phases";

describe("bug bounty phases", () => {
  it("flags the leaky fixture and leaves the safe fixture quiet", () => {
    const leaky = sourceSignals(readFixture("leaky"));
    const safe = sourceSignals(readFixture("safe"));
    assert.ok(leaky.some((row) => row.rule === "unrestricted-balance-transfer"));
    assert.equal(safe.some((row) => row.rule === "unrestricted-balance-transfer"), false);
  });

  it("runs Solhint without changing a stored verdict", () => {
    const leaky = runFixturePhases("leaky");
    const safe = runFixturePhases("safe");
    assert.ok(leaky.findings.some((row) => row.phase === "source-signals"));
    assert.ok(leaky.findings.some((row) => row.phase === "solhint" && row.rule !== "solhint-unavailable"));
    assert.ok(safe.findings.some((row) => row.phase === "solhint" && row.rule !== "solhint-unavailable"));
    assert.equal(safe.findings.some((row) => row.rule === "unrestricted-balance-transfer"), false);
    const board = summarizeBlendRuns([
      {
        address: "0x1111111111111111111111111111111111111111",
        kind: "blend",
        status: "done",
        blend_bucket: "drain-found",
        heat: 3,
        blend_heat: 3,
      },
    ]);
    assert.equal(board.totals.yes, 1);
    assert.equal(board.leaderboard[0].heat, 3);
  });
});
