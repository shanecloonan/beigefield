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

  it("keeps Game promoting and recovers set 2 unlocked CALL-then-store detections", () => {
    const recovered = ["game", "superrare", "brahtopg", "map_impl"];
    for (const name of recovered) {
      const hits = bytecodeSurfaceFindings(fixture(name));
      assert.equal(hits.some((row) => row.rule === "bytecode-unlocked-call-store"), true, name);
      const findings = bytecodeCoreFindings(fixture(name));
      assert.equal(corePromotes(findings), true, name);
    }
  });

  it("records the Rari guarded ORIGIN CALL-then-store path without promoting on bytecode alone", () => {
    const hits = bytecodeSurfaceFindings(fixture("rari"));
    assert.equal(hits.some((row) => row.rule === "bytecode-guarded-origin-call-store"), true);
    assert.match(hits.find((row) => row.rule === "bytecode-guarded-origin-call-store")?.evidence || "", /0x2118c75c|0xd29a0025/);
    const findings = bytecodeCoreFindings(fixture("rari"));
    assert.equal(findings.some((row) => row.rule === "bytecode-guarded-origin-call-store"), true);
    assert.equal(corePromotes(findings), false);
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

  it("does not raise unlocked-call-store on set 2 stay-No false positives", () => {
    const quiet = [
      "uwu_impl",
      "veth",
      "truebit_impl",
      "snood_impl",
      "x100",
      "xbridge",
      "greedpit",
    ];
    for (const name of quiet) {
      assert.equal(rulesOf(name).includes("bytecode-unlocked-call-store"), false, name);
    }
  });
});
