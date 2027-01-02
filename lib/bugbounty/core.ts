/**
 * Bug Bounty core rescoring.
 * The Python blend scan still runs first. This pass can raise a No to Maybe
 * and raise heat when Ethereum source or bytecode shows a drain surface.
 * A Yes still requires a proven drain. /blend does not use this module.
 *
 * Slither: https://github.com/crytic/slither
 * EVMole: https://github.com/cdump/evmole
 * Bytecode surface analysis walks EVMole CFGs and does not recompile Heimdall output.
 * The unlocked CALL-then-store rule requires an ERC-20 CALL before the custody
 * write, a mapping hash or a nearby token selector, a bounded store count, and
 * no shared mutex.
 * Bytecode IR, source semantics, and read-only eth_call checks sit on the same
 * path. Proxy, clone, old delegatecall forwarder, and diamond logic is resolved
 * before those checks run. ERC-777 tokens promote when granularity and transfer
 * hooks are both present in runtime bytecode.
 * A Yes still requires a proven drain.
 */

import { AsyncLocalStorage } from "node:async_hooks";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { contractInfo } from "evmole";
import { bytecodeIrFindings, cloneInitializerFindings, erc777HookFinding } from "@/lib/bugbounty/bytecode-ir";
import { bytecodeSurfaceFindings } from "@/lib/bugbounty/bytecode-surface";
import { executionFindings } from "@/lib/bugbounty/execute";
import { sourceSemanticFindings } from "@/lib/bugbounty/semantics";
import { extraEnginePromotes, runExtraEngines } from "@/lib/bugbounty/extra-engines";
import { etherscanApiKeys } from "@/lib/bugbounty/etherscan-keys";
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
  source: string;
  bytecode: string;
};

const SLITHER_RULES = new Set([
  "arbitrary-send-eth",
  "arbitrary-send-erc20",
  "arbitrary-send-erc20-permit",
  "suicidal",
  "unprotected-upgrade",
  "controlled-delegatecall",
  "delegatecall-loop",
  "reentrancy-eth",
  "reentrancy-no-eth",
  "reentrancy-balance",
  "tx-origin",
]);

function runtimeBin(): string {
  return path.join(process.cwd(), "eth-scanner", ".analysis", "bin");
}

function runtimePythonBin(): string {
  return path.join(process.cwd(), "eth-scanner", ".runtime", "python", "bin");
}

function toolPath(): string {
  return [runtimeBin(), path.join(homedir(), ".local", "bin"), process.env.PATH || ""]
    .filter(Boolean)
    .join(path.delimiter);
}

function resolveTool(name: string): string {
  for (const dir of [runtimeBin(), runtimePythonBin(), path.join(homedir(), ".local", "bin")]) {
    const candidate = path.join(dir, name);
    if (existsSync(candidate)) return candidate;
  }
  return name;
}

function analysisRoot(): string {
  return path.join(process.cwd(), "eth-scanner", ".analysis");
}

function toolHome(): string {
  return path.join(tmpdir(), "bugbounty-home");
}

function ensureToolHome(): string {
  const home = toolHome();
  for (const dir of [
    home,
    path.join(home, ".config"),
    path.join(home, ".cache"),
    path.join(home, ".local", "share"),
    path.join(home, ".solc-select"),
    path.join(home, ".bifrost"),
  ]) {
    mkdirSync(dir, { recursive: true });
  }
  return home;
}

function toolEnv(): NodeJS.ProcessEnv {
  const bundled = existsSync(path.join(runtimeBin(), "slither"));
  const lib = path.join(analysisRoot(), "lib");
  const home = ensureToolHome();
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HOME: home,
    XDG_CONFIG_HOME: path.join(home, ".config"),
    XDG_CACHE_HOME: path.join(home, ".cache"),
    XDG_DATA_HOME: path.join(home, ".local", "share"),
    PATH: toolPath(),
    ...(bundled ? { PYTHONNOUSERSITE: "1" } : {}),
    ...(existsSync(lib) ? { LD_LIBRARY_PATH: [lib, process.env.LD_LIBRARY_PATH || ""].filter(Boolean).join(":") } : {}),
  };
  delete env.VIRTUAL_ENV;
  return env;
}

export function compilerVersionFor(source: string): string {
  const pragmas = [...source.matchAll(/pragma\s+solidity\s+([^;]+);/g)].map((match) => match[1].trim());
  const exact = pragmas
    .map((pragma) => (/[\^~><=]/.test(pragma) ? "" : (pragma.match(/\b(\d+\.\d+\.\d+)\b/)?.[1] || "")))
    .filter(Boolean);
  if (exact.length > 0) {
    const counts = new Map<string, number>();
    for (const version of exact) counts.set(version, (counts.get(version) || 0) + 1);
    return [...counts.entries()].sort((left, right) => right[1] - left[1])[0][0];
  }
  const pragma = pragmas[0] || "";
  const lower = pragma.match(/(?:\^|>=)?\s*(\d+)\.(\d+)/);
  const major = lower ? Number(lower[1]) : 0;
  const minor = lower ? Number(lower[2]) : 8;
  if (major === 0 && minor <= 4) return "0.4.26";
  if (major === 0 && minor === 5) return "0.5.17";
  if (major === 0 && minor === 6) return "0.6.12";
  if (major === 0 && minor === 7) return "0.7.6";
  return "0.8.20";
}

type ToolName = "slither" | "heimdall" | "solc";
type ToolRunStatus = "ok" | "error" | "skip";
export type ToolRun = { tool: ToolName | string; status: ToolRunStatus; message: string };

const cachedToolOk: Partial<Record<ToolName, boolean>> = {};
const toolRunStore = new AsyncLocalStorage<ToolRun[]>();
const fallbackToolRuns: ToolRun[] = [];

function currentToolRuns(): ToolRun[] {
  return toolRunStore.getStore() ?? fallbackToolRuns;
}

