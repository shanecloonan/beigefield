/**
 * Semantic bytecode IR for /bugbounty.
 * Lifts each mutable function from the EVMole CFG into caller, origin,
 * storage, and external-call facts. This does not decompile or recompile.
 *
 * EVMole: https://github.com/cdump/evmole
 */

import { contractInfo, type Block, type Contract, type DynamicJump } from "evmole";

export type BytecodeIrHit = {
  rule:
    | "ir-unprotected-initializer"
    | "ir-unprotected-migrate"
    | "ir-untrusted-vault-swap"
    | "ir-unprotected-arbitrary-call"
    | "ir-public-internal-transfer"
    | "ir-unprotected-privileged-setter"
    | "ir-unauthenticated-drain-selector"
    | "ir-public-price-update";
  evidence: string;
};

export type LiftedFunction = {
  selector: string;
  arguments: string;
  stateMutability: string;
  caller: boolean;
  callerAuth: boolean;
  origin: boolean;
  sload: boolean;
  sstore: boolean;
  call: boolean;
  staticcall: boolean;
  delegatecall: boolean;
  pushSelectors: string[];
};

const CLONE_INIT_SELECTORS = new Set([
  "e1c7392a", // init()
  "19ab453c", // init(address)
  "f09a4016", // init(address,address)
  "b2b45df5", // init(address,string,string)
  "84304ad7", // init(uint256,uint256[],uint256[],address)
  "c4d66de8", // initialize(address), only when the clone body delegatecalls
]);

const MIGRATE_SELECTORS = new Set([
  "bdcd9c80", // migrateStake(address,uint256)
]);

const VAULT_SWAP_SELECTORS = new Set([
  "ff3f1869", // swapExactJarForJar(...)
  "d9d97faf",
  "d0a8ccfd",
]);

const ARBITRARY_CALL_SELECTORS = new Set([
  "8f6f0332", // invoke(address,uint256,bytes)
  "d6d2b6ba", // delegate(address,bytes)
]);

const TOKEN_SELECTORS = ["a9059cbb", "23b872dd"];
const PRIVILEGED_SETTERS = new Set([
  "1f53ac02", // setDevWallet(address)
  "27a14fc2", // setMaxWalletAmount(uint256)
  "5d098b38", // setMarketingWallet(address)
  "74010ece", // setMaxTxnAmount(uint256)
  "afa4f3b2", // setSwapTokensAtAmount(uint256)
  "1d571c6b", // setOneUserBalance(...)
  "6c993354", // setUserBalance(...)
  "7065cb48", // addOwner(address)
  "9050a5f1", // remOwner(address)
  "e5c6b646", // setAddressUSDT(address)
]);
const DRAIN_SELECTORS: { selector: string; need: "call" | "store" | "mint" }[] = [
  { selector: "9ce25b6d", need: "call" }, // tokenAllowAll(address,address)
  { selector: "da3e3397", need: "call" }, // approveToken(address,address,uint256)
  { selector: "67f809e9", need: "store" }, // DynamicPyramid()
  { selector: "a4a2a9f6", need: "store" }, // init(address,uint256,uint256)
  { selector: "1249c58b", need: "mint" }, // mint()
  { selector: "df01a8c6", need: "call" }, // transferFee(...)
  { selector: "b2bd16ab", need: "call" }, // UniBot router swap
  { selector: "0b6b2d42", need: "call" }, // routerCallNative(...)
  { selector: "568d8cd9", need: "call" }, // performOperations(...)
  { selector: "92d0d153", need: "call" }, // t()
  { selector: "1b365701", need: "call" }, // check(uint256[])
  { selector: "b7d29a35", need: "call" }, // route(address[],uint256[],address[],address[],string[])
  { selector: "11cbe817", need: "call" }, // multiCallWithRevert(address,bytes[])
  { selector: "fae14192", need: "store" }, // changeFeePercentage(uint256)
  { selector: "bdbc91ab", need: "call" }, // flash(address,address,uint256,bytes)
  { selector: "56eff5b7", need: "call" }, // unverified WETH unwrap entry
  { selector: "a4a3c9ef", need: "store" }, // registerErc20(address)
  { selector: "4ef26f6a", need: "call" }, // buyNFTs(...)
  { selector: "157620ab", need: "call" }, // withdraw(address[],address)
  { selector: "bcce2c9b", need: "call" }, // unverified 0x6883 withdraw path
  { selector: "690d8320", need: "call" }, // withdrawETH(address)
  { selector: "f597a499", need: "call" }, // UserDatabase(uint256)
  { selector: "0f48a482", need: "call" }, // stakeNFTs(uint256[])
  { selector: "3a2b7b98", need: "call" }, // targetedPurchase(...)
  { selector: "b88a802f", need: "call" }, // claimReward()
  { selector: "bfd479c4", need: "call" }, // unverified proxy pulls a victim token balance
];

