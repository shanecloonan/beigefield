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
import {
  abiFunctionSignatures,
  compilerNote,
  deploymentNote,
  interfaceNotes,
  lookupBytecode,
  lookupHacks,
  lookupProtocol,
  lookupTokenList,
  privilegeNotes,
} from "@/lib/bugbounty/intel";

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
  {
    id: "verified-source",
    name: "Verified source",
    detail: "Runs source signals and Solhint on Sourcify source, and again on a proxy implementation when Sourcify resolves one.",
  },
  {
    id: "defillama",
    name: "DefiLlama",
    detail: "Reads the public DefiLlama coin price and symbol for one Ethereum address.",
  },
  {
    id: "goplus",
    name: "GoPlus",
    detail: "Reads GoPlus token-security flags for one address. Flags are notes, not a verdict.",
  },
  {
    id: "abi-surface",
    name: "ABI surface",
    detail: "Reads privileged ABI functions and ERC interfaces from the verified ABI, including a proxy implementation.",
  },
  {
    id: "token-list",
    name: "ethereum-lists/tokens",
    detail: "Looks up a community token file for symbol, decimals, website, and red flags.",
  },
  {
    id: "bytecode",
    name: "Runtime bytecode",
    detail: "Reads eth_getCode from a public Ethereum RPC and recovers PUSH4 selectors, including unverified contracts.",
  },
  {
    id: "deployment",
    name: "Deployment",
    detail: "Reads Sourcify deployer, block, compiler version, and optimizer setting.",
  },
  {
    id: "llama-history",
    name: "DefiLlama history",
    detail: "Matches DefiLlama protocol names and the public hacks list. A hit is history, not a verdict.",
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
function unrestrictedBalanceTransfer(source: string): boolean {
  const text = String(source || "");
  const re = /function\s+[A-Za-z_][A-Za-z0-9_]*\s*\(/g;
  let match: RegExpExecArray | null;
  let sawFunction = false;
  while ((match = re.exec(text))) {
    const rest = text.slice(match.index);
    const brace = rest.indexOf("{");
    const semi = rest.indexOf(";");
    if (brace < 0 || (semi >= 0 && semi < brace)) continue;
    sawFunction = true;
    const header = rest.slice(0, brace);
    let depth = 0;
    let end = brace;
    for (let i = brace; i < rest.length; i += 1) {
      if (rest[i] === "{") depth += 1;
      if (rest[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    const body = rest.slice(brace, end + 1);
    if (!/transfer\s*\(\s*address\s*\(\s*this\s*\)\s*\.balance\s*\)/.test(body)) continue;
    if (/\bonlyOwner\b/.test(header)) continue;
    if (/call\s*\{\s*value\s*:\s*address\s*\(\s*this\s*\)\s*\.balance\s*\}/.test(body)) continue;
    return true;
  }
  if (sawFunction) return false;
  return /transfer\s*\(\s*address\s*\(\s*this\s*\)\s*\.balance\s*\)/.test(text) && /msg\.sender/.test(text);
}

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
  if (unrestrictedBalanceTransfer(source)) {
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
  proxy: string | null;
  implementation: string | null;
  price: string | null;
  goplus: string[];
  privileges: string[];
  interfaces: string[];
  token: string | null;
  deployment: string | null;
  bytecode: string | null;
  protocol: string | null;
  hacks: string[];
  source_findings: PhaseFinding[];
  error?: string;
};

const SOURCE_CAP = 250_000;

export function joinSources(sources: unknown): string {
  if (!sources || typeof sources !== "object") return "";
  const parts: string[] = [];
  let size = 0;
  for (const body of Object.values(sources as Record<string, unknown>)) {
    const content = body && typeof body === "object" ? String((body as { content?: unknown }).content || "") : "";
    if (!content) continue;
    if (size + content.length > SOURCE_CAP) break;
    parts.push(content);
    size += content.length;
  }
  return parts.join("\n");
}

export function analyzeSource(source: string, label: string): PhaseFinding[] {
  if (!source.trim()) return [];
  return [...sourceSignals(source), ...runSolhint(source, label)].map(withSwc);
}

function proxyNote(value: unknown): { proxy: string | null; implementation: string | null } {
  if (!value || typeof value !== "object") return { proxy: null, implementation: null };
  const row = value as { isProxy?: unknown; proxyType?: unknown; implementations?: { address?: unknown; name?: unknown }[] };
  if (row.isProxy !== true) return { proxy: null, implementation: null };
  const first = Array.isArray(row.implementations) ? row.implementations[0] : null;
  const address = normalizeAddress(first?.address);
  const name = String(first?.name || "").trim();
  return {
    proxy: String(row.proxyType || "proxy"),
    implementation: address ? `${name ? `${name} · ` : ""}${address}` : null,
  };
}

async function lookupLlama(address: string): Promise<string | null> {
  try {
    const response = await fetch(
      `https://coins.llama.fi/prices/current/ethereum:${address}`,
      { signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return null;
    const body = (await response.json()) as { coins?: Record<string, { symbol?: unknown; price?: unknown }> };
    const coin = body.coins?.[`ethereum:${address}`];
    if (!coin) return null;
    const symbol = String(coin.symbol || "").trim();
    const price = Number(coin.price);
    if (!symbol && !Number.isFinite(price)) return null;
    return `${symbol || "token"}${Number.isFinite(price) ? ` · $${price.toFixed(4)}` : ""}`;
  } catch {
    return null;
  }
}

async function lookupGoPlus(address: string): Promise<string[]> {
  try {
    const response = await fetch(
      `https://api.gopluslabs.io/api/v1/token_security/1?contract_addresses=${address}`,
      { signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return [];
    const body = (await response.json()) as { result?: Record<string, Record<string, unknown>> };
    const row = body.result?.[address] || body.result?.[checksumAddress(address)] || {};
    const notes: string[] = [];
    if (row.is_proxy === "1") notes.push("proxy");
    if (row.is_mintable === "1") notes.push("mintable");
    if (row.hidden_owner === "1") notes.push("hidden owner");
    if (row.is_blacklisted === "1") notes.push("blacklist");
    if (row.owner_change_balance === "1") notes.push("owner can change balances");
    if (row.is_open_source === "0") notes.push("closed source");
    return notes;
  } catch {
    return [];
  }
}

async function implementationSource(address: string): Promise<{ source: string; abi: unknown }> {
  try {
    const response = await fetch(
      `https://sourcify.dev/server/v2/contract/1/${address}?fields=sources,abi`,
      { signal: AbortSignal.timeout(12_000) },
    );
    if (!response.ok) return { source: "", abi: null };
    const body = (await response.json()) as { sources?: unknown; abi?: unknown };
    return { source: joinSources(body.sources), abi: body.abi ?? null };
  } catch {
    return { source: "", abi: null };
  }
}

function bytecodeNote(value: { bytes: number; selectors: string[] } | null): string | null {
  if (!value) return null;
  if (value.bytes === 0) return "no runtime bytecode";
  return `${value.bytes} bytes · ${value.selectors.length} selectors`;
}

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

async function lookupFourByteSelector(selector: string, fallback: string): Promise<string> {
  try {
    const response = await fetch(
      `https://api.4byte.sourcify.dev/signature-database/v1/lookup?function=${selector}&filter=true`,
      { signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return fallback;
    const body = (await response.json()) as { result?: { function?: Record<string, { name?: string }[]> } };
    return body.result?.function?.[selector]?.[0]?.name || fallback;
  } catch {
    return fallback;
  }
}

async function lookupFourByte(signatures: string[]): Promise<string[]> {
  const named: string[] = [];
  for (const signature of signatures) {
    named.push(await lookupFourByteSelector(selectorOf(signature), signature));
  }
  return named;
}

async function lookupFourByteSelectors(selectors: string[]): Promise<string[]> {
  const named: string[] = [];
  for (const selector of selectors) {
    named.push(await lookupFourByteSelector(selector, selector));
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

function emptyIntel() {
  return {
    proxy: null as string | null,
    implementation: null as string | null,
    price: null as string | null,
    goplus: [] as string[],
    privileges: [] as string[],
    interfaces: [] as string[],
    token: null as string | null,
    deployment: null as string | null,
    bytecode: null as string | null,
    protocol: null as string | null,
    hacks: [] as string[],
    source_findings: [] as PhaseFinding[],
  };
}

async function sideIntel(address: string, names: string[]) {
  const [token, bytecode, protocols] = await Promise.all([
    lookupTokenList(address),
    lookupBytecode(address),
    lookupProtocol(address),
  ]);
  const protocolNames = protocols.map((row) => row.name);
  const hacks = await lookupHacks([...names, ...protocolNames, token || ""].filter(Boolean));
  const selectors = bytecode?.selectors || [];
  const named = selectors.length ? await lookupFourByteSelectors(selectors.slice(0, 6)) : [];
  return {
    token,
    bytecode: bytecodeNote(bytecode),
    protocol: protocols.map((row) => [row.name, row.category].filter(Boolean).join(" · ")).join("; ") || null,
    protocolNames,
    hacks,
    selectors,
    named,
  };
}

export async function lookupSourcify(raw: unknown): Promise<SourcifyLookup> {
  const address = normalizeAddress(raw);
  const blank = {
    ok: false,
    address: "",
    match: null,
    compiler: null,
    source_files: [] as string[],
    signatures: [] as string[],
    project: null,
    darklist: null,
    ...emptyIntel(),
  };
  if (!address) {
    return { ...blank, error: "Pass a contract address." };
  }
  const url = `https://sourcify.dev/server/v2/contract/1/${address}?fields=compilation,sources,abi,proxyResolution,deployment`;
  try {
    const [response, project, darklist, price, goplus] = await Promise.all([
      fetch(url, { signal: AbortSignal.timeout(12_000) }),
      lookupContractList(address),
      lookupDarklist(address),
      lookupLlama(address),
      lookupGoPlus(address),
    ]);
    const intel = await sideIntel(address, [project || "", price || ""].filter(Boolean));
    const shared = {
      project,
      darklist,
      price,
      goplus,
      token: intel.token,
      bytecode: intel.bytecode,
      protocol: intel.protocol,
      hacks: intel.hacks,
    };
    if (response.status === 404) {
      const signatures = intel.named.length ? intel.named : intel.selectors.slice(0, 6);
      return {
        ok: true,
        address,
        match: null,
        compiler: null,
        source_files: [],
        signatures,
        ...emptyIntel(),
        ...shared,
        privileges: privilegeNotes(signatures),
        interfaces: interfaceNotes(signatures, intel.selectors),
      };
    }
    if (!response.ok) {
      return {
        ok: false,
        address,
        match: null,
        compiler: null,
        source_files: [],
        signatures: [],
        ...emptyIntel(),
        ...shared,
        error: "Sourcify lookup failed.",
      };
    }
    const body = (await response.json()) as {
      match?: unknown;
      compilation?: unknown;
      sources?: Record<string, unknown>;
      abi?: unknown;
      proxyResolution?: unknown;
      deployment?: unknown;
    };
    const sources = body.sources && typeof body.sources === "object" ? Object.keys(body.sources) : [];
    const compiler = compilerNote(body.compilation);
    const ownSignatures = abiFunctionSignatures(body.abi);
    const signatures = await lookupFourByte(abiSignatures(body.abi));
    const resolved = proxyNote(body.proxyResolution);
    const ownSource = joinSources(body.sources);
    const implAddress = resolved.implementation ? normalizeAddress(resolved.implementation.split("·").pop()) : "";
    const impl = implAddress ? await implementationSource(implAddress) : { source: "", abi: null };
    const implSignatures = abiFunctionSignatures(impl.abi);
    const sourceFindings = [
      ...analyzeSource(ownSource, "verified"),
      ...analyzeSource(impl.source, "implementation").map((finding) => ({
        ...finding,
        message: `Implementation: ${finding.message}`,
      })),
    ];
    const allSignatures = [...ownSignatures, ...implSignatures];
    const compilationName = body.compilation && typeof body.compilation === "object"
      ? String((body.compilation as { name?: unknown }).name || "")
      : "";
    const namedHacks = await lookupHacks([
      project || "",
      ...intel.protocolNames,
      compilationName,
      resolved.implementation || "",
    ].filter(Boolean));
    return {
      ok: true,
      address,
      match: body.match == null ? null : String(body.match),
      compiler,
      source_files: sources.slice(0, 12),
      signatures,
      project,
      darklist,
      proxy: resolved.proxy,
      implementation: resolved.implementation,
      price,
      goplus,
      privileges: privilegeNotes(allSignatures),
      interfaces: interfaceNotes(allSignatures, intel.selectors),
      token: intel.token,
      deployment: deploymentNote(body.deployment),
      bytecode: intel.bytecode,
      protocol: intel.protocol,
      hacks: namedHacks.length ? namedHacks : intel.hacks,
      source_findings: sourceFindings.slice(0, 12),
    };
  } catch {
    return {
      ...blank,
      address,
      error: "Sourcify lookup failed.",
    };
  }
}
