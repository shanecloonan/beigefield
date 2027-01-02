import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  extraEnginePromotes,
  parseAderynFindings,
  parseEchidnaFindings,
  parseFournalyzerReport,
  parseMedusaFindings,
  parseMythrilFindings,
  parseSemgrepFindings,
  runExtraEngines,
} from "./extra-engines";
import { localSemgrepFindings, maianBytecodeFindings, panoramixDrainFindings } from "./local-engines";

describe("bug bounty extra engines", () => {
  it("parses analyzer output and only promotes drain-class rules", () => {
    assert.equal(parseAderynFindings(JSON.stringify({
      high_issues: { issues: [{ detector_name: "reentrancy", title: "Reentrancy" }] },
    }))[0]?.rule, "aderyn-reentrancy");
    assert.equal(parseSemgrepFindings(JSON.stringify({
      results: [{ check_id: "rules.bugbounty-tx-origin", extra: { message: "tx.origin" } }],
    }))[0]?.rule, "semgrep-bugbounty-tx-origin");
    assert.equal(parseMythrilFindings(JSON.stringify({
      issues: [{ title: "Reentrancy", "swc-id": "107" }],
    }))[0]?.rule, "mythril-SWC-107");
    assert.equal(parseFournalyzerReport("## H-1 Unprotected withdraw\n").length, 1);
    assert.equal(parseEchidnaFindings("echidna_balance: failed!\n").length, 1);
    assert.equal(parseMedusaFindings("[FAILED] Property Test: Vault.ok()\n").length, 1);
    assert.equal(extraEnginePromotes("aderyn-reentrancy"), false);
    assert.equal(extraEnginePromotes("mythril-SWC-107"), false);
    assert.equal(extraEnginePromotes("mythril-SWC-105"), false);
    assert.equal(extraEnginePromotes("semgrep-bugbounty-tx-origin"), true);
    assert.equal(extraEnginePromotes("semgrep-bugbounty-selfdestruct"), false);
    assert.equal(extraEnginePromotes("whatsabi-selectors"), false);
    assert.equal(extraEnginePromotes("panoramix-decompiled"), false);
    assert.equal(extraEnginePromotes("4naly3er-H"), false);
    assert.equal(extraEnginePromotes("maian-prodigal"), false);
    assert.equal(extraEnginePromotes("maian-suicidal"), true);
    assert.equal(localSemgrepFindings("contract C { function f() external { require(tx.origin == msg.sender); } }").some((row) => row.rule === "semgrep-bugbounty-tx-origin"), true);
    assert.equal(panoramixDrainFindings("def leak():\n    address(msg.sender).transfer(address(this).balance)").some((row) => row.rule === "unrestricted-balance-transfer"), true);
    const weth = readFileSync(path.join(process.cwd(), "lib/bugbounty/fixtures/bytecode/weth.hex"), "utf8").trim();
    assert.equal(maianBytecodeFindings(weth).some((row) => row.rule === "maian-suicidal"), false);
  });

  it("records every extra engine and recovers WETH selectors with WhatsABI", () => {
    const bytecode = readFileSync(path.join(process.cwd(), "lib/bugbounty/fixtures/bytecode/weth.hex"), "utf8").trim();
    const runs: { tool: string; status: string; message: string }[] = [];
    const findings = runExtraEngines({
      source: "pragma solidity ^0.8.20; contract Target { function ping() external {} }",
      bytecode,
      label: "weth",
      record: (tool, status, message) => runs.push({ tool, status, message }),
    });
    assert.equal(findings.some((row) => row.rule === "whatsabi-selectors"), true);
    for (const tool of ["aderyn", "semgrep", "4naly3er", "panoramix", "whatsabi", "mythril", "echidna", "medusa", "teether", "halmos", "gigahorse"]) {
      assert.equal(runs.some((row) => row.tool === tool), true, tool);
    }
    assert.equal(runs.find((row) => row.tool === "teether")?.status, "skip");
  });
});
