/**
 * Bug Bounty phases. These add source and verification notes.
 * They do not change heat, the scanner bucket, or the leaderboard rank.
 *
 * Solhint: https://github.com/protofire/solhint
 * Sourcify APIv2: https://docs.sourcify.dev/docs/api/
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { normalizeAddress } from "@/lib/bugbounty/lists";

export const PHASES = [
  {
    id: "source-signals",
    name: "Source signals",
    detail: "Reads local fixture source for an unrestricted balance transfer, tx.origin, and selfdestruct.",
  },
  {
    id: "solhint",
    name: "Solhint",
    detail: "Protofire Solhint security rules. Findings are notes and add no heat.",
  },
  {
    id: "sourcify",
    name: "Sourcify",
    detail: "One Sourcify APIv2 lookup for a verified match and compiler. No bulk crawl.",
  },
] as const;

export const FIXTURE_SOURCES = {
  leaky: "eth-scanner/tests/fixtures/leaky_vault.sol",
  safe: "eth-scanner/tests/fixtures/leaky_vault.sol",
} as const;

export type PhaseFinding = {
  phase: string;
  rule: string;
  severity: "error" | "warning" | "note";
  message: string;
};

export type FixturePhaseReport = {
  fixture: "leaky" | "safe";
  findings: PhaseFinding[];
};

function contractSlice(source: string, name: "LeakyVault" | "SafeVault"): string {
  const start = source.indexOf(`contract ${name}`);
  if (start < 0) return source;
  const next = source.indexOf("\ncontract ", start + 1);
  const pragma = source.match(/pragma solidity [^;]+;/)?.[0] || "pragma solidity ^0.8.20;";
  const body = next < 0 ? source.slice(start) : source.slice(start, next);
  return `${pragma}\n${body}`;
}

export function readFixture(fixture: "leaky" | "safe"): string {
  const source = readFileSync(path.join(process.cwd(), FIXTURE_SOURCES[fixture]), "utf8");
  return contractSlice(source, fixture === "leaky" ? "LeakyVault" : "SafeVault");
}

/** Source notes Solhint does not reliably raise on these fixtures. */
export function sourceSignals(source: string): PhaseFinding[] {
  const findings: PhaseFinding[] = [];
  if (/tx\.origin/.test(source)) {
    findings.push({
      phase: "source-signals",
      rule: "tx-origin",
      severity: "warning",
      message: "Source uses tx.origin.",
    });
  }
  if (/\bselfdestruct\s*\(/.test(source) || /\bsuicide\s*\(/.test(source)) {
    findings.push({
      phase: "source-signals",
      rule: "selfdestruct",
      severity: "warning",
      message: "Source can selfdestruct.",
    });
  }
  if (/transfer\s*\(\s*address\s*\(\s*this\s*\)\s*\.balance\s*\)/.test(source) && /msg\.sender/.test(source)) {
    findings.push({
      phase: "source-signals",
      rule: "unrestricted-balance-transfer",
      severity: "error",
      message: "A caller can transfer the contract balance.",
    });
  }
  return findings;
}

function solhintBin(): string {
  return path.join(process.cwd(), "node_modules", ".bin", "solhint");
}

export function runSolhint(source: string, label: string): PhaseFinding[] {
  const dir = mkdtempSync(path.join(tmpdir(), "bugbounty-solhint-"));
  const file = path.join(dir, `${label}.sol`);
  try {
    writeFileSync(file, source);
    const ran = spawnSync(
      solhintBin(),
      ["-c", path.join(process.cwd(), "lib/bugbounty/solhint.json"), "-f", "json", file],
      { encoding: "utf8", timeout: 20_000, cwd: dir },
    );
    if (ran.status !== 0) {
      return [{
        phase: "solhint",
        rule: "solhint-unavailable",
        severity: "note",
        message: "Solhint did not finish.",
      }];
    }
    const text = (ran.stdout || "").trim();
    if (!text.startsWith("[")) {
      return [{
        phase: "solhint",
        rule: "solhint-unavailable",
        severity: "note",
        message: "Solhint did not return findings.",
      }];
    }
    const rows = JSON.parse(text) as { ruleId?: string; message?: string; severity?: string; conclusion?: string }[];
    const findings = rows
      .filter((row) => row.ruleId && row.message)
      .map((row) => ({
        phase: "solhint",
        rule: String(row.ruleId),
        severity: (String(row.severity || "").toLowerCase() === "error" ? "error" : "warning") as PhaseFinding["severity"],
        message: String(row.message),
      }));
    if (findings.length) return findings;
    return [{
      phase: "solhint",
      rule: "solhint-clean",
      severity: "note",
      message: "Solhint security rules reported nothing.",
    }];
  } catch {
    return [{
      phase: "solhint",
      rule: "solhint-unavailable",
      severity: "note",
      message: "Solhint did not finish.",
    }];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function runFixturePhases(fixture: "leaky" | "safe"): FixturePhaseReport {
  const source = readFixture(fixture);
  return {
    fixture,
    findings: [...sourceSignals(source), ...runSolhint(source, fixture)],
  };
}

export function runFixtureSuite(): FixturePhaseReport[] {
  return [runFixturePhases("leaky"), runFixturePhases("safe")];
}

export type SourcifyLookup = {
  ok: boolean;
  address: string;
  match: string | null;
  compiler: string | null;
  source_files: string[];
  error?: string;
};

export async function lookupSourcify(raw: unknown): Promise<SourcifyLookup> {
  const address = normalizeAddress(raw);
  if (!address) return { ok: false, address: "", match: null, compiler: null, source_files: [], error: "Pass a contract address." };
  const url = `https://sourcify.dev/server/v2/contract/1/${address}?fields=compilation,sources`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
    if (response.status === 404) {
      return { ok: true, address, match: null, compiler: null, source_files: [] };
    }
    if (!response.ok) {
      return { ok: false, address, match: null, compiler: null, source_files: [], error: "Sourcify lookup failed." };
    }
    const body = (await response.json()) as {
      match?: unknown;
      compilation?: { compiler?: unknown; name?: unknown };
      sources?: Record<string, unknown>;
    };
    const sources = body.sources && typeof body.sources === "object" ? Object.keys(body.sources) : [];
    const compiler = String(body.compilation?.compiler || body.compilation?.name || "").trim();
    return {
      ok: true,
      address,
      match: body.match == null ? null : String(body.match),
      compiler: compiler || null,
      source_files: sources.slice(0, 12),
    };
  } catch {
    return { ok: false, address, match: null, compiler: null, source_files: [], error: "Sourcify lookup failed." };
  }
}
