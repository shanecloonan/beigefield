/**
 * Bug Bounty core rescoring.
 * The Python blend scan still runs first. This pass can raise a No to Maybe
 * and raise heat when Ethereum source or bytecode shows a drain surface.
 * A Yes still requires a proven drain. /blend does not use this module.
 *
 * Slither: https://github.com/crytic/slither
 * EVMole: https://github.com/cdump/evmole
 */

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { contractInfo } from "evmole";
import { normalizeAddress } from "@/lib/bugbounty/lists";
import { joinSources, readFixture, sourceSignals } from "@/lib/bugbounty/phases";

export type CoreFinding = {
  engine: "bugbounty-core";
  kind: "core-surface";
  rule: string;
  label: string;
  evidence: string;
};

export type CoreReport = {
  findings: CoreFinding[];
  promote: boolean;
};

const SLITHER_RULES = new Set([
  "arbitrary-send-eth",
  "arbitrary-send-erc20",
  "arbitrary-send-erc20-permit",
  "suicidal",
  "unprotected-upgrade",
]);

function toolPath(): string {
  return [path.join(homedir(), ".local", "bin"), process.env.PATH || ""].filter(Boolean).join(path.delimiter);
}

function finding(rule: string, evidence: string): CoreFinding {
  return {
    engine: "bugbounty-core",
    kind: "core-surface",
    rule,
    label: "Bug Bounty Potential",
    evidence,
  };
}

export function sourceCoreFindings(source: string): CoreFinding[] {
  return sourceSignals(source)
    .filter((row) => row.rule === "unrestricted-balance-transfer" || row.rule === "selfdestruct" || row.rule === "tx-origin")
    .map((row) => finding(row.rule, row.message));
}

export function runSlitherCore(source: string, label: string): CoreFinding[] {
  if (!source.trim()) return [];
  const dir = mkdtempSync(path.join(tmpdir(), "bugbounty-slither-"));
  const file = path.join(dir, `${label}.sol`);
  try {
    writeFileSync(file, source);
    const ran = spawnSync(
      "slither",
      [file, "--json", "-", "--detect", [...SLITHER_RULES].join(",")],
      { encoding: "utf8", timeout: 25_000, cwd: dir, env: { ...process.env, PATH: toolPath() } },
    );
    const text = (ran.stdout || "").trim();
    const start = text.indexOf("{");
    if (start < 0) return [];
    const body = JSON.parse(text.slice(start)) as {
      results?: { detectors?: { check?: string; impact?: string; description?: string }[] };
    };
    const rows = body.results?.detectors || [];
    const out: CoreFinding[] = [];
    for (const row of rows) {
      const rule = String(row.check || "");
      if (!SLITHER_RULES.has(rule)) continue;
      const impact = String(row.impact || "").toLowerCase();
      if (impact !== "high" && impact !== "medium") continue;
      out.push(finding(`slither-${rule}`, String(row.description || rule).split("\n")[0] || rule));
    }
    return out;
  } catch {
    return [];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function opcodeSet(bytecode: string): Set<number> {
  const clean = bytecode.replace(/^0x/i, "").toLowerCase();
  const found = new Set<number>();
  if (!clean || clean.length % 2 !== 0 || /[^0-9a-f]/.test(clean)) return found;
  const bytes = Buffer.from(clean, "hex");
  for (let i = 0; i < bytes.length; ) {
    const op = bytes[i] || 0;
    found.add(op);
    if (op >= 0x60 && op <= 0x7f) i += 1 + (op - 0x5f);
    else i += 1;
  }
  return found;
}

export function bytecodeCoreFindings(bytecode: string, names: string[] = []): CoreFinding[] {
  const code = String(bytecode || "");
  if (!code.startsWith("0x") || code === "0x") return [];
  const out: CoreFinding[] = [];
  try {
    const info = contractInfo(code, { selectors: true, arguments: true, stateMutability: true, proxy: true });
    const mutable = (info.functions || []).filter((fn) => fn.stateMutability !== "pure" && fn.stateMutability !== "view");
    const ops = opcodeSet(code);
    if (ops.has(0xff) && (mutable.length > 0 || names.some((name) => /selfdestruct|destroy|kill|suicide/i.test(name)))) {
      out.push(finding("bytecode-selfdestruct", "Runtime bytecode can execute SELFDESTRUCT."));
    }
    if ((info.proxy || []).length > 0) {
      out.push(finding("bytecode-proxy", "EVMole found a proxy implementation source in runtime bytecode."));
    }
  } catch {
    return out;
  }
  return out;
}

export function analyzeCoreSource(source: string, label: string): CoreFinding[] {
  const rows = [...sourceCoreFindings(source), ...runSlitherCore(source, label)];
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = `${row.rule}:${row.evidence}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function corePromotes(findings: CoreFinding[]): boolean {
  return findings.some((row) =>
    row.rule === "unrestricted-balance-transfer"
    || row.rule === "selfdestruct"
    || row.rule.startsWith("slither-arbitrary-send")
    || row.rule === "slither-suicidal"
    || row.rule === "slither-unprotected-upgrade"
    || row.rule === "bytecode-selfdestruct",
  );
}

function receiptFindings(receipt: Record<string, unknown>): Record<string, unknown>[] {
  return Array.isArray(receipt.findings)
    ? receipt.findings.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object")
    : [];
}

function provenDrain(receipt: Record<string, unknown>): boolean {
  const bucket = String(receipt.bucket || "").toLowerCase();
  if (bucket === "drain-found" || bucket === "drain" || bucket === "yes") return true;
  return receiptFindings(receipt).some((row) => String(row.kind || "") === "drain-proof");
}

export function rescoreReceipt(receipt: Record<string, unknown>, core: CoreFinding[]): Record<string, unknown> {
  const findings = [...receiptFindings(receipt)];
  for (const row of core) {
    if (!findings.some((item) => item.engine === row.engine && item.rule === row.rule)) findings.push(row);
  }
  const next: Record<string, unknown> = { ...receipt, findings, bugbounty_core: core };
  if (provenDrain(receipt) || receipt.known_safe === true) return next;
  if (!corePromotes(core)) return next;
  const bucket = String(receipt.bucket || "").toLowerCase();
  const heat = Number(receipt.heat || 0);
  if (bucket === "no" || bucket === "" || bucket === "other") {
    next.bucket = "maybe";
    next.heat = Math.max(Number.isFinite(heat) ? heat : 0, 2);
  } else if (bucket === "maybe") {
    next.heat = Math.max(Number.isFinite(heat) ? heat : 0, 2);
  }
  const breakdown = receipt.heat_breakdown && typeof receipt.heat_breakdown === "object"
    ? { ...(receipt.heat_breakdown as Record<string, unknown>) }
    : {};
  breakdown.bugbounty_core = core.map((row) => row.rule);
  next.heat_breakdown = breakdown;
  return next;
}

async function sourcifySource(address: string): Promise<{ source: string; implementation: string }> {
  try {
    const response = await fetch(
      `https://sourcify.dev/server/v2/contract/1/${address}?fields=sources,proxyResolution`,
      { signal: AbortSignal.timeout(12_000) },
    );
    if (!response.ok) return { source: "", implementation: "" };
    const body = (await response.json()) as {
      sources?: unknown;
      proxyResolution?: { implementations?: { address?: unknown }[] };
    };
    const implementation = normalizeAddress(body.proxyResolution?.implementations?.[0]?.address);
    return { source: joinSources(body.sources), implementation };
  } catch {
    return { source: "", implementation: "" };
  }
}

