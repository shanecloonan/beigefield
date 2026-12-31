import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeBlendRuns } from "./board";
import { analyzeSource, checksumAddress, joinSources, readFixture, runFixturePhases, selectorOf, sourceSignals } from "./phases";

describe("bug bounty phases", () => {
  it("flags the leaky fixture and leaves the safe fixture quiet", () => {
    const leaky = sourceSignals(readFixture("leaky"));
    const safe = sourceSignals(readFixture("safe"));
    assert.ok(leaky.some((row) => row.rule === "unrestricted-balance-transfer"));
    assert.equal(safe.some((row) => row.rule === "unrestricted-balance-transfer"), false);
    assert.equal(runFixturePhases("leaky").findings.find((row) => row.rule === "unrestricted-balance-transfer")?.swc, "SWC-105");
    assert.equal(checksumAddress("0x1f98431c8ad98523631ae4a59f267346ea31f984"), "0x1F98431c8aD98523631AE4a59f267346ea31F984");
    assert.equal(selectorOf("transfer(address,uint256)"), "0xa9059cbb");
    const joined = joinSources({ "Leaky.sol": { content: readFixture("leaky") } });
    assert.ok(analyzeSource(joined, "joined").some((row) => row.rule === "unrestricted-balance-transfer" && row.swc === "SWC-105"));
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
