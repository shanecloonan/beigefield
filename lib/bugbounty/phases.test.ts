import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarizeBlendRuns } from "./board";
import { analyzeSource, checksumAddress, joinSources, readFixture, runFixturePhases, selectorOf, sourceSignals } from "./phases";
import {
  abiFunctionSignatures,
  compilerNote,
  deploymentNote,
  interfaceNotes,
  matchHacks,
  privilegeNotes,
  selectorsFromBytecode,
  tokenNote,
} from "./intel";

describe("bug bounty phases", () => {
  it("flags the leaky fixture and leaves the safe fixture quiet", () => {
    const leaky = sourceSignals(readFixture("leaky"));
    const safe = sourceSignals(readFixture("safe"));
    assert.ok(leaky.some((row) => row.rule === "unrestricted-balance-transfer"));
    assert.equal(safe.some((row) => row.rule === "unrestricted-balance-transfer"), false);
    assert.equal(sourceSignals("function withdraw() external onlyOwner { payable(msg.sender).transfer(address(this).balance); }").some((row) => row.rule === "unrestricted-balance-transfer"), false);
    assert.equal(sourceSignals("function sell() external { target.call{value: address(this).balance}(data); msg.sender.transfer(address(this).balance); }").some((row) => row.rule === "unrestricted-balance-transfer"), false);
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

  it("reads ABI privileges, interfaces, bytecode selectors, and history without changing heat", () => {
    const proxy = abiFunctionSignatures([
      { type: "function", name: "upgradeTo", inputs: [{ type: "address" }] },
      { type: "function", name: "changeAdmin", inputs: [{ type: "address" }] },
      { type: "function", name: "implementation", inputs: [] },
    ]);
    const token = abiFunctionSignatures([
      { type: "function", name: "transfer", inputs: [{ type: "address" }, { type: "uint256" }] },
      { type: "function", name: "balanceOf", inputs: [{ type: "address" }] },
      { type: "function", name: "totalSupply", inputs: [] },
      { type: "function", name: "mint", inputs: [{ type: "address" }, { type: "uint256" }] },
      { type: "function", name: "pause", inputs: [] },
      { type: "function", name: "blacklist", inputs: [{ type: "address" }] },
    ]);
    assert.deepEqual(privilegeNotes([...proxy, ...token]), ["mint", "pause", "blacklist", "upgrade", "change admin"]);
    assert.deepEqual(interfaceNotes(token), ["ERC-20"]);
    assert.deepEqual(selectorsFromBytecode("0x600063a9059cbb600063ffffffff"), ["0xa9059cbb"]);
    assert.equal(
      tokenNote({ symbol: "USDC", name: "USD//Coin", decimals: 6, website: "https://www.centre.io" }),
      "USDC · USD//Coin · 6 decimals · https://www.centre.io",
    );
    assert.equal(
      deploymentNote({ deployer: "0x95Ba4cF87D6723ad9C0Db21737D862bE80e93911", blockNumber: "6082465", transactionHash: "0xe7e0fe390354509cd08c9a0168536938600ddc552b3f7cb96030ebef62e75895" }),
      "deployer 0x95ba4cf87d6723ad9c0db21737d862be80e93911 · block 6082465 · 0xe7e0fe39",
    );
    assert.equal(
      compilerNote({ compiler: "solc", compilerVersion: "0.4.24+commit.e67f0147", name: "FiatTokenProxy", compilerSettings: { optimizer: { enabled: false } } }),
      "solc 0.4.24+commit.e67f0147 · FiatTokenProxy · optimizer off",
    );
    assert.deepEqual(
      matchHacks(["Euler V1", "USDC"], [{ name: "Euler V1", classification: "Token & Share Accounting", amount: 197000000 }]),
      ["Euler V1 · Token & Share Accounting · $197,000,000"],
    );
    assert.deepEqual(matchHacks(["Eul"], [{ name: "Euler V1", classification: "Token & Share Accounting", amount: 1 }]), []);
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