function unpackBundledCompilers(): void {
  const packedDir = path.join(analysisRoot(), "solc");
  if (!existsSync(packedDir)) return;
  const cacheDir = path.join(tmpdir(), "bugbounty-solc");
  mkdirSync(cacheDir, { recursive: true });
  for (const name of readdirSync(packedDir)) {
    if (!name.startsWith("solc-") || !name.endsWith(".gz")) continue;
    const version = name.slice("solc-".length, -3);
    const cache = path.join(cacheDir, `solc-${version}`);
    try {
      if (existsSync(cache) && statSync(cache).size > 0) {
        chmodSync(cache, 0o755);
        continue;
      }
    } catch {
      // Replace a missing or unreadable cache entry.
    }
    const tmp = `${cache}.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}.tmp`;
    try {
      writeFileSync(tmp, gunzipSync(readFileSync(path.join(packedDir, name))));
      chmodSync(tmp, 0o755);
      renameSync(tmp, cache);
    } catch (err) {
      rmSync(tmp, { force: true });
      recordTool("solc", "error", `failed to unpack solc ${version}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

function sleepMs(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function clip(text: string, n = 180): string {
  return text.replace(/\s+/g, " ").trim().slice(0, n);
}

export function recordTool(tool: string, status: ToolRunStatus, message: string) {
  currentToolRuns().push({ tool, status, message: clip(message) });
}

function checkTool(name: ToolName): boolean {
  if (name === "solc") unpackBundledCompilers();
  if (cachedToolOk[name]) return true;
  const resolved = resolveTool(name);
  let last = "";
  for (let attempt = 1; attempt <= 3; attempt++) {
    const ran = spawnSync(resolved, ["--version"], { encoding: "utf8", timeout: 8_000, env: toolEnv() });
    if (ran.status === 0) {
      cachedToolOk[name] = true;
      recordTool(name, "ok", `${name} --version succeeded on attempt ${attempt}`);
      return true;
    }
    last = clip(ran.stderr || ran.stdout || ran.error?.message || `exit ${ran.status}`);
    if (attempt < 3) sleepMs(150 * attempt);
  }
  recordTool(name, "error", `${name} --version failed after 3 attempts: ${last}`);
  return false;
}

export function analysisToolStatus(): { slither: boolean; heimdall: boolean; solc: boolean } {
  return { slither: checkTool("slither"), heimdall: checkTool("heimdall"), solc: checkTool("solc") };
}

function receiptKnownSafe(receipt: Record<string, unknown>): boolean {
  if (receipt.known_safe === true) return true;
  const breakdown = receipt.heat_breakdown;
  return Boolean(breakdown && typeof breakdown === "object" && (breakdown as Record<string, unknown>).known_safe === true);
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


function compileErrorText(target: string, cwd: string, version: string): string {
  const ran = spawnSync(
    resolveTool("solc"),
    [target, "--bin"],
    { encoding: "utf8", timeout: 30_000, cwd, env: { ...toolEnv(), SOLC_VERSION: version }, maxBuffer: 20_000_000 },
  );
  const text = `${ran.stderr || ""}\n${ran.stdout || ""}`.replace(/\u0000/g, "");
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const useful = lines.filter((line) => /error|exception|failed/i.test(line));
  const picked = (useful.length ? useful : lines).slice(0, 3);
  if (picked.length === 0) {
    return ran.error?.message || `solc exit ${ran.status ?? "none"}`;
  }
  return picked.join(" | ");
}

function slitherFindings(target: string, cwd: string, source: string): CoreFinding[] {
  const version = compilerVersionFor(source);
  unpackBundledCompilers();
  const env = {
    ...toolEnv(),
    SOLC_VERSION: version,
  };
  const ran = spawnSync(
    resolveTool("slither"),
    [target, "--json", "-", "--detect", [...SLITHER_RULES].join(",")],
    { encoding: "utf8", timeout: 60_000, cwd, env, maxBuffer: 20_000_000 },
  );
  if (ran.error || ran.status === null) {
    recordTool("slither", "error", `slither failed to start: ${ran.error?.message || "no status"}`);
    return [];
  }
  const text = (ran.stdout || "").trim();
  const start = text.indexOf("{");
  if (start < 0) {
    const output = `${ran.stderr || ""}\n${ran.stdout || ""}`.replace(/\u0000/g, "").trim();
    const detail = output || compileErrorText(target, cwd, version);
    recordTool("slither", "error", `slither produced no JSON for solc ${version}: exit ${ran.status}; ${detail}`);
    return [];
  }
  try {
    const body = JSON.parse(text.slice(start)) as {
      success?: boolean;
      error?: string | null;
      results?: { detectors?: { check?: string; impact?: string; description?: string }[] };
    };
    if (body.success === false) {
      const reported = String(body.error || "").replace(/\u0000/g, "").trim();
      const detail = reported || compileErrorText(target, cwd, version);
      recordTool("slither", "error", `slither failed for solc ${version}: exit ${ran.status}; ${detail}`);
      return [];
    }
    recordTool("slither", "ok", `slither finished for solc ${version}`);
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
  } catch (err) {
    recordTool("slither", "error", `slither JSON parse failed: ${err instanceof Error ? err.message : String(err)}`);
    return [];
  }
}

export function runSlitherCore(source: string, label: string): CoreFinding[] {
  if (!source.trim()) return [];
  const dir = mkdtempSync(path.join(tmpdir(), "bugbounty-slither-"));
  const file = path.join(dir, `${label}.sol`);
  try {
    writeFileSync(file, source);
    return slitherFindings(file, dir, source);
  } catch (err) {
    recordTool("slither", "error", `slither failed: ${err instanceof Error ? err.message : String(err)}`);
    return [];
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function runSlitherTree(files: Record<string, string>, label: string): CoreFinding[] {
  const entries = Object.entries(files).filter(([, content]) => content.trim());
  if (entries.length === 0) return [];
  if (entries.length === 1) return runSlitherCore(entries[0][1], label);
  const dir = mkdtempSync(path.join(tmpdir(), "bugbounty-slither-"));
  try {
    let entry = "";
    let entrySize = -1;
    for (const [name, content] of entries) {
      const safe = name.replace(/^\/+/, "").replace(/\.\./g, "");
      const file = path.join(dir, safe);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, content);
      if (/\b(contract|library|interface)\b/.test(content) && content.length > entrySize) {
        entry = safe;
        entrySize = content.length;
      }
    }
    return slitherFindings(entry || ".", dir, entries.map(([, content]) => content).join("\n"));
  } catch (err) {
    recordTool("slither", "error", `slither failed: ${err instanceof Error ? err.message : String(err)}`);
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
  for (const hit of bytecodeSurfaceFindings(code)) {
    out.push(finding(hit.rule, hit.evidence));
  }
  for (const hit of bytecodeIrFindings(code)) {
    out.push(finding(hit.rule, hit.evidence));
  }
  return out;
}

const FLASH_CALLBACKS = [
  "uniswapV2Call",
  "uniswapV3SwapCallback",
  "uniswapV3FlashCallback",
  "onFlashLoan",
  "receiveFlashLoan",
  "executeOperation",
  "pancakeCall",
];

function implementedFunctionBody(source: string, name: string): string | null {
  const match = new RegExp(`function\\s+${name}\\s*\\(`).exec(source);
  if (!match || match.index == null) return null;
  const rest = source.slice(match.index);
  const brace = rest.indexOf("{");
  const semi = rest.indexOf(";");
  if (brace < 0 || (semi >= 0 && semi < brace)) return null;
  const next = rest.slice(1).search(/\n\s*function\s+/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

export function uncheckedFlashCallback(source: string): CoreFinding | null {
  for (const name of FLASH_CALLBACKS) {
    const body = implementedFunctionBody(source, name);
    if (!body) continue;
    if (!/msg\.sender/.test(body) && /(transfer|call\{|\.call\(|delegatecall|selfdestruct)/.test(body)) {
      return finding("unchecked-flash-callback", `${name} does not check msg.sender.`);
    }
  }
  if (/function\s+Unresolved_10d1e85c\s*\(/.test(source) && !/msg\.sender/.test(source) && /(transfer|call\{|\.call\(|delegatecall)/.test(source)) {
    return finding("unchecked-flash-callback", "A flash callback does not check msg.sender.");
  }
  return null;
}

export function uncheckedTokenCallback(source: string): CoreFinding | null {
  const body = implementedFunctionBody(source, "tokensReceived");
  if (!body) return null;
  if (/msg\.sender/.test(body)) return null;
  if (!/(transfer|call\{|\.call\(|delegatecall|selfdestruct)/.test(body)) return null;
  return finding("unchecked-token-callback", "tokensReceived does not check msg.sender.");
}

export function uncheckedEcrecover(source: string): CoreFinding | null {
  if (!/\becrecover\s*\(/.test(source)) return null;
  if (/ECDSA\.(recover|tryRecover)\s*\(/.test(source)) return null;
  if (/!=\s*address\s*\(\s*0\s*\)/.test(source) || /address\s*\(\s*0\s*\)\s*!=/.test(source)) return null;
  return finding("unchecked-ecrecover", "ecrecover is used without rejecting the zero address.");
}

export function analyzeCoreSource(source: string, label: string, slither = true): CoreFinding[] {
  const callback = uncheckedFlashCallback(source);
  const tokenCallback = uncheckedTokenCallback(source);
  const recover = uncheckedEcrecover(source);
  const rows = [
    ...sourceCoreFindings(source),
    ...sourceSemanticFindings(source).map((hit) => finding(hit.rule, hit.evidence)),
    ...(slither ? runSlitherCore(source, label) : []),
    ...(callback ? [callback] : []),
    ...(tokenCallback ? [tokenCallback] : []),
    ...(recover ? [recover] : []),
  ];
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
    || row.rule.startsWith("slither-arbitrary-send")
    || row.rule === "slither-suicidal"
    || row.rule === "slither-unprotected-upgrade"
    || row.rule === "slither-controlled-delegatecall"
    || row.rule === "slither-delegatecall-loop"
    || row.rule === "slither-reentrancy-eth"
    || row.rule === "slither-reentrancy-no-eth"
    || row.rule === "slither-reentrancy-balance"
    || row.rule === "slither-tx-origin"
    || row.rule === "unprotected-upgrade-call"
    || row.rule === "open-initialize"
    || row.rule === "open-destroy"
    || row.rule === "open-flash-callback"
    || row.rule === "open-token-callback"
    || row.rule === "unchecked-flash-callback"
    || row.rule === "unchecked-token-callback"
    || row.rule === "open-ownership"
    || row.rule === "open-mint"
    || row.rule === "open-rescue"
    || row.rule === "open-role"
    || row.rule === "open-upgrade-path"
    || row.rule === "unchecked-ecrecover"
    || row.rule === "proxy-implementation-missing"
    || row.rule === "uninitialized-owner"
    || row.rule === "uninitialized-implementation"
    || row.rule === "erc4626-donated-empty"
    || row.rule === "erc4626-zero-share-deposit"
    || row.rule === "bytecode-unlocked-call-store"
    || row.rule === "bytecode-guarded-origin-call-store"
    || row.rule === "source-unprotected-initializer"
    || row.rule === "source-unprotected-migrate"
    || row.rule === "source-owner-callback-auth"
    || row.rule === "source-untrusted-vault-swap"
    || row.rule === "source-untrusted-external-call"
    || row.rule === "source-unprotected-reinitialize"
    || row.rule === "source-untrusted-solver-callback"
    || row.rule === "source-unauthenticated-drain"
    || row.rule === "source-withdraw-before-burn"
    || row.rule === "source-unlisted-market-harvest"
    || row.rule === "source-balance-payout"
    || row.rule === "source-vault-share-oracle"
    || row.rule === "ir-unprotected-initializer"
    || row.rule === "ir-unprotected-migrate"
    || row.rule === "ir-untrusted-vault-swap"
    || row.rule === "ir-unprotected-arbitrary-call"
    || row.rule === "ir-public-internal-transfer"
    || row.rule === "ir-unprotected-privileged-setter"
    || row.rule === "ir-unauthenticated-drain-selector"
    || row.rule === "ir-public-price-update"
    || row.rule === "erc777-transfer-hooks"
    || row.rule === "source-untrusted-router-call"
    || row.rule === "source-duplicate-staking-collect"
    || row.rule === "source-reward-mint-before-update"
    || row.rule === "source-dead-transfer-pair-burn"
    || row.rule === "oracle-vault-share-feed"
    || row.rule === "exec-open-initialize"
    || row.rule === "exec-open-migrate"
    || extraEnginePromotes(row.rule),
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

const BUGBOUNTY_KNOWN_SAFE = new Set([
  "0x4ddc2d193948926d02f9b1fe9e1daa0718270ed5", // Compound cETH
  "0x5d3a536e4d6dbd6114cc1ead35777bab948e3643", // Compound cDAI
  "0xd9db270c1b5e3bd161e8c8503c55ceabee709552", // Safe 1.3.0 singleton
  "0x1111111254eeb25477b68fb85ed929f73a960582", // 1inch Aggregation Router V5
]);

export function rescoreReceipt(
  receipt: Record<string, unknown>,
  core: CoreFinding[],
  balanceWei = 0n,
  address = "",
): Record<string, unknown> {
  const findings = [...receiptFindings(receipt)];
  for (const row of core) {
    if (!findings.some((item) => item.engine === row.engine && item.rule === row.rule)) findings.push(row);
  }
  const tools = analysisToolStatus();
  const next: Record<string, unknown> = {
    ...receipt,
    findings,
    bugbounty_core: core,
    bugbounty_tools: tools,
    bugbounty_tool_runs: [...currentToolRuns()],
  };
  const lastToolError = [...currentToolRuns()].reverse().find((row) => row.status === "error")?.message || "";
  if (lastToolError) {
    const failed = finding("tool-error", lastToolError);
    if (!findings.some((item) => item.engine === failed.engine && item.rule === failed.rule)) findings.push(failed);
    next.findings = findings;
    next.bugbounty_core = [...(next.bugbounty_core as CoreFinding[]), failed];
  }
  if (!tools.slither || !tools.heimdall || !tools.solc) {
    const missing = finding(
      "tools-missing",
      `Slither, solc, or Heimdall did not run. slither=${tools.slither} solc=${tools.solc} heimdall=${tools.heimdall}.`,
    );
    if (!findings.some((item) => item.engine === missing.engine && item.rule === missing.rule)) findings.push(missing);
    next.findings = findings;
    const current = Array.isArray(next.bugbounty_core) ? next.bugbounty_core as CoreFinding[] : core;
    next.bugbounty_core = current.some((row) => row.rule === missing.rule) ? current : [...current, missing];
  }
  if (balanceWei > 0n) next.bugbounty_balance_wei = balanceWei.toString();
  const curated = BUGBOUNTY_KNOWN_SAFE.has(address.toLowerCase());
  if (curated) {
    next.known_safe = true;
    const breakdown = next.heat_breakdown && typeof next.heat_breakdown === "object"
      ? { ...(next.heat_breakdown as Record<string, unknown>) }
      : {};
    breakdown.known_safe = true;
    const reasons = Array.isArray(breakdown.known_safe_reasons) ? [...breakdown.known_safe_reasons as unknown[]] : [];
    const reason = `curated-address:${address.toLowerCase()}`;
    if (!reasons.includes(reason)) reasons.push(reason);
    breakdown.known_safe_reasons = reasons;
    next.heat_breakdown = breakdown;
  }
  if (provenDrain(receipt) || receiptKnownSafe(receipt) || curated) return next;
  if (!corePromotes(core)) return next;
  const bucket = String(receipt.bucket || "").toLowerCase();
  const heat = Number(receipt.heat || 0);
  const floor = balanceWei > 0n ? 3 : 2;
  if (bucket === "no" || bucket === "" || bucket === "other") {
    next.bucket = "maybe";
    next.heat = Math.max(Number.isFinite(heat) ? heat : 0, floor);
  } else if (bucket === "maybe") {
    next.heat = Math.max(Number.isFinite(heat) ? heat : 0, floor);
  }
  const breakdown = receipt.heat_breakdown && typeof receipt.heat_breakdown === "object"
    ? { ...(receipt.heat_breakdown as Record<string, unknown>) }
    : {};
  breakdown.bugbounty_core = core.map((row) => row.rule);
  next.heat_breakdown = breakdown;
  return next;
}

function sourceFiles(sources: unknown): Record<string, string> {
  if (!sources || typeof sources !== "object") return {};
  const files: Record<string, string> = {};
  for (const [name, body] of Object.entries(sources as Record<string, unknown>)) {
    const content = body && typeof body === "object" ? String((body as { content?: unknown }).content || "") : "";
    if (content) files[name] = content;
  }
  return files;
}

async function sourcifySource(address: string): Promise<{ source: string; implementation: string; files: Record<string, string> }> {
  try {
    const response = await fetch(
      `https://sourcify.dev/server/v2/contract/1/${address}?fields=sources,proxyResolution`,
      { signal: AbortSignal.timeout(12_000) },
    );
    if (!response.ok) return { source: "", implementation: "", files: {} };
    const body = (await response.json()) as {
      sources?: unknown;
      proxyResolution?: { implementations?: { address?: unknown }[] };
    };
    const implementation = normalizeAddress(body.proxyResolution?.implementations?.[0]?.address);
    return { source: joinSources(body.sources), implementation, files: sourceFiles(body.sources) };
  } catch {
    return { source: "", implementation: "", files: {} };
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

async function rpcCall(method: string, params: unknown[]): Promise<string> {
  const payload = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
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
      const result = String(body.result || "");
      if (result.startsWith("0x")) return result;
    } catch {
      continue;
    }
  }
  return "";
}

async function runtimeBytecode(address: string): Promise<string> {
  return rpcCall("eth_getCode", [address, "latest"]);
}

function addressFromWord(word: string): string {
  const hex = word.replace(/^0x/i, "").padStart(64, "0");
  return normalizeAddress(`0x${hex.slice(-40)}`);
}

const IMPLEMENTATION_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const BEACON_SLOT = "0xa3f0ad74e5423aebfd80d3ef4346578335a9a72aeaee59ff6cb3582b35133d50";
const ZEPPELIN_SLOT = "0x7050c9e0f4ca769c69bd3a8ef740bc37934f8e2c036e5a723fd8ee048ed3f8c3";
const UUPS_SLOT = "0xc5f16f0fcc639fa48a6947836d9850f504798523bf8c9a3a87d5876cf622bcf7";

function wordAddress(word: string): string {
  const hex = word.replace(/^0x/i, "");
  if (hex.length < 40) return "";
  const address = addressFromWord(word);
  return address === "0x0000000000000000000000000000000000000000" ? "" : address;
}

function abiAddress(word: string): string {
  const hex = word.replace(/^0x/i, "");
  if (hex.length !== 64 || !/^0{24}[0-9a-fA-F]{40}$/.test(hex)) return "";
  return wordAddress(word);
}

export function cloneImplementation(bytecode: string): string {
  const hex = String(bytecode || "").replace(/^0x/i, "").toLowerCase();
  const marker = "363d3d373d3d3d363d73";
  const at = hex.indexOf(marker);
  if (at >= 0 && at + marker.length + 40 <= hex.length) {
    const address = normalizeAddress(`0x${hex.slice(at + marker.length, at + marker.length + 40)}`);
    const tail = hex.slice(at + marker.length + 40);
    if (tail.startsWith("5af43d82803e903d91602b57fd5bf3")) return address;
  }
  const forwarder = hex.match(/^36600060003761[0-9a-f]{4}600036600073([0-9a-f]{40})5af4/);
  return forwarder ? normalizeAddress(`0x${forwarder[1]}`) : "";
}

export async function readProxyImplementation(address: string): Promise<string> {
  const direct = wordAddress(await rpcCall("eth_getStorageAt", [address, IMPLEMENTATION_SLOT, "latest"]));
  if (direct) return direct;
  const zeppelin = wordAddress(await rpcCall("eth_getStorageAt", [address, ZEPPELIN_SLOT, "latest"]));
  if (zeppelin) return zeppelin;
  const uups = wordAddress(await rpcCall("eth_getStorageAt", [address, UUPS_SLOT, "latest"]));
  if (uups) return uups;
  const eip897 = abiAddress(await rpcCall("eth_call", [{ to: address, data: "0x5c60da1b" }, "latest"]));
  if (eip897 && eip897 !== address) return eip897;
  const named = abiAddress(await rpcCall("eth_call", [{ to: address, data: "0xaaf10f42" }, "latest"]));
  if (named && named !== address) return named;
  const beacon = wordAddress(await rpcCall("eth_getStorageAt", [address, BEACON_SLOT, "latest"]));
  if (!beacon) return "";
  const called = await rpcCall("eth_call", [{ to: beacon, data: "0x5c60da1b" }, "latest"]);
  return wordAddress(called);
}

const ASSET_SOURCE_UPDATED = "0x22c5b7b2d8561d39f7f210b6b326a1aa69f15311163082308ac4877db6339dc1";

export function vaultShareFeed(bytecode: string): boolean {
  return String(bytecode || "").toLowerCase().includes("07a2d13a");
}

async function oracleSources(address: string): Promise<string[]> {
  const key = etherscanApiKeys().split(",")[0]?.trim() || "";
  if (!key) return [];
  const found: string[] = [];
  for (let page = 1; page <= 3; page += 1) {
    const url = `https://api.etherscan.io/v2/api?chainid=1&module=logs&action=getLogs&address=${address}&topic0=${ASSET_SOURCE_UPDATED}&fromBlock=0&toBlock=latest&page=${page}&offset=100&apikey=${key}`;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
      if (!response.ok) break;
      const body = (await response.json()) as { result?: { topics?: string[] }[] };
      const rows = Array.isArray(body.result) ? body.result : [];
      for (const row of rows) {
        const source = normalizeAddress(`0x${String(row.topics?.[2] || "").slice(-40)}`);
        if (source && !found.includes(source)) found.push(source);
      }
      if (rows.length < 100) break;
    } catch {
      break;
    }
  }
  return found.slice(0, 40);
}

async function oracleVaultShareFinding(address: string, bytecode: string): Promise<CoreFinding | null> {
  if (!String(bytecode || "").toLowerCase().includes("92bf2be0")) return null;
  for (const source of await oracleSources(address)) {
    const code = await runtimeBytecode(source);
    if (!vaultShareFeed(code)) continue;
    return finding("oracle-vault-share-feed", `Oracle source ${source} prices an asset with ERC-4626 convertToAssets.`);
  }
  return null;
}

async function liveBalanceWei(address: string): Promise<bigint> {
  const raw = await rpcCall("eth_getBalance", [address, "latest"]);
  try {
    return raw ? BigInt(raw) : 0n;
  } catch {
    return 0n;
  }
}

const INITIALIZABLE_V5_SLOT = "0xf0c57e16840df040f15088dc2f81fe391c3923bec73e23a9662efc9c229c6a00";

function selectorSet(bytecode: string): Set<string> {
  try {
    const info = contractInfo(bytecode, { selectors: true });
    return new Set((info.functions || []).map((fn) => fn.selector.toLowerCase()));
  } catch {
    return new Set();
  }
}

async function ownerIsZero(address: string): Promise<boolean> {
  const owner = await rpcCall("eth_call", [{ to: address, data: "0x8da5cb5b" }, "latest"]);
  const hex = owner.replace(/^0x/i, "");
  return hex.length >= 64 && /^0+$/.test(hex);
}

async function initializerOpen(address: string): Promise<boolean> {
  const v5 = (await rpcCall("eth_getStorageAt", [address, INITIALIZABLE_V5_SLOT, "latest"])).replace(/^0x/i, "");
  if (v5.length >= 64 && !/^0+$/.test(v5)) return false;
  const slot0 = (await rpcCall("eth_getStorageAt", [address, "0x0", "latest"])).replace(/^0x/i, "");
  return slot0.length >= 2 && slot0.slice(-2) === "00";
}

function wordUint(word: string): bigint | null {
  const hex = word.replace(/^0x/i, "");
  if (!hex || hex.length > 64 || /[^0-9a-fA-F]/.test(hex)) return null;
  try {
    return BigInt(`0x${hex}`);
  } catch {
    return null;
  }
}

const ERC4626_SELECTORS = ["38d52e0f", "01e1d114", "c6e6f592", "6e553f65", "ba087652"];

export function erc4626InflationFinding(input: {
  supply: bigint;
  assets: bigint;
  unit: bigint;
  sharesForUnit: bigint;
}): CoreFinding | null {
  if (input.unit <= 0n) return null;
  if (input.supply === 0n && input.assets > 0n) {
    return finding("erc4626-donated-empty", "The vault has assets and no shares, so the next deposit can be inflated.");
  }
  if (input.supply > 0n && input.assets >= input.unit && input.sharesForUnit === 0n) {
    return finding("erc4626-zero-share-deposit", "A one-token deposit currently mints zero shares.");
  }
  return null;
}

async function erc4626Inflation(address: string, bytecode: string, extraBytecode = ""): Promise<CoreFinding | null> {
  const selectors = selectorSet(bytecode);
  for (const selector of selectorSet(extraBytecode)) selectors.add(selector);
  if (!ERC4626_SELECTORS.every((selector) => selectors.has(selector))) return null;
  const supply = wordUint(await rpcCall("eth_call", [{ to: address, data: "0x18160ddd" }, "latest"]));
  const assets = wordUint(await rpcCall("eth_call", [{ to: address, data: "0x01e1d114" }, "latest"]));
  if (supply === null || assets === null) return null;
  const assetWord = await rpcCall("eth_call", [{ to: address, data: "0x38d52e0f" }, "latest"]);
  const asset = abiAddress(assetWord);
  let decimals = 18n;
  if (asset) {
    const rawDecimals = wordUint(await rpcCall("eth_call", [{ to: asset, data: "0x313ce567" }, "latest"]));
    if (rawDecimals !== null && rawDecimals <= 36n) decimals = rawDecimals;
  }
  const unit = 10n ** decimals;
  const sharesForUnit = wordUint(await rpcCall("eth_call", [{
    to: address,
    data: `0xc6e6f592${unit.toString(16).padStart(64, "0")}`,
  }, "latest"])) ?? 1n;
  return erc4626InflationFinding({ supply, assets, unit, sharesForUnit });
}

type Probe = "ok" | "revert" | "fail";

async function rpcProbe(to: string, data: string): Promise<Probe> {
  const payload = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "eth_call",
    params: [{ from: "0x00000000000000000000000000000000b0b0b0b0", to, data }, "latest"],
  });
  for (const rpc of ["https://ethereum.publicnode.com", "https://cloudflare-eth.com"]) {
    try {
      const response = await fetch(rpc, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) continue;
      const body = (await response.json()) as { result?: unknown; error?: { code?: number; message?: string } };
      if (body.error) {
        const message = String(body.error.message || "");
        if (body.error.code === 3 || /revert/i.test(message)) return "revert";
        continue;
      }
      if (String(body.result || "").startsWith("0x")) return "ok";
    } catch {
      continue;
    }
  }
  return "fail";
}

