/**
 * Read-only execution and economic checks for /bugbounty.
 * Uses eth_call and eth_getStorageAt against public RPC. Never signs or
 * sends a transaction, and never invents keys.
 */

import { contractInfo } from "evmole";

export type ExecuteHit = {
  rule:
    | "exec-open-initialize"
    | "exec-open-migrate"
    | "econ-empty-market-cash"
    | "econ-share-accounting-gap"
    | "econ-unbacked-assets";
  evidence: string;
};

const RPCS = ["https://ethereum.publicnode.com", "https://cloudflare-eth.com"];
const PROBE_FROM = "0x00000000000000000000000000000000b0b0b0b0";

const INIT_PROBES: [string, string][] = [
  ["8129fc1c", "0x8129fc1c"],
  ["c4d66de8", `0xc4d66de8${"0".repeat(24)}0000000000000000000000000000000000000001`],
  ["e1c7392a", "0xe1c7392a"],
  ["19ab453c", `0x19ab453c${"0".repeat(24)}0000000000000000000000000000000000000001`],
  ["b2b45df5", `0xb2b45df5${"0".repeat(24)}0000000000000000000000000000000000000001${"0".repeat(62)}60${"0".repeat(62)}a0${"0".repeat(64)}${"0".repeat(64)}`],
  ["84304ad7", `0x84304ad7${"0".repeat(64)}${"0".repeat(62)}80${"0".repeat(62)}a0${"0".repeat(24)}0000000000000000000000000000000000000001${"0".repeat(64)}${"0".repeat(64)}`],
];

async function rpcCall(method: string, params: unknown[]): Promise<string> {
  const payload = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params });
  for (const rpc of RPCS) {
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

async function rpcProbe(to: string, data: string): Promise<boolean> {
  const payload = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "eth_call",
    params: [{ from: PROBE_FROM, to, data }, "latest"],
  });
  for (const rpc of RPCS) {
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
        if (body.error.code === 3 || /revert/i.test(message)) return false;
        continue;
      }
      if (String(body.result || "").startsWith("0x")) return true;
    } catch {
      continue;
    }
  }
  return false;
}

function selectorSet(bytecode: string): Set<string> {
  try {
    const info = contractInfo(bytecode, { selectors: true });
    return new Set((info.functions || []).map((fn) => String(fn.selector || "").toLowerCase()));
  } catch {
    return new Set();
  }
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

function abiAddress(word: string): string {
  const hex = word.replace(/^0x/i, "");
  if (hex.length !== 64 || !/^0{24}[0-9a-fA-F]{40}$/.test(hex)) return "";
  const address = `0x${hex.slice(-40)}`.toLowerCase();
  return address === "0x0000000000000000000000000000000000000000" ? "" : address;
}

export function emptyMarketFinding(input: { supply: bigint; cash: bigint }): ExecuteHit | null {
  if (input.supply === 0n && input.cash > 0n) {
    return {
      rule: "econ-empty-market-cash",
      evidence: "The lending market has cash and no supply, so the exchange rate can be donated into.",
    };
  }
  return null;
}

export function shareAccountingFinding(input: { supply: bigint; assets: bigint; converted: bigint }): ExecuteHit | null {
  if (input.supply === 0n) return null;
  if (input.assets === 0n) return null;
  const gap = input.converted > input.assets ? input.converted - input.assets : input.assets - input.converted;
  if (gap * 100n > input.assets) {
    return {
      rule: "econ-share-accounting-gap",
      evidence: "convertToAssets(totalSupply) disagrees with totalAssets by more than one percent.",
    };
  }
  return null;
}

export function unbackedAssetsFinding(input: { assets: bigint; balance: bigint }): ExecuteHit | null {
  if (input.assets > 0n && input.balance * 2n < input.assets) {
    return {
      rule: "econ-unbacked-assets",
      evidence: "totalAssets is more than twice the vault's underlying token balance.",
    };
  }
  return null;
}

async function openInitFindings(address: string, selectors: Set<string>): Promise<ExecuteHit[]> {
  for (const [selector, data] of INIT_PROBES) {
    if (!selectors.has(selector)) continue;
    if (await rpcProbe(address, data)) {
      return [{
        rule: "exec-open-initialize",
        evidence: `Initializer 0x${selector} succeeded for an unprivileged eth_call.`,
      }];
    }
  }
  return [];
}

async function openMigrateFindings(address: string, selectors: Set<string>): Promise<ExecuteHit[]> {
  if (!selectors.has("bdcd9c80")) return [];
  const data = `0xbdcd9c80${"0".repeat(24)}0000000000000000000000000000000000000001${"0".repeat(64)}`;
  if (await rpcProbe(address, data)) {
    return [{
      rule: "exec-open-migrate",
      evidence: "migrateStake(address,uint256) succeeded for an unprivileged eth_call.",
    }];
  }
  return [];
}

async function economicFindings(address: string, selectors: Set<string>): Promise<ExecuteHit[]> {
  const out: ExecuteHit[] = [];
  if (selectors.has("18160ddd") && selectors.has("3b1d21a2") && selectors.has("182df0f5")) {
    const supply = wordUint(await rpcCall("eth_call", [{ to: address, data: "0x18160ddd" }, "latest"]));
    const cash = wordUint(await rpcCall("eth_call", [{ to: address, data: "0x3b1d21a2" }, "latest"]));
    if (supply !== null && cash !== null) {
      const hit = emptyMarketFinding({ supply, cash });
      if (hit) out.push(hit);
    }
  }
  const vault = ["38d52e0f", "01e1d114", "18160ddd", "07a2d13a"].every((selector) => selectors.has(selector));
  if (vault) {
    const supply = wordUint(await rpcCall("eth_call", [{ to: address, data: "0x18160ddd" }, "latest"]));
    const assets = wordUint(await rpcCall("eth_call", [{ to: address, data: "0x01e1d114" }, "latest"]));
    if (supply !== null && assets !== null && supply > 0n) {
      const converted = wordUint(await rpcCall("eth_call", [{
        to: address,
        data: `0x07a2d13a${supply.toString(16).padStart(64, "0")}`,
      }, "latest"]));
      if (converted !== null) {
        const gap = shareAccountingFinding({ supply, assets, converted });
        if (gap) out.push(gap);
      }
      const asset = abiAddress(await rpcCall("eth_call", [{ to: address, data: "0x38d52e0f" }, "latest"]));
      if (asset) {
        const balance = wordUint(await rpcCall("eth_call", [{
          to: asset,
          data: `0x70a08231${address.replace(/^0x/i, "").toLowerCase().padStart(64, "0")}`,
        }, "latest"]));
        if (balance !== null) {
          const unbacked = unbackedAssetsFinding({ assets, balance });
          if (unbacked) out.push(unbacked);
        }
      }
    }
  }
  return out;
}

export async function executionFindings(address: string, bytecode: string, extraBytecode = ""): Promise<ExecuteHit[]> {
  const selectors = selectorSet(bytecode);
  for (const selector of selectorSet(extraBytecode)) selectors.add(selector);
  if (selectors.size === 0) return [];
  const out: ExecuteHit[] = [];
  out.push(...await openInitFindings(address, selectors));
  out.push(...await openMigrateFindings(address, selectors));
  out.push(...await economicFindings(address, selectors));
  return out;
}