async function selectorNames(bytecode: string): Promise<string[]> {
  try {
    const info = contractInfo(bytecode, { selectors: true, stateMutability: true });
    const selectors = (info.functions || [])
      .filter((fn) => fn.stateMutability !== "pure" && fn.stateMutability !== "view")
      .map((fn) => `0x${fn.selector}`)
      .slice(0, 8);
    const names: string[] = [];
    for (const selector of selectors) {
      try {
        const response = await fetch(
          `https://api.4byte.sourcify.dev/signature-database/v1/lookup?function=${selector}&filter=true`,
          { signal: AbortSignal.timeout(8_000) },
        );
        if (!response.ok) continue;
        const body = (await response.json()) as { result?: { function?: Record<string, { name?: string }[]> } };
        const name = body.result?.function?.[selector]?.[0]?.name;
        if (name) names.push(name);
      } catch {
        continue;
      }
    }
    return names;
  } catch {
    return [];
  }
}

async function runtimeBytecode(address: string): Promise<string> {
  const payload = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getCode", params: [address, "latest"] });
  for (const rpc of ["https://ethereum.publicnode.com", "https://cloudflare-eth.com"]) {
    try {
      const response = await fetch(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) continue;
      const body = (await response.json()) as { result?: unknown };
      const code = String(body.result || "");
      if (code.startsWith("0x")) return code;
    } catch {
      continue;
    }
  }
  return "";
}

export async function analyzeCoreTarget(input: { fixture?: string; address?: string }): Promise<CoreReport> {
  const findings: CoreFinding[] = [];
  if (input.fixture === "leaky" || input.fixture === "safe") {
    findings.push(...analyzeCoreSource(readFixture(input.fixture), input.fixture));
  }
  const address = normalizeAddress(input.address);
  if (address) {
    const verified = await sourcifySource(address);
    if (verified.source) findings.push(...analyzeCoreSource(verified.source, "verified"));
    if (verified.implementation) {
      const impl = await sourcifySource(verified.implementation);
      if (impl.source) findings.push(...analyzeCoreSource(impl.source, "implementation"));
      const implCode = await runtimeBytecode(verified.implementation);
      findings.push(...bytecodeCoreFindings(implCode, await selectorNames(implCode)));
    }
    const code = await runtimeBytecode(address);
    findings.push(...bytecodeCoreFindings(code, await selectorNames(code)));
  }
  return { findings, promote: corePromotes(findings) };
}

export async function applyCoreScan(
  receipt: unknown,
  input: { fixture?: string; address?: string },
): Promise<unknown> {
  if (!receipt || typeof receipt !== "object") return receipt;
  const core = await analyzeCoreTarget(input);
  return rescoreReceipt(receipt as Record<string, unknown>, core.findings);
}