function padAddress(address: string): string {
  return address.replace(/^0x/i, "").toLowerCase().padStart(64, "0");
}

async function openPrivilegeFindings(address: string, bytecode: string, implementation: string, extraBytecode = "", probeInitialize = true): Promise<CoreFinding[]> {
  const selectors = selectorSet(bytecode);
  for (const selector of selectorSet(extraBytecode)) selectors.add(selector);
  const next = implementation || address;
  const findings: CoreFinding[] = [];
  if (selectors.has("3659cfe6")) {
    if (await rpcProbe(address, `0x3659cfe6${padAddress(next)}`) === "ok") {
      findings.push(finding("unprotected-upgrade-call", "upgradeTo() succeeded for an unprivileged caller."));
    }
  } else if (selectors.has("4f1ef286")) {
    const data = `0x4f1ef286${padAddress(next)}${"0".repeat(63)}40${"0".repeat(64)}`;
    if (await rpcProbe(address, data) === "ok") {
      findings.push(finding("unprotected-upgrade-call", "upgradeToAndCall() succeeded for an unprivileged caller."));
    }
  }
  if (probeInitialize && selectors.has("8129fc1c") && await rpcProbe(address, "0x8129fc1c") === "ok") {
    findings.push(finding("open-initialize", "initialize() succeeded for an unprivileged caller."));
  } else if (probeInitialize && selectors.has("c4d66de8") && await rpcProbe(address, `0xc4d66de8${padAddress("0x0000000000000000000000000000000000000001")}`) === "ok") {
    findings.push(finding("open-initialize", "initialize(address) succeeded for an unprivileged caller."));
  }
  return findings;
}

