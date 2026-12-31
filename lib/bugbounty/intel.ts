/**
 * Additive Bug Bounty intelligence. Notes only.
 * Heat, verdicts, and rank stay with the stored scanner result.
 *
 * ethereum-lists/tokens: https://github.com/ethereum-lists/tokens
 * DefiLlama hacks: https://api.llama.fi/hacks
 * DefiLlama protocols: https://api.llama.fi/protocols
 * Public Ethereum RPC: eth_getCode
 */

import { keccak_256 } from "@noble/hashes/sha3";
import { normalizeAddress } from "@/lib/bugbounty/lists";

function checksumAddress(address: string): string {
  const lower = address.replace(/^0x/, "").toLowerCase();
  const hash = Buffer.from(keccak_256(lower)).toString("hex");
  let out = "0x";
  for (let i = 0; i < lower.length; i += 1) {
    out += Number.parseInt(hash[i] || "0", 16) >= 8 ? lower[i].toUpperCase() : lower[i];
  }
  return out;
}

function selectorOf(signature: string): string {
  return `0x${Buffer.from(keccak_256(signature)).toString("hex").slice(0, 8)}`;
}

const PRIVILEGE_RULES: { test: RegExp; label: string }[] = [
  { test: /^mint$/i, label: "mint" },
  { test: /^pause$/i, label: "pause" },
  { test: /^unpause$/i, label: "unpause" },
  { test: /blacklist/i, label: "blacklist" },
  { test: /^upgradeTo/i, label: "upgrade" },
  { test: /^changeAdmin$/i, label: "change admin" },
  { test: /^transferOwnership$/i, label: "transfer ownership" },
  { test: /^(selfdestruct|destroy|suicide)$/i, label: "selfdestruct" },
];

const SELECTOR_INTERFACES: { id: string; selectors: string[] }[] = [
  { id: "ERC-20", selectors: ["transfer(address,uint256)", "balanceOf(address)", "totalSupply()"] },
  { id: "ERC-721", selectors: ["ownerOf(uint256)", "balanceOf(address)", "safeTransferFrom(address,address,uint256)"] },
  { id: "ERC-1155", selectors: ["safeTransferFrom(address,address,uint256,uint256,bytes)", "balanceOf(address,uint256)"] },
  { id: "ERC-4626", selectors: ["asset()", "deposit(uint256,address)", "redeem(uint256,address,address)"] },
  { id: "ERC-165", selectors: ["supportsInterface(bytes4)"] },
];

export type HackRow = {
  name?: unknown;
  classification?: unknown;
  amount?: unknown;
};

export type ProtocolHit = {
  name: string;
  category: string | null;
};

type Cache<T> = { at: number; value: T };

let hacksCache: Cache<HackRow[]> | null = null;
let protocolsCache: Cache<{ name: string; address: string; category: string | null }[]> | null = null;
const CACHE_MS = 6 * 60 * 60 * 1000;

export function abiFunctionSignatures(abi: unknown): string[] {
  if (!Array.isArray(abi)) return [];
  const out: string[] = [];
  for (const item of abi) {
    if (!item || typeof item !== "object") continue;
    const row = item as { type?: unknown; name?: unknown; inputs?: { type?: unknown }[] };
    if (row.type !== "function" || !row.name) continue;
    const inputs = Array.isArray(row.inputs) ? row.inputs.map((input) => String(input?.type || "")).join(",") : "";
    out.push(`${String(row.name)}(${inputs})`);
  }
  return out;
}

export function privilegeNotes(signatures: string[]): string[] {
  const names = signatures.map((signature) => signature.split("(")[0] || "");
  const found: string[] = [];
  for (const rule of PRIVILEGE_RULES) {
    if (names.some((name) => rule.test.test(name)) && !found.includes(rule.label)) found.push(rule.label);
  }
  return found;
}

export function interfaceNotes(signatures: string[], selectors: string[] = []): string[] {
  const have = new Set([
    ...signatures.map((signature) => signature.toLowerCase()),
    ...selectors.map((selector) => selector.toLowerCase()),
  ]);
  const found: string[] = [];
  for (const row of SELECTOR_INTERFACES) {
    const needed = row.selectors.map((signature) => signature.toLowerCase());
    const selectorNeed = row.selectors.map((signature) => selectorOf(signature).toLowerCase());
    if (needed.every((signature) => have.has(signature)) || selectorNeed.every((selector) => have.has(selector))) {
      found.push(row.id);
    }
  }
  return found;
}

export function selectorsFromBytecode(hex: string): string[] {
  const clean = String(hex || "").replace(/^0x/i, "").toLowerCase();
  if (!clean || clean.length % 2 !== 0 || /[^0-9a-f]/.test(clean)) return [];
  const bytes = Buffer.from(clean, "hex");
  const found: string[] = [];
  for (let i = 0; i < bytes.length; ) {
    const op = bytes[i] || 0;
    if (op === 0x63 && i + 4 < bytes.length) {
      const selector = `0x${bytes.subarray(i + 1, i + 5).toString("hex")}`;
      if (selector !== "0xffffffff" && selector !== "0x00000000" && !found.includes(selector)) found.push(selector);
      i += 5;
      continue;
    }
    if (op >= 0x60 && op <= 0x7f) {
      i += 1 + (op - 0x5f);
      continue;
    }
    i += 1;
  }
  return found;
}