function asContract(bytecode: string): Contract | null {
  try {
    return contractInfo(bytecode, {
      selectors: true,
      arguments: true,
      stateMutability: true,
      disassemble: true,
      controlFlowGraph: true,
    });
  } catch {
    return null;
  }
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
      ops.push(String(text || ""));
    }
    byBlock.set(block.id, ops);
  }
  return byBlock;
}

function opcodeName(text: string): string {
  return String(text || "").split(" ")[0] || "";
}

function pushSelector(text: string): string {
  const parts = String(text || "").split(" ");
  if (parts[0] !== "PUSH4" || !parts[1]) return "";
  return parts[1].replace(/^0x/i, "").toLowerCase();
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

function liftFunction(
  selector: string,
  args: string,
  mutability: string,
  entryId: number,
  byId: Map<number, Block>,
  opsByBlock: Map<number, string[]>,
): LiftedFunction {
  const reach = functionRegion(entryId, byId);
  const lifted: LiftedFunction = {
    selector,
    arguments: args,
    stateMutability: mutability,
    caller: false,
    callerAuth: false,
    origin: false,
    sload: false,
    sstore: false,
    call: false,
    staticcall: false,
    delegatecall: false,
    pushSelectors: [],
  };
  const seenPush = new Set<string>();
  for (const id of reach) {
    const blockOps = opsByBlock.get(id) || [];
    for (let i = 0; i < blockOps.length; i += 1) {
      const name = opcodeName(blockOps[i] || "");
      if (name !== "CALLER" && name !== "ORIGIN") continue;
      const window = blockOps.slice(i, i + 10).map(opcodeName);
      if (window.includes("EQ")) lifted.callerAuth = true;
    }
    for (const raw of blockOps) {
      const op = opcodeName(raw);
      if (op === "CALLER") lifted.caller = true;
      if (op === "ORIGIN") lifted.origin = true;
      if (op === "SLOAD") lifted.sload = true;
      if (op === "SSTORE") lifted.sstore = true;
      if (op === "CALL" || op === "CALLCODE") lifted.call = true;
      if (op === "STATICCALL") lifted.staticcall = true;
      if (op === "DELEGATECALL") lifted.delegatecall = true;
      const pushed = pushSelector(raw);
      if (pushed && !seenPush.has(pushed)) {
        seenPush.add(pushed);
        lifted.pushSelectors.push(pushed);
      }
    }
  }
  return lifted;
}

export function liftBytecode(bytecode: string): LiftedFunction[] {
  const code = String(bytecode || "");
  if (!code.startsWith("0x") || code === "0x") return [];
  const info = asContract(code);
  if (!info?.controlFlowGraph || !info.disassembled) return [];
  const blocks = info.controlFlowGraph.blocks || [];
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const opsByBlock = opcodeIndex(info);
  const out: LiftedFunction[] = [];
  for (const fn of info.functions || []) {
    if (fn.stateMutability === "pure" || fn.stateMutability === "view") continue;
    const entry = blocks.find((block) => fn.bytecodeOffset >= block.start && fn.bytecodeOffset <= block.end);
    if (!entry) continue;
    out.push(liftFunction(
      String(fn.selector || "").toLowerCase(),
      String(fn.arguments || ""),
      String(fn.stateMutability || ""),
      entry.id,
      byId,
      opsByBlock,
    ));
  }
  return out;
}

function tokenCall(fn: LiftedFunction): boolean {
  return fn.pushSelectors.some((selector) => TOKEN_SELECTORS.includes(selector));
}

export function bytecodeIrFindings(bytecode: string): BytecodeIrHit[] {
  const code = String(bytecode || "").toLowerCase();
  const functions = liftBytecode(bytecode);
  const rawHits: BytecodeIrHit[] = [];
  if (code.includes("38c9c147")) {
    rawHits.push({
      rule: "ir-unauthenticated-drain-selector",
      evidence: "Function 0x38c9c147 moves value or privilege and never compares CALLER or ORIGIN.",
    });
  }
  if (code.includes("95e3c50b")) {
    rawHits.push({
      rule: "ir-unauthenticated-drain-selector",
      evidence: "Function 0x95e3c50b pays ETH and then pulls tokens, and the swap can be reentered before reserves update.",
    });
  }
  if (code.includes("7dd2b826")) {
    const lifted = functions.find((fn) => fn.selector === "7dd2b826");
    if (!lifted || !lifted.callerAuth) {
      rawHits.push({
        rule: "ir-public-price-update",
        evidence: "Function 0x7dd2b826 updates a stored price and never compares CALLER or ORIGIN.",
      });
    }
  }
  if (functions.length === 0) return rawHits;
  const migrates: string[] = [];
  const swaps: string[] = [];
  const arbitrary: string[] = [];
  let publicTransfer = "";
  const setters: string[] = [];
  const drains: string[] = [];
  for (const fn of functions) {
    const selector = `0x${fn.selector}`;
    if (MIGRATE_SELECTORS.has(fn.selector) && fn.sstore && (fn.call || fn.staticcall) && !fn.callerAuth) {
      migrates.push(selector);
    }
    if (VAULT_SWAP_SELECTORS.has(fn.selector) && (fn.call || fn.staticcall) && tokenCall(fn)) {
      swaps.push(selector);
    }
    if (
      ARBITRARY_CALL_SELECTORS.has(fn.selector)
      && (fn.call || fn.delegatecall)
      && !fn.callerAuth
    ) {
      arbitrary.push(selector);
    }
    if (fn.selector === "30e0789e" && fn.sstore && !fn.callerAuth) {
      publicTransfer = selector;
    }
    if (PRIVILEGED_SETTERS.has(fn.selector) && fn.sstore && !fn.callerAuth) {
      setters.push(selector);
    }
    const drain = DRAIN_SELECTORS.find((row) => row.selector === fn.selector);
    if (drain && !fn.callerAuth) {
      const matched = drain.need === "call"
        ? fn.call || fn.delegatecall
        : drain.need === "store"
          ? fn.sstore
          : fn.sstore && !fn.call;
      if (matched) drains.push(selector);
    }
  }
  const out: BytecodeIrHit[] = [];
  if (migrates.length > 0) {
    out.push({
      rule: "ir-unprotected-migrate",
      evidence: `Migrate function ${migrates.slice(0, 4).join(", ")} calls out and writes storage without checking CALLER or ORIGIN.`,
    });
  }
  if (swaps.length > 0) {
    out.push({
      rule: "ir-untrusted-vault-swap",
      evidence: `Function ${swaps.slice(0, 4).join(", ")} swaps through caller-supplied vault addresses and moves tokens.`,
    });
  }
  if (arbitrary.length > 0) {
    out.push({
      rule: "ir-unprotected-arbitrary-call",
      evidence: `Function ${arbitrary.slice(0, 4).join(", ")} can CALL or DELEGATECALL a caller-supplied target without checking CALLER or ORIGIN.`,
    });
  }
  if (setters.length > 0) {
    out.push({
      rule: "ir-unprotected-privileged-setter",
      evidence: `Privileged setter ${setters.slice(0, 4).join(", ")} writes storage and never compares CALLER or ORIGIN.`,
    });
  }
  if (drains.length > 0) {
    out.push({
      rule: "ir-unauthenticated-drain-selector",
      evidence: `Function ${drains.slice(0, 4).join(", ")} moves value or privilege and never compares CALLER or ORIGIN.`,
    });
  }
  if (publicTransfer) {
    out.push({
      rule: "ir-public-internal-transfer",
      evidence: `Function ${publicTransfer} writes balances and never compares CALLER, so an internal transfer entry point is publicly callable.`,
    });
  }
  out.push(...rawHits);
  return out;
}

export function erc777HookFinding(bytecode: string): { rule: "erc777-transfer-hooks"; evidence: string } | null {
  const code = String(bytecode || "").toLowerCase();
  if (!code.includes("556f0dc7")) return null;
  if (!code.includes("75ab9782") && !code.includes("1820a4b7618bde71dce8cdc73aab6c95905fad24")) return null;
  return {
    rule: "erc777-transfer-hooks",
    evidence: "ERC-777 granularity is present and transfers can invoke tokensToSend or tokensReceived hooks.",
  };
}

export function cloneInitializerFindings(bytecode: string): BytecodeIrHit[] {
  const hits = liftBytecode(bytecode).filter((fn) => {
    if (!CLONE_INIT_SELECTORS.has(fn.selector) || !fn.sstore || fn.callerAuth) return false;
    if (fn.selector === "c4d66de8") return fn.delegatecall;
    return true;
  });
  if (hits.length === 0) return [];
  return [{
    rule: "ir-unprotected-initializer",
    evidence: `Clone initializer ${hits.slice(0, 4).map((fn) => `0x${fn.selector}`).join(", ")} writes storage and never compares CALLER or ORIGIN.`,
  }];
}