function padUint(value: bigint): string {
  return value.toString(16).padStart(64, "0");
}

async function openSurfaceFindings(address: string, bytecode: string, extraBytecode = ""): Promise<CoreFinding[]> {
  const selectors = selectorSet(bytecode);
  for (const selector of selectorSet(extraBytecode)) selectors.add(selector);
  const findings: CoreFinding[] = [];
  const destroys: [string, string][] = [
    ["41c0e1b5", "0x41c0e1b5"],
    ["83197ef0", "0x83197ef0"],
    ["cfc72007", `0xcfc72007${padAddress("0x0000000000000000000000000000000000000001")}`],
    ["00f55d9d", `0x00f55d9d${padAddress("0x0000000000000000000000000000000000000001")}`],
    ["cbf0b0c0", `0xcbf0b0c0${padAddress("0x0000000000000000000000000000000000000001")}`],
  ];
  for (const [selector, data] of destroys) {
    if (!selectors.has(selector)) continue;
    if (await rpcProbe(address, data) === "ok") {
      findings.push(finding("open-destroy", "A destroy call succeeded for an unprivileged caller."));
      break;
    }
  }
  const one = padAddress("0x0000000000000000000000000000000000000001");
  const callbacks: [string, string][] = [
    ["10d1e85c", `0x10d1e85c${one}${padUint(0n)}${padUint(0n)}${padUint(128n)}${padUint(0n)}`],
    ["84800812", `0x84800812${one}${padUint(0n)}${padUint(0n)}${padUint(128n)}${padUint(0n)}`],
    ["fa461e33", `0xfa461e33${padUint(0n)}${padUint(0n)}${padUint(96n)}${padUint(0n)}`],
    ["e9cbafb0", `0xe9cbafb0${padUint(0n)}${padUint(0n)}${padUint(96n)}${padUint(0n)}`],
    ["23e30c8b", `0x23e30c8b${one}${one}${padUint(0n)}${padUint(0n)}${padUint(160n)}${padUint(0n)}`],
  ];
  for (const [selector, data] of callbacks) {
    if (!selectors.has(selector)) continue;
    if (await rpcProbe(address, data) === "ok") {
      findings.push(finding("open-flash-callback", "A flash-loan callback succeeded for an unprivileged caller."));
      break;
    }
  }
  const owners: [string, string][] = [
    ["f2fde38b", `0xf2fde38b${one}`],
    ["13af4035", `0x13af4035${one}`],
    ["8f283970", `0x8f283970${one}`],
  ];
  for (const [selector, data] of owners) {
    if (!selectors.has(selector)) continue;
    if (await rpcProbe(address, data) === "ok") {
      findings.push(finding("open-ownership", "An ownership change succeeded for an unprivileged caller."));
      break;
    }
  }
  if (selectors.has("40c10f19") && await rpcProbe(address, `0x40c10f19${one}${padUint(1n)}`) === "ok") {
    findings.push(finding("open-mint", "mint(address,uint256) succeeded for an unprivileged caller."));
  } else if (selectors.has("a0712d68") && await rpcProbe(address, `0xa0712d68${padUint(1n)}`) === "ok") {
    findings.push(finding("open-mint", "mint(uint256) succeeded for an unprivileged caller."));
  }
  if (selectors.has("0023de29")) {
    const data = `0x0023de29${one}${one}${one}${padUint(0n)}${padUint(192n)}${padUint(224n)}${padUint(0n)}${padUint(0n)}`;
    if (await rpcProbe(address, data) === "ok") {
      findings.push(finding("open-token-callback", "tokensReceived() succeeded for an unprivileged caller."));
    }
  }
  const rescues: [string, string][] = [
    ["e086e5ec", "0xe086e5ec"],
    ["a0ef91df", "0xa0ef91df"],
    ["35faa416", "0x35faa416"],
    ["01681a62", `0x01681a62${one}`],
    ["20800a00", "0x20800a00"],
    ["00ae3bf8", `0x00ae3bf8${one}`],
  ];
  for (const [selector, data] of rescues) {
    if (!selectors.has(selector)) continue;
    if (await rpcProbe(address, data) === "ok") {
      findings.push(finding("open-rescue", "A rescue or sweep call succeeded for an unprivileged caller."));
      break;
    }
  }
  if (selectors.has("2f2ff15d") && await rpcProbe(address, `0x2f2ff15d${padUint(0n)}${one}`) === "ok") {
    findings.push(finding("open-role", "grantRole() succeeded for an unprivileged caller."));
  }
  const upgrades: [string, string][] = [
    ["d784d426", `0xd784d426${one}`],
    ["2f11fdc3", `0x2f11fdc3${one}`],
  ];
  for (const [selector, data] of upgrades) {
    if (!selectors.has(selector)) continue;
    if (await rpcProbe(address, data) === "ok") {
      findings.push(finding("open-upgrade-path", "An implementation change succeeded for an unprivileged caller."));
      break;
    }
  }
  return findings;
}

