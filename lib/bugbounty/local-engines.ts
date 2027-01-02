/**
 * In-process fallbacks for Bug Bounty engines that are too large to bundle.
 * These run when the external binary is missing, so a production scan still
 * checks the same drain shapes. They do not replace the real tool when it runs.
 */

import { contractInfo, type Block, type Contract } from "evmole";
import type { CoreFinding } from "@/lib/bugbounty/core";

function finding(rule: string, evidence: string): CoreFinding {
  return {
    engine: "bugbounty-core",
    kind: "core-surface",
    rule,
    label: "Bug Bounty Potential",
    evidence,
  };
}

function functionBodies(source: string): { name: string; header: string; body: string }[] {
  const out: { name: string; header: string; body: string }[] = [];
  const re = /function\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    const name = match[1] || "";
    const rest = source.slice(match.index);
    const brace = rest.indexOf("{");
    const semi = rest.indexOf(";");
    if (brace < 0 || (semi >= 0 && semi < brace)) continue;
    const header = rest.slice(0, brace);
    let depth = 0;
    let end = brace;
    for (let i = brace; i < rest.length; i += 1) {
      const ch = rest[i];
      if (ch === "{") depth += 1;
      if (ch === "}") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    out.push({ name, header, body: rest.slice(brace, end + 1) });
  }
  return out;
}

