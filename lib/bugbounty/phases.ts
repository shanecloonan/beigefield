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
import { keccak_256 } from "@noble/hashes/sha3";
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
  {
    id: "swc",
    name: "SWC registry",
    detail: "Maps phase notes onto SmartContractSecurity SWC IDs. The registry is historical and adds no heat.",
  },
  {
    id: "fourbyte",
    name: "Sourcify 4byte",
    detail: "Names up to six ABI selectors from api.4byte.sourcify.dev.",
  },
  {
    id: "contract-list",
    name: "ethereum-lists/contracts",
    detail: "Looks up a known project name for one checksummed address.",
  },
  {
    id: "darklist",
    name: "MEW darklist",
    detail: "Checks the public MyEtherWallet address darklist. A hit is a warning, not a verdict.",
  },
] as const;

const SWC_BY_RULE: Record<string, string> = {
  "unrestricted-balance-transfer": "SWC-105",
  "tx-origin": "SWC-115",
  selfdestruct: "SWC-106",
  "avoid-tx-origin": "SWC-115",
  "avoid-suicide": "SWC-106",
  reentrancy: "SWC-107",
  "no-unchecked-calls": "SWC-104",
  "check-send-result": "SWC-104",
};

export const FIXTURE_SOURCES = {
  leaky: "eth-scanner/tests/fixtures/leaky_vault.sol",
  safe: "eth-scanner/tests/fixtures/leaky_vault.sol",
} as const;

export type PhaseFinding = {
  phase: string;
  rule: string;
  severity: "error" | "warning" | "note";
  message: string;
  swc?: string;
};

export function swcFor(rule: string): string | undefined {
  return SWC_BY_RULE[rule];
}

function withSwc(finding: PhaseFinding): PhaseFinding {
  const swc = swcFor(finding.rule);
  return swc ? { ...finding, swc } : finding;
}

export function checksumAddress(address: string): string {
  const lower = address.replace(/^0x/, "").toLowerCase();
  const hash = Buffer.from(keccak_256(lower)).toString("hex");
  let out = "0x";
  for (let i = 0; i < lower.length; i += 1) {
    out += Number.parseInt(hash[i] || "0", 16) >= 8 ? lower[i].toUpperCase() : lower[i];
  }
  return out;
}

export function selectorOf(signature: string): string {
  return `0x${Buffer.from(keccak_256(signature)).toString("hex").slice(0, 8)}`;
}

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
    findings: [...sourceSignals(source), ...runSolhint(source, fixture)].map(withSwc),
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
  signatures: string[];
  project: string | null;
  darklist: string | null;
  error?: string;
};

function abiSignatures(abi: unknown): string[] {
  if (!Array.isArray(abi)) return [];
  const out: string[] = [];
  for (const item of abi) {
    if (!item || typeof item !== "object") continue;
    const row = item as { type?: unknown; name?: unknown; inputs?: { type?: unknown }[] };
    if (row.type !== "function" || !row.name) continue;
    const inputs = Array.isArray(row.inputs) ? row.inputs.map((input) => String(input?.type || "")).join(",") : "";
    out.push(`${String(row.name)}(${inputs})`);
    if (out.length >= 6) break;
  }
  return out;
}

async function lookupFourByte(signatures: string[]): Promise<string[]> {
  const named: string[] = [];
  for (const signature of signatures) {
    const selector = selectorOf(signature);
    try {
      const response = await fetch(
        `https://api.4byte.sourcify.dev/signature-database/v1/lookup?function=${selector}&filter=true`,
        { signal: AbortSignal.timeout(8_000) },
      );
      if (!response.ok) {
        named.push(signature);
        continue;
      }
      const body = (await response.json()) as { result?: { function?: Record<string, { name?: string }[]> } };
      const hit = body.result?.function?.[selector]?.[0]?.name;
      named.push(hit || signature);
    } catch {
      named.push(signature);
    }
  }
  return named;
}

async function lookupContractList(address: string): Promise<string | null> {
  try {
    const response = await fetch(
      `https://raw.githubusercontent.com/ethereum-lists/contracts/master/contracts/1/${checksumAddress(address)}.json`,
      { signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as { name?: unknown; project?: unknown };
    const name = String(body.name || "").trim();
    const project = String(body.project || "").trim();
    return [name, project].filter(Boolean).join(" · ") || null;
  } catch {
    return null;
  }
}

async function lookupDarklist(address: string): Promise<string | null> {
  try {
    const response = await fetch(
      "https://raw.githubusercontent.com/MyEtherWallet/ethereum-lists/master/src/addresses/addresses-darklist.json",
      { signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return null;
    const rows = (await response.json()) as { address?: unknown; comment?: unknown }[];
    if (!Array.isArray(rows)) return null;
    const hit = rows.find((row) => normalizeAddress(row.address) === address);
    return hit ? String(hit.comment || "Listed on the MEW darklist.") : null;
  } catch {
    return null;
  }
}

export async function lookupSourcify(raw: unknown): Promise<SourcifyLookup> {
  const address = normalizeAddress(raw);
  if (!address) {
    return { ok: false, address: "", match: null, compiler: null, source_files: [], signatures: [], project: null, darklist: null, error: "Pass a contract address." };
  }
  const url = `https://sourcify.dev/server/v2/contract/1/${address}?fields=compilation,sources,abi`;
  try {
    const [response, project, darklist] = await Promise.all([
      fetch(url, { signal: AbortSignal.timeout(12_000) }),
      lookupContractList(address),
      lookupDarklist(address),
    ]);
    if (response.status === 404) {
      return { ok: true, address, match: null, compiler: null, source_files: [], signatures: [], project, darklist };
    }
    if (!response.ok) {
      return { ok: false, address, match: null, compiler: null, source_files: [], signatures: [], project, darklist, error: "Sourcify lookup failed." };
    }
    const body = (await response.json()) as {
      match?: unknown;
      compilation?: { compiler?: unknown; name?: unknown };
      sources?: Record<string, unknown>;
      abi?: unknown;
    };
    const sources = body.sources && typeof body.sources === "object" ? Object.keys(body.sources) : [];
    const compiler = String(body.compilation?.compiler || body.compilation?.name || "").trim();
    const signatures = await lookupFourByte(abiSignatures(body.abi));
    return {
      ok: true,
      address,
      match: body.match == null ? null : String(body.match),
      compiler: compiler || null,
      source_files: sources.slice(0, 12),
      signatures,
      project,
      darklist,
    };
  } catch {
    return { ok: false, address, match: null, compiler: null, source_files: [], signatures: [], project: null, darklist: null, error: "Sourcify lookup failed." };
  }
}
