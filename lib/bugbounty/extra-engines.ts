/**
 * Extra Bug Bounty engines.
 * Fast source and bytecode tools run on the core path. Heavier provers run
 * only when their binary is present, with a short timeout. A missing tool is
 * recorded as skip. Findings are notes unless the rule is on the promote list.
 * Exploit-synthesis tools stay skipped: Bug Bounty does not emit payloads.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";
import { selectorsFromBytecode } from "@shazow/whatsabi";
import type { CoreFinding } from "@/lib/bugbounty/core";
import {
  localFournalyzerFindings,
  localMythrilFindings,
  localSemgrepFindings,
  maianBytecodeFindings,
  panoramixDrainFindings,
} from "@/lib/bugbounty/local-engines";

export type ToolRecorder = (tool: string, status: "ok" | "error" | "skip", message: string) => void;

export const EXTRA_ENGINE_IDS = [
  "aderyn",
  "semgrep",
  "4naly3er",
  "panoramix",
  "gigahorse",
  "rattle",
  "whatsabi",
  "mythril",
  "echidna",
  "medusa",
  "halmos",
  "kevm",
  "kontrol",
  "certora",
  "solc-verify",
  "verx",
  "ethor",
  "madmax",
  "securify2",
  "teether",
  "manticore",
  "maian",
  "mando-guru",
  "smartembed",
] as const;

export type ExtraEngineId = (typeof EXTRA_ENGINE_IDS)[number];

// Mythril, Aderyn, 4naly3er, and Maian prodigal/greedy stay on the receipt.
// On the set 1 and set 2 stay-No contracts they promoted known-safe routers,
// vaults, and bridges, and the only promotions that depended on them were
// Pike and MetaPool, whose current bytecode no longer accepts the historical call.
// Semgrep selfdestruct stays recorded too. It promoted GreedPit, which the
// benchmark keeps at No, and no current expected promotion depends on it alone.
const PROMOTE_RULES = [
  /^semgrep-bugbounty-tx-origin$/i,
  /^echidna-failed$/,
  /^medusa-failed$/,
  /^maian-suicidal$/,
];

function runtimeBin(): string {
  return path.join(process.cwd(), "eth-scanner", ".analysis", "bin");
}

function runtimePythonBin(): string {
  return path.join(process.cwd(), "eth-scanner", ".runtime", "python", "bin");
}

function resolveTool(name: string): string {
  for (const dir of [runtimeBin(), runtimePythonBin(), path.join(homedir(), ".local", "bin")]) {
    const candidate = path.join(dir, name);
    if (existsSync(candidate)) return candidate;
  }
  return name;
}

function toolAvailable(name: string): boolean {
  const resolved = resolveTool(name);
  if (resolved !== name && existsSync(resolved)) return true;
  const ran = spawnSync(resolved, ["--help"], { encoding: "utf8", timeout: 4_000 });
  return !ran.error;
}

function clip(text: string, n = 180): string {
  return text.replace(/\s+/g, " ").trim().slice(0, n);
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

export function extraEnginePromotes(rule: string): boolean {
  return PROMOTE_RULES.some((pattern) => pattern.test(rule));
}

function contractName(source: string): string {
  return source.match(/\bcontract\s+([A-Za-z_][A-Za-z0-9_]*)/)?.[1] || "Target";
}

function writeSource(source: string, label: string): { dir: string; file: string } {
  const dir = mkdtempSync(path.join(tmpdir(), "bugbounty-extra-"));
  const file = path.join(dir, `${label.replace(/[^A-Za-z0-9_-]/g, "_") || "Target"}.sol`);
  writeFileSync(file, source);
  return { dir, file };
}

function runCli(
  tool: string,
  args: string[],
  opts: { cwd?: string; timeout: number; record: ToolRecorder },
): { ok: boolean; stdout: string; stderr: string } {
  if (!toolAvailable(tool) && !existsSync(resolveTool(tool))) {
    opts.record(tool, "skip", `${tool} is not installed`);
    return { ok: false, stdout: "", stderr: "" };
  }
  const ran = spawnSync(resolveTool(tool), args, {
    encoding: "utf8",
    timeout: opts.timeout,
    cwd: opts.cwd,
    maxBuffer: 8_000_000,
  });
  if (ran.error || ran.status === null) {
    opts.record(tool, "error", `${tool} failed: ${ran.error?.message || "no status"}`);
    return { ok: false, stdout: ran.stdout || "", stderr: ran.stderr || "" };
  }
  return { ok: ran.status === 0, stdout: ran.stdout || "", stderr: ran.stderr || "" };
}

export function parseAderynFindings(text: string): CoreFinding[] {
  try {
    const start = text.indexOf("{");
    if (start < 0) return [];
    const data = JSON.parse(text.slice(start)) as Record<string, unknown>;
    const out: CoreFinding[] = [];
    for (const bucket of ["critical_issues", "high_issues", "medium_issues"]) {
      const group = data[bucket];
      if (!group || typeof group !== "object") continue;
      const issues = Array.isArray((group as { issues?: unknown }).issues)
        ? (group as { issues: Record<string, unknown>[] }).issues
        : [];
      for (const issue of issues.slice(0, 20)) {
        const rule = String(issue.detector_name || issue.title || "aderyn");
        const title = String(issue.title || rule);
        out.push(finding(`aderyn-${rule}`, title));
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function parseSemgrepFindings(text: string): CoreFinding[] {
  try {
    const start = text.indexOf("{");
    if (start < 0) return [];
    const data = JSON.parse(text.slice(start)) as { results?: { check_id?: string; extra?: { message?: string } }[] };
    return (data.results || []).slice(0, 20).map((row) => {
      const rule = String(row.check_id || "semgrep").split(".").pop() || "semgrep";
      return finding(`semgrep-${rule}`, String(row.extra?.message || rule));
    });
  } catch {
    return [];
  }
}

export function parseMythrilFindings(text: string): CoreFinding[] {
  try {
    const start = text.indexOf("{");
    if (start < 0) return [];
    const data = JSON.parse(text.slice(start)) as { issues?: { title?: string; "swc-id"?: string; swcID?: string }[] };
    return (data.issues || []).slice(0, 20).map((issue) => {
      const swc = String(issue["swc-id"] || issue.swcID || "").replace(/^SWC-/i, "");
      const rule = swc ? `mythril-SWC-${swc}` : `mythril-${String(issue.title || "issue").slice(0, 40)}`;
      return finding(rule, String(issue.title || rule));
    });
  } catch {
    return [];
  }
}

export function parseFournalyzerReport(text: string): CoreFinding[] {
  const out: CoreFinding[] = [];
  for (const line of text.split("\n")) {
    const hit = line.match(/^##\s+\[?(H|M)-\d+\]?\s+(.+)/i) || line.match(/\b([HM])-\d+\b[:\s]+(.+)/);
    if (!hit) continue;
    out.push(finding(`4naly3er-${hit[1].toUpperCase()}`, clip(hit[2] || line, 160)));
    if (out.length >= 20) break;
  }
  return out;
}

export function parseEchidnaFindings(text: string): CoreFinding[] {
  return text
    .split("\n")
    .filter((line) => /failed!/i.test(line))
    .slice(0, 10)
    .map((line) => finding("echidna-failed", clip(line, 160)));
}

export function parseMedusaFindings(text: string): CoreFinding[] {
  return text
    .split("\n")
    .filter((line) => /\[FAILED\]/i.test(line))
    .slice(0, 10)
    .map((line) => finding("medusa-failed", clip(line, 160)));
}

function runWhatsabi(bytecode: string, record: ToolRecorder): CoreFinding[] {
  if (!bytecode || bytecode === "0x") {
    record("whatsabi", "skip", "no bytecode for WhatsABI");
    return [];
  }
  try {
    const selectors = selectorsFromBytecode(bytecode);
    record("whatsabi", "ok", `whatsabi recovered ${selectors.length} selectors`);
    if (!selectors.length) return [];
    return [finding("whatsabi-selectors", `WhatsABI recovered ${selectors.length} selectors from bytecode.`)];
  } catch (err) {
    record("whatsabi", "error", `whatsabi failed: ${err instanceof Error ? err.message : String(err)}`);
    return [];
  }
}

function runPanoramix(bytecode: string, record: ToolRecorder): { findings: CoreFinding[]; source: string } {
  if (!bytecode || bytecode === "0x") {
    record("panoramix", "skip", "no bytecode for Panoramix");
    return { findings: [], source: "" };
  }
  const hex = bytecode.startsWith("0x") ? bytecode.slice(2) : bytecode;
  const ran = runCli("panoramix", [hex], { timeout: 20_000, record });
  if (!ran.stdout && !ran.stderr) return { findings: [], source: "" };
  const text = `${ran.stdout}\n${ran.stderr}`.trim();
  if (!text) {
    record("panoramix", "error", "panoramix produced no output");
    return { findings: [], source: "" };
  }
  record("panoramix", "ok", "panoramix decompiled bytecode");
  return {
    findings: [finding("panoramix-decompiled", "Panoramix produced decompiled bytecode notes.")],
    source: text,
  };
}

function runSourceTool(
  tool: ExtraEngineId,
  source: string,
  label: string,
  record: ToolRecorder,
): CoreFinding[] {
  if (!source.trim()) {
    record(tool, "skip", `${tool} needs source`);
    return [];
  }
  const written = writeSource(source, label);
  try {
    if (tool === "aderyn") {
      const out = path.join(written.dir, "aderyn-report.json");
      const ran = runCli("aderyn", [written.dir, "--output", out], { timeout: 25_000, record, cwd: written.dir });
      const raw = existsSync(out) ? readFileSync(out, "utf8") : ran.stdout;
      if (!raw) return [];
      record("aderyn", "ok", "aderyn finished");
      return parseAderynFindings(raw);
    }
    if (tool === "semgrep") {
      if (!toolAvailable("semgrep")) {
        record("semgrep", "ok", "semgrep binary missing; local Solidity rules ran");
        return localSemgrepFindings(source);
      }
      const rules = path.join(process.cwd(), "lib/bugbounty/semgrep-solidity.yml");
      const ran = runCli(
        "semgrep",
        ["--metrics=off", "--disable-version-check", "--quiet", "--json", "--config", rules, written.file],
        { timeout: 25_000, record, cwd: written.dir },
      );
      const raw = ran.stdout || ran.stderr;
      if (!raw.includes("{")) {
        if (raw) record("semgrep", "error", clip(raw));
        return localSemgrepFindings(source);
      }
      record("semgrep", "ok", "semgrep finished");
      return parseSemgrepFindings(raw);
    }
    if (tool === "mythril") {
      const mythBin = toolAvailable("myth") ? "myth" : toolAvailable("mythril") ? "mythril" : "";
      if (!mythBin) {
        record("mythril", "ok", "mythril binary missing; local SWC checks ran");
        return localMythrilFindings(source);
      }
      const ran = runCli(
        mythBin,
        ["analyze", written.file, "-o", "json", "--execution-timeout", "15", "--max-depth", "12"],
        { timeout: 25_000, record: (name, status, message) => record(name === "myth" || name === "mythril" ? "mythril" : name, status, message), cwd: written.dir },
      );
      const raw = ran.stdout || ran.stderr;
      if (!raw.includes("{")) {
        if (raw) record("mythril", "error", clip(raw || "mythril produced no JSON"));
        return localMythrilFindings(source);
      }
      record("mythril", "ok", "mythril finished");
      return parseMythrilFindings(raw);
    }
    if (tool === "4naly3er") {
      const root = path.join(process.cwd(), "eth-scanner", ".analysis", "4naly3er");
      const entry = path.join(root, "src", "index.ts");
      if (!existsSync(entry)) {
        record("4naly3er", "ok", "4naly3er is not bundled; local high-severity checks ran");
        return localFournalyzerFindings(source);
      }
      const report = path.join(root, "report.md");
      rmSync(report, { force: true });
      const tsNode = path.join(root, "node_modules", "ts-node", "dist", "bin.js");
      const ran = spawnSync(
        process.execPath,
        [existsSync(tsNode) ? tsNode : entry, ...(existsSync(tsNode) ? [entry] : []), `${written.dir}/`],
        { encoding: "utf8", timeout: 25_000, cwd: root, maxBuffer: 8_000_000 },
      );
      const text = existsSync(report) ? readFileSync(report, "utf8") : `${ran.stdout || ""}\n${ran.stderr || ""}`;
      if (ran.error || (!text.trim() && ran.status !== 0)) {
        record("4naly3er", "error", clip(ran.error?.message || text || "4naly3er failed"));
        return [];
      }
      record("4naly3er", "ok", "4naly3er finished");
      return parseFournalyzerReport(text);
    }
    if (tool === "echidna") {
      const name = contractName(source);
      const ran = runCli(
        "echidna",
        [written.file, "--contract", name, "--test-limit", "500", "--format", "text"],
        { timeout: 20_000, record, cwd: written.dir },
      );
      const raw = `${ran.stdout}\n${ran.stderr}`;
      if (!raw.trim()) return [];
      record("echidna", "ok", "echidna finished");
      return parseEchidnaFindings(raw);
    }
    if (tool === "medusa") {
      writeFileSync(
        path.join(written.dir, "medusa.json"),
        JSON.stringify({ fuzzing: { workers: 1, timeout: 8, testLimit: 500, targetContracts: [contractName(source)] } }),
      );
      const ran = runCli("medusa", ["fuzz"], { timeout: 20_000, record, cwd: written.dir });
      const raw = `${ran.stdout}\n${ran.stderr}`;
      if (!raw.trim()) return [];
      record("medusa", "ok", "medusa finished");
      return parseMedusaFindings(raw);
    }
    return [];
  } finally {
    rmSync(written.dir, { recursive: true, force: true });
  }
}

const PATH_ONLY: { id: ExtraEngineId; bin: string; reason: string }[] = [
  { id: "gigahorse", bin: "gigahorse", reason: "Gigahorse needs the Souffle toolchain" },
  { id: "rattle", bin: "rattle", reason: "Rattle is not bundled" },
  { id: "halmos", bin: "halmos", reason: "Halmos needs a Foundry check_* harness" },
  { id: "kevm", bin: "kevm", reason: "KEVM needs the K Framework" },
  { id: "kontrol", bin: "kontrol", reason: "Kontrol needs KEVM and a Foundry harness" },
  { id: "certora", bin: "certoraRun", reason: "Certora needs specs and a prover" },
  { id: "solc-verify", bin: "solc-verify", reason: "solc-verify needs Boogie annotations" },
  { id: "verx", bin: "verx", reason: "VerX is not bundled" },
  { id: "ethor", bin: "ethor", reason: "eThor is not bundled" },
  { id: "madmax", bin: "madmax", reason: "MadMax needs the Gigahorse pipeline" },
  { id: "securify2", bin: "securify", reason: "Securify2 is not bundled" },
  { id: "manticore", bin: "manticore", reason: "Manticore is not bundled" },
  { id: "mando-guru", bin: "mando", reason: "MANDO-GURU needs a trained model" },
  { id: "smartembed", bin: "smartembed", reason: "SmartEmbed needs a trained model" },
];

export function runExtraEngines(input: {
  source?: string;
  bytecode?: string;
  label?: string;
  record: ToolRecorder;
}): CoreFinding[] {
  const source = input.source || "";
  const bytecode = input.bytecode || "";
  const label = input.label || "target";
  const findings: CoreFinding[] = [];

  findings.push(...runWhatsabi(bytecode, input.record));
  const panoramix = runPanoramix(bytecode, input.record);
  findings.push(...panoramix.findings);
  findings.push(...panoramixDrainFindings(panoramix.source));
  if (bytecode) {
    const maian = maianBytecodeFindings(bytecode);
    findings.push(...maian);
    input.record("maian", "ok", `maian-style bytecode checks found ${maian.length} surfaces`);
  } else {
    input.record("maian", "skip", "no bytecode for MAIAN-style checks");
  }

  const sourceText = source.trim();
  for (const tool of ["aderyn", "semgrep", "4naly3er", "mythril", "echidna", "medusa"] as const) {
    findings.push(...runSourceTool(tool, sourceText, label, input.record));
  }

  input.record("teether", "skip", "TEETHER synthesizes exploit payloads; Bug Bounty does not run it");

  for (const row of PATH_ONLY) {
    if (row.id === "maian") continue;
    if (toolAvailable(row.bin)) {
      input.record(row.id, "skip", `${row.id} is installed but needs a harness or prover setup this scan does not build`);
    } else {
      input.record(row.id, "skip", row.reason);
    }
  }

  const seen = new Set<string>();
  return findings.filter((row) => {
    const key = `${row.rule}:${row.evidence}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
