/**
 * Bytecode drain-surface analysis layered on EVMole.
 * This does not decompile or recompile. It walks each mutable function's
 * control-flow graph and looks for custody writes after an external CALL.
 *
 * EVMole: https://github.com/cdump/evmole
 */

import { contractInfo, type Block, type Contract, type DynamicJump, type StorageRecord } from "evmole";

export type BytecodeSurfaceHit = {
  rule: "bytecode-unlocked-call-store" | "bytecode-guarded-origin-call-store";
  evidence: string;
};

const VALUE_CALLS = new Set(["CALL", "CALLCODE"]);
const ROUTER_ARGS = /(^|,)bytes(,|$)/;

type PathState = {
  id: number;
  called: boolean;
  loaded: boolean;
};

function asContract(bytecode: string): Contract | null {
  try {
    return contractInfo(bytecode, {
      selectors: true,
      arguments: true,
      stateMutability: true,
      storage: true,
      disassemble: true,
      controlFlowGraph: true,
    });
  } catch {
    return null;
  }
}

function mutexSlots(storage: StorageRecord[] | undefined): StorageRecord[] {
  return (storage || []).filter((slot) => {
    const type = String(slot.type || "");
    if (type.includes("mapping") || type.includes("[]") || type === "string" || type === "address") return false;
    const writes = (slot.writes || []).length;
    const reads = (slot.reads || []).length;
    if (type === "bool" || type === "uint8") return writes >= 4 && reads >= 4;
    if (type.startsWith("uint") || type.startsWith("int")) return writes >= 5 && reads >= 5;
    return false;
  });
}

function staticSuccessors(block: Block): number[] {
  if (block.type === "Jump") return [block.data.to];
  if (block.type === "Jumpi") return [block.data.true_to, block.data.false_to];
  if (block.type === "DynamicJumpi") return [block.data.false_to];
  return [];
}

function dynamicDestinations(block: Block): DynamicJump[] {
  if (block.type === "DynamicJump") return block.data.to || [];
  if (block.type === "DynamicJumpi") return block.data.true_to || [];
  return [];
}

function opcodeIndex(info: Contract): Map<number, string[]> {
  const byBlock = new Map<number, string[]>();
  const blocks = info.controlFlowGraph?.blocks || [];
  const disassembled = info.disassembled || [];
  for (const block of blocks) {
    const ops: string[] = [];
    for (const [offset, text] of disassembled) {
      if (offset < block.start) continue;
      if (offset > block.end) break;
      ops.push(String(text || "").split(" ")[0] || "");
    }
    byBlock.set(block.id, ops);
  }
  return byBlock;
}

function addStaticRegion(entryId: number, byId: Map<number, Block>, reach: Set<number>) {
  const queue = [entryId];
  while (queue.length > 0) {
    const id = queue.pop();
    if (id == null || reach.has(id) || !byId.has(id)) continue;
    reach.add(id);
    const block = byId.get(id);
    if (!block) continue;
    for (const next of staticSuccessors(block)) queue.push(next);
  }
}

function functionRegion(entryId: number, byId: Map<number, Block>): Set<number> {
  const reach = new Set<number>();
  addStaticRegion(entryId, byId, reach);
  let changed = true;
  let rounds = 0;
  while (changed && rounds < 40) {
    changed = false;
    rounds += 1;
    for (const id of [...reach]) {
      const block = byId.get(id);
      if (!block) continue;
      for (const dest of dynamicDestinations(block)) {
        if (dest.to == null || reach.has(dest.to)) continue;
        const path = dest.path || [];
        const callsite = path.length > 0 ? path[path.length - 1] : null;
        if (callsite != null && reach.has(callsite)) {
          addStaticRegion(dest.to, byId, reach);
          changed = true;
        }
      }
    }
  }
  return reach;
}

function successors(block: Block, reach: Set<number>): number[] {
  const next = [...staticSuccessors(block)];
  for (const dest of dynamicDestinations(block)) {
    if (dest.to == null || !reach.has(dest.to)) continue;
    const path = dest.path || [];
    const callsite = path.length > 0 ? path[path.length - 1] : null;
    if (callsite != null && reach.has(callsite)) next.push(dest.to);
  }
  return next;
}

function analyzeFunction(
  entryId: number,
  byId: Map<number, Block>,
  opsByBlock: Map<number, string[]>,
): { callThenStore: boolean; loadBeforeCall: boolean; origin: boolean } {
  const reach = functionRegion(entryId, byId);
  let callThenStore = false;
  let loadBeforeCall = false;
  let origin = false;
  const stack: PathState[] = [{ id: entryId, called: false, loaded: false }];
  const seen = new Set<string>();
  let steps = 0;
  while (stack.length > 0 && steps < 20_000) {
    steps += 1;
    const current = stack.pop();
    if (!current) break;
    const key = `${current.id}:${current.called ? 1 : 0}${current.loaded ? 1 : 0}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const block = byId.get(current.id);
    if (!block || !reach.has(block.id)) continue;
    let called = current.called;
    let loaded = current.loaded;
    for (const op of opsByBlock.get(block.id) || []) {
      if (op === "ORIGIN") origin = true;
      if (op === "SLOAD") loaded = true;
      if (VALUE_CALLS.has(op)) {
        called = true;
        if (loaded) loadBeforeCall = true;
      }
      if (op === "SSTORE" && called) callThenStore = true;
    }
    for (const next of successors(block, reach)) {
      stack.push({ id: next, called, loaded });
    }
  }
  return { callThenStore, loadBeforeCall, origin };
}

export function bytecodeSurfaceFindings(bytecode: string): BytecodeSurfaceHit[] {
  const code = String(bytecode || "");
  if (!code.startsWith("0x") || code === "0x") return [];
  const info = asContract(code);
  if (!info?.controlFlowGraph || !info.disassembled) return [];
  const blocks = info.controlFlowGraph.blocks || [];
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const opsByBlock = opcodeIndex(info);
  const mutex = mutexSlots(info.storage);
  const unlocked: string[] = [];
  const guardedOrigin: string[] = [];
  for (const fn of info.functions || []) {
    if (fn.stateMutability === "pure" || fn.stateMutability === "view") continue;
    const entry = blocks.find((block) => fn.bytecodeOffset >= block.start && fn.bytecodeOffset <= block.end);
    if (!entry) continue;
    const observed = analyzeFunction(entry.id, byId, opsByBlock);
    if (!observed.callThenStore || !observed.loadBeforeCall) continue;
    const selector = `0x${fn.selector}`;
    const router = ROUTER_ARGS.test(fn.arguments || "");
    if (mutex.length === 0 && !router) unlocked.push(selector);
    if (mutex.length > 0 && observed.origin) guardedOrigin.push(selector);
  }
  const out: BytecodeSurfaceHit[] = [];
  if (unlocked.length > 0) {
    out.push({
      rule: "bytecode-unlocked-call-store",
      evidence: `Mutable function ${unlocked.slice(0, 8).join(", ")} loads storage, makes an external CALL, then writes storage, and the contract has no shared reentrancy mutex.`,
    });
  }
  if (guardedOrigin.length > 0) {
    out.push({
      rule: "bytecode-guarded-origin-call-store",
      evidence: `Function ${guardedOrigin.slice(0, 4).join(", ")} checks ORIGIN and still writes storage after an external CALL, even though the contract uses a shared reentrancy mutex.`,
    });
  }
  return out;
}