async function uninitializedOwner(address: string, bytecode: string): Promise<boolean> {
  const selectors = selectorSet(bytecode);
  if (!selectors.has("8129fc1c") || !selectors.has("8da5cb5b")) return false;
  return ownerIsZero(address);
}

async function uninitializedImplementation(address: string, bytecode: string): Promise<boolean> {
  const selectors = selectorSet(bytecode);
  if (!selectors.has("8129fc1c")) return false;
  if (!(await initializerOpen(address))) return false;
  if (selectors.has("8da5cb5b")) return ownerIsZero(address);
  return true;
}

export function decodeAddressArray(data: string): string[] {
  const hex = String(data || "").replace(/^0x/i, "");
  if (hex.length < 128) return [];
  const length = Number.parseInt(hex.slice(64, 128), 16);
  if (!Number.isFinite(length) || length <= 0 || length > 48) return [];
  const out: string[] = [];
  for (let i = 0; i < length; i += 1) {
    const word = hex.slice(128 + i * 64, 192 + i * 64);
    if (word.length < 64) break;
    const address = wordAddress(`0x${word}`);
    if (address && !out.includes(address)) out.push(address);
  }
  return out;
}

async function readDiamondFacets(address: string): Promise<string[]> {
  const raw = await rpcCall("eth_call", [{ to: address, data: "0x52ef6b2c" }, "latest"]);
  return decodeAddressArray(raw).slice(0, 12);
}

