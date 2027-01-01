import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { bytecodeSurfaceFindings } from "./bytecode-surface";
import { bytecodeCoreFindings, corePromotes } from "./core";

function fixture(name: string): string {
  return readFileSync(new URL(`./fixtures/bytecode/${name}.hex`, import.meta.url), "utf8").trim();
}

function rulesOf(name: string): string[] {
  return bytecodeSurfaceFindings(fixture(name)).map((row) => row.rule);
}

describe("bug bounty bytecode surface", () => {
  it("promotes LendfMe from an unlocked CALL-then-store custody path", () => {
    const hits = bytecodeSurfaceFindings(fixture("lendfme"));
    assert.equal(hits.some((row) => row.rule === "bytecode-unlocked-call-store"), true);
    assert.match(hits.find((row) => row.rule === "bytecode-unlocked-call-store")?.evidence || "", /0xf2b9fdb8/);
    const findings = bytecodeCoreFindings(fixture("lendfme"));
    assert.equal(findings.some((row) => row.rule === "bytecode-unlocked-call-store"), true);
    assert.equal(corePromotes(findings), true);
  });

  it("promotes the Rari Capital ETH pool from a guarded ORIGIN CALL-then-store path", () => {
    const hits = bytecodeSurfaceFindings(fixture("rari"));
    assert.equal(hits.some((row) => row.rule === "bytecode-guarded-origin-call-store"), true);
    assert.match(hits.find((row) => row.rule === "bytecode-guarded-origin-call-store")?.evidence || "", /0x2118c75c|0xd29a0025/);
    const findings = bytecodeCoreFindings(fixture("rari"));
    assert.equal(findings.some((row) => row.rule === "bytecode-guarded-origin-call-store"), true);
    assert.equal(corePromotes(findings), true);
  });

  it("does not raise the known-safe controls", () => {
    const controls = [
      "usdc",
      "usdc_impl",
      "safe",
      "oneinch",
      "ceth",
      "cdai",
      "cdai_impl",
      "weth",
      "dai",
      "link",
      "univ2",
      "univ3",
    ];
    for (const name of controls) {
      assert.deepEqual(rulesOf(name), [], name);
    }
  });

  it("keeps a known-safe receipt at No even if a promoting bytecode rule is present", () => {
    const held = bytecodeCoreFindings(fixture("ceth"));
    assert.equal(held.some((row) => row.rule === "bytecode-unlocked-call-store"), false);
    assert.equal(held.some((row) => row.rule === "bytecode-guarded-origin-call-store"), false);
  });
});