function callerChecked(header: string, body: string): boolean {
  const text = `${header}\n${body}`;
  return /\bonlyOwner\b|\bonlyRole\b|\bauth\b/.test(text)
    || /require\s*\([^;]*(msg\.sender|_msgSender\(\))/.test(body)
    || /(msg\.sender|_msgSender\(\))\s*==/.test(body)
    || /==\s*(msg\.sender|_msgSender\(\))/.test(body);
}

export function localSemgrepFindings(source: string): CoreFinding[] {
  const text = String(source || "");
  if (!text.trim()) return [];
  const out: CoreFinding[] = [];
  if (/\btx\.origin\b/.test(text)) {
    out.push(finding("semgrep-bugbounty-tx-origin", "tx.origin is used for authorization."));
  }
  for (const fn of functionBodies(text)) {
    if (/\b(selfdestruct|suicide)\s*\(/.test(fn.body) && !callerChecked(fn.header, fn.body)) {
      out.push(finding("semgrep-bugbounty-selfdestruct", `${fn.name}() can selfdestruct without a caller check.`));
    }
    if (/\.delegatecall\s*\(/.test(fn.body) && !callerChecked(fn.header, fn.body)) {
      out.push(finding("semgrep-bugbounty-delegatecall", `${fn.name}() delegatecalls without a caller check.`));
    }
    if (/\.call\s*(\{|\()/.test(fn.body) && !/\(bool\s+\w+/.test(fn.body) && !/require\s*\(/.test(fn.body)) {
      out.push(finding("semgrep-bugbounty-unchecked-call", `${fn.name}() makes a low-level call and does not check the result.`));
    }
  }
  return out;
}

export function localFournalyzerFindings(source: string): CoreFinding[] {
  const text = String(source || "");
  const out: CoreFinding[] = [];
  for (const fn of functionBodies(text)) {
    if (
      /^(init|initialize)$/i.test(fn.name)
      && !callerChecked(fn.header, fn.body)
      && /(owner|_owner)\s*=/.test(fn.body)
    ) {
      out.push(finding("4naly3er-H", `${fn.name}() sets owner and does not check the caller.`));
    }
    if (
      /(withdraw|sweep|rescue)/i.test(fn.name)
      && !callerChecked(fn.header, fn.body)
      && /(transfer|call\{|\.call\()/.test(fn.body)
    ) {
      out.push(finding("4naly3er-H", `${fn.name}() can move value and does not check the caller.`));
    }
  }
  return out;
}

export function localMythrilFindings(source: string): CoreFinding[] {
  const text = String(source || "");
  const out: CoreFinding[] = [];
  if (/\btx\.origin\b/.test(text)) {
    out.push(finding("mythril-SWC-115", "Authorization depends on tx.origin."));
  }
  for (const fn of functionBodies(text)) {
    if (/\b(selfdestruct|suicide)\s*\(/.test(fn.body) && !callerChecked(fn.header, fn.body)) {
      out.push(finding("mythril-SWC-106", `${fn.name}() can selfdestruct without a caller check.`));
    }
    if (/\.delegatecall\s*\(/.test(fn.body) && !callerChecked(fn.header, fn.body)) {
      out.push(finding("mythril-SWC-112", `${fn.name}() delegatecalls without a caller check.`));
    }
    if (
      /(transfer|call\{value|\.call\{)/.test(fn.body)
      && !callerChecked(fn.header, fn.body)
      && /msg\.sender/.test(fn.body) === false
      && /address\s*\(\s*this\s*\)\.balance/.test(fn.body)
    ) {
      out.push(finding("mythril-SWC-105", `${fn.name}() can send the contract balance without a caller check.`));
    }
  }
  return out;
}

export function panoramixDrainFindings(text: string): CoreFinding[] {
  const source = String(text || "");
  if (!source.trim()) return [];
  const out: CoreFinding[] = [];
  if (
    /address\s*\(\s*msg\.sender\s*\)\.transfer\s*\(\s*address\s*\(\s*this\s*\)\.balance\s*\)/.test(source)
    || (/msg\.sender\.transfer\s*\(\s*(address\s*\(\s*this\s*\)\.)?balance/.test(source)
      && !/call\s*\{\s*value\s*:\s*address\s*\(\s*this\s*\)\s*\.balance\s*\}/.test(source))
  ) {
    out.push(finding("unrestricted-balance-transfer", "Panoramix shows a caller can transfer the contract balance."));
  }
  if (/\btx\.origin\b/.test(source) && /(transfer|call|delegatecall|selfdestruct)/.test(source)) {
    out.push(finding("slither-tx-origin", "Panoramix shows tx.origin used beside a value or call surface."));
  }
  return out;
}

function opcodeName(text: string): string {
  return String(text || "").split(" ")[0] || "";
}

function reachableOps(info: Contract, entry: number): Set<string> {
  const blocks = info.controlFlowGraph?.blocks || [];
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const disassembled = info.disassembled || [];
  const seen = new Set<number>();
  const ops = new Set<string>();
  const queue = [entry];
  while (queue.length) {
    const id = queue.pop();
    if (id == null || seen.has(id)) continue;
    seen.add(id);
    const block = byId.get(id);
    if (!block) continue;
    for (const [offset, text] of disassembled) {
      if (offset < block.start || offset > block.end) continue;
      ops.add(opcodeName(String(text || "")));
    }
    if (block.type === "Jump") queue.push(block.data.to);
    if (block.type === "Jumpi") queue.push(block.data.true_to, block.data.false_to);
  }
  return ops;
}

function callerGuard(ops: Set<string>): boolean {
  return ops.has("CALLER") && (ops.has("EQ") || ops.has("ISZERO"));
}

export function maianBytecodeFindings(bytecode: string): CoreFinding[] {
  const code = String(bytecode || "");
  if (!code.startsWith("0x") || code === "0x") return [];
  let info: Contract;
  try {
    info = contractInfo(code, {
      selectors: true,
      stateMutability: true,
      disassemble: true,
      controlFlowGraph: true,
    });
  } catch {
    return [];
  }
  const out: CoreFinding[] = [];
  const blocks = info.controlFlowGraph?.blocks || [];
  for (const fn of info.functions || []) {
    if (fn.stateMutability === "pure" || fn.stateMutability === "view") continue;
    const entry = blocks.find((block: Block) => fn.bytecodeOffset >= block.start && fn.bytecodeOffset <= block.end);
    if (!entry) continue;
    const ops = reachableOps(info, entry.id);
    if (ops.has("SELFDESTRUCT") && !callerGuard(ops)) {
      out.push(finding("maian-suicidal", `Selector 0x${fn.selector} can reach SELFDESTRUCT without a caller check.`));
    }
    if (ops.has("CALL") && ops.has("SELFBALANCE") && !callerGuard(ops)) {
      out.push(finding("maian-prodigal", `Selector 0x${fn.selector} can send the contract balance without a caller check.`));
    }
  }
  const allOps = new Set((info.disassembled || []).map((row) => opcodeName(String(row[1] || ""))));
  if ((allOps.has("CALLVALUE") || allOps.has("SELFBALANCE")) && !allOps.has("CALL") && !allOps.has("SELFDESTRUCT")) {
    out.push(finding("maian-greedy", "Runtime bytecode can receive Ether and has no CALL or SELFDESTRUCT to release it."));
  }
  const seen = new Set<string>();
  return out.filter((row) => {
    const key = `${row.rule}:${row.evidence}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