async function analyzeLinkedCode(address: string, label: string): Promise<CoreFinding[]> {
  const findings: CoreFinding[] = [];
  const linked = await sourcifySource(address);
  if (linked.source) {
    findings.push(...analyzeCoreSource(linked.source, label, Object.keys(linked.files).length <= 1));
    if (Object.keys(linked.files).length > 1) findings.push(...runSlitherTree(linked.files, label));
  }
  const code = await runtimeBytecode(address);
  if (!code || code === "0x") {
    findings.push(finding("proxy-implementation-missing", `The ${label} address has no code.`));
    return findings;
  }
  findings.push(...bytecodeCoreFindings(code, await selectorNames(code)));
  if (!linked.source) {
    const decompiled = decompileBytecode(code);
    if (decompiled) findings.push(...analyzeDecompiledSource(decompiled, `${label}-decompiled`));
  }
  return findings;
}

export function cleanDecompiledSource(source: string): string {
  return String(source || "").replace(/\u0000/g, "");
}

function decompiledCompileError(source: string, label: string): string {
  const version = compilerVersionFor(source);
  unpackBundledCompilers();
  const dir = mkdtempSync(path.join(tmpdir(), "bugbounty-decompile-solc-"));
  const file = path.join(dir, `${label.replace(/[^A-Za-z0-9_-]/g, "_") || "decompiled"}.sol`);
  try {
    writeFileSync(file, source);
    const ran = spawnSync(
      resolveTool("solc"),
      [file, "--bin"],
      { encoding: "utf8", timeout: 30_000, cwd: dir, env: { ...toolEnv(), SOLC_VERSION: version }, maxBuffer: 20_000_000 },
    );
    if (ran.status === 0) return "";
    const detail = compileErrorText(file, dir, version);
    return `solc ${version} failed to compile decompiled source: exit ${ran.status ?? "none"}; ${detail}`;
  } catch (err) {
    return `solc failed to compile decompiled source: ${err instanceof Error ? err.message : String(err)}`;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function analyzeDecompiledSource(source: string, label: string): CoreFinding[] {
  const cleaned = cleanDecompiledSource(source);
  if (!cleaned.trim()) return [];
  const compileError = decompiledCompileError(cleaned, label);
  if (compileError) {
    recordTool("solc", "error", compileError);
    recordTool("slither", "skip", `slither skipped on decompiled source: ${compileError}`);
    return analyzeCoreSource(cleaned, label, false);
  }
  recordTool("solc", "ok", `solc compiled decompiled source with ${compilerVersionFor(cleaned)}`);
  return analyzeCoreSource(cleaned, label, true);
}

export function decompileBytecode(bytecode: string): string {
  const code = String(bytecode || "");
  if (!code.startsWith("0x") || code === "0x") {
    recordTool("heimdall", "skip", "no bytecode to decompile");
    return "";
  }
  const dir = mkdtempSync(path.join(tmpdir(), "bugbounty-heimdall-"));
  try {
    const ran = spawnSync(
      resolveTool("heimdall"),
      ["decompile", code, "--skip-resolving", "--include-sol", "-o", dir],
      { encoding: "utf8", timeout: 20_000, env: toolEnv() },
    );
    if (ran.status !== 0) {
      recordTool("heimdall", "error", `heimdall failed: ${(ran.stderr || ran.stdout || ran.error?.message || "").trim().slice(0, 180)}`);
      return "";
    }
    const text = cleanDecompiledSource(readFileSync(path.join(dir, "decompiled.sol"), "utf8"));
    recordTool("heimdall", text.trim() ? "ok" : "error", text.trim() ? "heimdall decompiled bytecode" : "heimdall wrote empty decompiled.sol");
    return text;
  } catch (err) {
    recordTool("heimdall", "error", `heimdall failed: ${err instanceof Error ? err.message : String(err)}`);
    return "";
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function analyzeCoreTarget(input: { fixture?: string; address?: string }): Promise<CoreReport> {
  const findings: CoreFinding[] = [];
  let source = "";
  let bytecode = "";
  if (input.fixture === "leaky" || input.fixture === "safe") {
    source = readFixture(input.fixture);
    findings.push(...analyzeCoreSource(source, input.fixture));
  }
  const address = normalizeAddress(input.address);
  if (address) {
    const verified = await sourcifySource(address);
    if (verified.source) {
      source = verified.source;
      findings.push(...analyzeCoreSource(verified.source, "verified", Object.keys(verified.files).length <= 1));
      if (Object.keys(verified.files).length > 1) findings.push(...runSlitherTree(verified.files, "verified"));
    }
    const implementation = verified.implementation || await readProxyImplementation(address);
    if (implementation && implementation !== address) {
      const impl = await sourcifySource(implementation);
      if (impl.source) {
        findings.push(...analyzeCoreSource(impl.source, "implementation", Object.keys(impl.files).length <= 1));
        if (Object.keys(impl.files).length > 1) findings.push(...runSlitherTree(impl.files, "implementation"));
      }
      const implCode = await runtimeBytecode(implementation);
      if (!implCode || implCode === "0x") {
        findings.push(finding("proxy-implementation-missing", "The proxy implementation slot points at an address with no code."));
      } else {
        findings.push(...bytecodeCoreFindings(implCode, await selectorNames(implCode)));
        if (!impl.source) {
          const decompiled = decompileBytecode(implCode);
          if (decompiled) findings.push(...analyzeDecompiledSource(decompiled, "implementation-decompiled"));
        }
        if (await uninitializedImplementation(implementation, implCode)) {
          findings.push(finding("uninitialized-implementation", "The implementation still looks open to initialize()."));
        }
      }
    }
    const code = await runtimeBytecode(address);
    bytecode = code;
    findings.push(...bytecodeCoreFindings(code, await selectorNames(code)));
    const erc777 = erc777HookFinding(code);
    if (erc777) findings.push(finding(erc777.rule, erc777.evidence));
    const clone = cloneImplementation(code);
    let cloneCode = "";
    if (clone && clone !== address && clone !== implementation) {
      const cloneSource = await sourcifySource(clone);
      if (cloneSource.source) {
        findings.push(...analyzeCoreSource(cloneSource.source, "clone", Object.keys(cloneSource.files).length <= 1));
        if (Object.keys(cloneSource.files).length > 1) findings.push(...runSlitherTree(cloneSource.files, "clone"));
      }
      cloneCode = await runtimeBytecode(clone);
      if (!cloneCode || cloneCode === "0x") {
        findings.push(finding("proxy-implementation-missing", "The minimal proxy points at an address with no code."));
      } else {
        findings.push(...bytecodeCoreFindings(cloneCode, await selectorNames(cloneCode)));
        for (const hit of cloneInitializerFindings(cloneCode)) {
          findings.push(finding(hit.rule, hit.evidence));
        }
        if (!cloneSource.source) {
          const decompiled = decompileBytecode(cloneCode);
          if (decompiled) findings.push(...analyzeDecompiledSource(decompiled, "clone-decompiled"));
        }
      }
    }
    if (!verified.source) {
      const decompiled = decompileBytecode(code);
      if (decompiled) {
        if (!source) source = decompiled;
        findings.push(...analyzeDecompiledSource(decompiled, "decompiled"));
      }
    }
    const implCode = implementation && implementation !== address ? await runtimeBytecode(implementation) : "";
    const logicCode = (implCode && implCode !== "0x" ? implCode : "") || (cloneCode && cloneCode !== "0x" ? cloneCode : "");
    if (!implementation && !clone && await uninitializedOwner(address, code)) {
      findings.push(finding("uninitialized-owner", "owner() is the zero address and initialize() is present."));
    }
    if (clone && logicCode && await uninitializedOwner(address, logicCode)) {
      findings.push(finding("uninitialized-owner", "The clone owner() is the zero address and initialize() is present."));
    }
    const vault = await erc4626Inflation(address, code, logicCode);
    if (vault) findings.push(vault);
    findings.push(...await openPrivilegeFindings(
      address,
      code,
      implementation && implementation !== address ? implementation : "",
      logicCode,
    ));
    if (implementation && implementation !== address && implCode && implCode !== "0x") {
      // An implementation can still accept initialize() after the proxy is initialized.
      // That does not let a caller take the proxy, and it promoted MonoX, which stays No.
      findings.push(...await openPrivilegeFindings(implementation, implCode, "", "", false));
    }
    findings.push(...await openSurfaceFindings(address, code, logicCode));
    if (implementation && implementation !== address && implCode && implCode !== "0x") {
      findings.push(...await openSurfaceFindings(implementation, implCode));
    }
    if (clone && logicCode && logicCode !== "0x") {
      findings.push(...await openSurfaceFindings(clone, logicCode));
    }
    for (const hit of await executionFindings(address, code, logicCode)) {
      findings.push(finding(hit.rule, hit.evidence));
    }
    const facets = await readDiamondFacets(address);
    for (const facet of facets) {
      if (facet === address) continue;
      findings.push(...await analyzeLinkedCode(facet, "facet"));
    }
    const oracleFeed = await oracleVaultShareFinding(address, code);
    if (oracleFeed) findings.push(oracleFeed);
  }
  const seen = new Set<string>();
  const unique = findings.filter((row) => {
    const key = `${row.rule}:${row.evidence}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { findings: unique, promote: corePromotes(unique), source, bytecode };
}

export async function applyCoreScan(
  receipt: unknown,
  input: { fixture?: string; address?: string },
): Promise<unknown> {
  if (!receipt || typeof receipt !== "object") return receipt;
  return toolRunStore.run([], async () => {
    unpackBundledCompilers();
    const core = await analyzeCoreTarget(input);
    const extra = runExtraEngines({
      source: core.source,
      bytecode: core.bytecode,
      label: input.fixture || "target",
      record: recordTool,
    });
    const findings = [...core.findings, ...extra];
    const runs = currentToolRuns();
    if (!runs.some((row) => row.tool === "slither" && !row.message.includes("--version"))) {
      recordTool("slither", "skip", "slither analysis was not invoked");
    }
    if (!runs.some((row) => row.tool === "heimdall" && !row.message.includes("--version"))) {
      recordTool("heimdall", "skip", "heimdall decompile was not invoked");
    }
    if (!runs.some((row) => row.tool === "solc" && !row.message.includes("--version"))) {
      recordTool("solc", "skip", "solc is invoked through Slither; no separate solc run");
    }
    const address = normalizeAddress(input.address);
    const balance = address ? await liveBalanceWei(address) : 0n;
    return rescoreReceipt(receipt as Record<string, unknown>, findings, balance, address || "");
  });
}