export function matchHacks(names: string[], rows: HackRow[]): string[] {
  const needles = names
    .map((name) => name.trim())
    .filter((name) => name.length >= 4);
  if (!needles.length || !Array.isArray(rows)) return [];
  const hits: string[] = [];
  for (const row of rows) {
    const hackName = String(row.name || "").trim();
    if (!hackName) continue;
    const hay = hackName.toLowerCase();
    const matched = needles.some((needle) => {
      const escaped = needle.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(hay);
    });
    if (!matched) continue;
    const klass = String(row.classification || "").trim();
    const amount = Number(row.amount);
    const money = Number.isFinite(amount) && amount > 0 ? `$${Math.round(amount).toLocaleString("en-US")}` : "";
    const note = [hackName, klass, money].filter(Boolean).join(" · ");
    if (!hits.includes(note)) hits.push(note);
    if (hits.length >= 3) break;
  }
  return hits;
}

export function tokenNote(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const row = body as {
    symbol?: unknown;
    name?: unknown;
    decimals?: unknown;
    website?: unknown;
    redFlags?: unknown;
    red_flags?: unknown;
  };
  const symbol = String(row.symbol || "").trim();
  const name = String(row.name || "").trim();
  const decimals = Number(row.decimals);
  const website = String(row.website || "").trim();
  const flags = Array.isArray(row.redFlags) ? row.redFlags : Array.isArray(row.red_flags) ? row.red_flags : [];
  const flagText = flags
    .map((flag) => {
      if (!flag || typeof flag !== "object") return "";
      const item = flag as { type?: unknown; comment?: unknown };
      return [item.type, item.comment].map((part) => String(part || "").trim()).filter(Boolean).join(": ");
    })
    .filter(Boolean)
    .slice(0, 2)
    .join("; ");
  const parts = [
    symbol || name,
    name && name !== symbol ? name : "",
    Number.isFinite(decimals) ? `${decimals} decimals` : "",
    website,
    flagText ? `red flag: ${flagText}` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export function deploymentNote(value: unknown): string | null {
  if (!value || typeof value !== "object") return null;
  const row = value as { deployer?: unknown; blockNumber?: unknown; transactionHash?: unknown };
  const deployer = normalizeAddress(row.deployer);
  const block = String(row.blockNumber || "").trim();
  const tx = String(row.transactionHash || "").trim();
  const parts = [
    deployer ? `deployer ${deployer}` : "",
    block ? `block ${block}` : "",
    tx ? tx.slice(0, 10) : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export function compilerNote(compilation: unknown): string | null {
  if (!compilation || typeof compilation !== "object") return null;
  const row = compilation as {
    compiler?: unknown;
    name?: unknown;
    compilerVersion?: unknown;
    compilerSettings?: { optimizer?: { enabled?: unknown } };
  };
  const compiler = String(row.compiler || "").trim();
  const version = String(row.compilerVersion || "").trim();
  const contract = String(row.name || "").trim();
  const optimizer = row.compilerSettings?.optimizer?.enabled;
  const parts = [
    [compiler, version].filter(Boolean).join(" "),
    contract,
    optimizer === true ? "optimizer on" : optimizer === false ? "optimizer off" : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

async function cachedJson<T>(url: string, cache: Cache<T> | null, store: (next: Cache<T>) => void, pick: (body: unknown) => T): Promise<T> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) return cache?.value || pick(null);
  const value = pick(await response.json());
  store({ at: Date.now(), value });
  return value;
}

export async function lookupTokenList(address: string): Promise<string | null> {
  try {
    const response = await fetch(
      `https://raw.githubusercontent.com/ethereum-lists/tokens/master/tokens/eth/${checksumAddress(address)}.json`,
      { signal: AbortSignal.timeout(8_000) },
    );
    if (!response.ok) return null;
    return tokenNote(await response.json());
  } catch {
    return null;
  }
}

export async function lookupBytecode(address: string): Promise<{ bytes: number; selectors: string[] } | null> {
  const payload = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "eth_getCode",
    params: [address, "latest"],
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
      const body = (await response.json()) as { result?: unknown };
      const code = String(body.result || "");
      if (!code.startsWith("0x") || code === "0x") return { bytes: 0, selectors: [] };
      return { bytes: (code.length - 2) / 2, selectors: selectorsFromBytecode(code) };
    } catch {
      continue;
    }
  }
  return null;
}

export async function lookupHacks(names: string[]): Promise<string[]> {
  try {
    const rows = await cachedJson(
      "https://api.llama.fi/hacks",
      hacksCache,
      (next) => {
        hacksCache = next;
      },
      (body) => (Array.isArray(body) ? (body as HackRow[]) : []),
    );
    return matchHacks(names, rows);
  } catch {
    return [];
  }
}

export async function lookupProtocol(address: string): Promise<ProtocolHit[]> {
  try {
    const rows = await cachedJson(
      "https://api.llama.fi/protocols",
      protocolsCache,
      (next) => {
        protocolsCache = next;
      },
      (body) => {
        if (!Array.isArray(body)) return [];
        return body
          .map((row) => {
            const item = row as { name?: unknown; address?: unknown; category?: unknown };
            const found = String(item.address || "").toLowerCase();
            const match = found.includes(":") ? found.split(":").pop() || "" : found;
            return {
              name: String(item.name || "").trim(),
              address: normalizeAddress(match),
              category: String(item.category || "").trim() || null,
            };
          })
          .filter((row) => row.name && row.address);
      },
    );
    return rows.filter((row) => row.address === address).map((row) => ({ name: row.name, category: row.category }));
  } catch {
    return [];
  }
}
