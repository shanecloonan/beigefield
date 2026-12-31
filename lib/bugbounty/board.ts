/**
 * Aggregate Bug Bounty desk stats and the heat leaderboard.
 * One finished scan per address. A blend decision outranks a later lane-a row.
 * Proven Yes sorts ahead of heat. A stored core surface can raise No to Maybe.
 */

import { classifyOutcome, normalizeAddress } from "@/lib/bugbounty/lists";
import { DEFAULT_CHAIN, normalizeChain } from "@/lib/bugbounty/chain-filters";
import { corePromotes, type CoreFinding } from "@/lib/bugbounty/core";

export { CHAIN_FILTERS, DEFAULT_CHAIN, normalizeChain } from "@/lib/bugbounty/chain-filters";

export const LEADERBOARD_LIMIT = 100;
/** A high-heat contract is stale when its latest scan is older than this. */
export const STALE_AFTER_MS = 14 * 24 * 60 * 60 * 1000;
export const STALE_MIN_HEAT = 1;

export type BlendVerdict = "yes" | "maybe" | "no" | "other";

export type BlendRunLike = {
  id?: unknown;
  address?: unknown;
  heat?: unknown;
  blend_heat?: unknown;
  blend_bucket?: unknown;
  bucket?: unknown;
  funds_usd?: unknown;
  tvl_usd?: unknown;
  money_at_risk_usd?: unknown;
  contract_name?: unknown;
  created_at?: unknown;
  status?: unknown;
  heat_breakdown?: unknown;
  notes?: unknown;
  drop_reason?: unknown;
  chain?: unknown;
  discovery_source?: unknown;
  list_id?: unknown;
  funds_checked_at?: unknown;
  kind?: unknown;
  proven_caller_profit?: unknown;
  known_safe?: unknown;
  evidence_only?: unknown;
  blend_receipt?: unknown;
  drain_probability?: unknown;
  bug_classes?: unknown;
  agreement_score?: unknown;
  engines_agreeing?: unknown;
};

/** The desk has two scan origins: a named list, or the automatic run. */
export type ScanOrigin = "Auto scan" | "Manual list";

export function scanOrigin(row: { discovery_source?: unknown; list_id?: unknown }): ScanOrigin {
  const source = String(row.discovery_source || "").trim().toLowerCase();
  const listId = String(row.list_id || "").trim();
  if (source === "master_list" || source === "bug-bounty" || listId) return "Manual list";
  return "Auto scan";
}

export type Liveness = "live" | "dead" | "already-exploited";

export type LeaderRow = {
  address: string;
  chain: string;
  heat: number;
  bucket: string;
  verdict: BlendVerdict;
  label: string;
  funds_usd: number | null;
  contract_name: string | null;
  scanned_at: string | null;
  liveness: Liveness;
  peak_heat: number;
  /** The peak before a rescore withdrew a false stamp. Null when no rescore rewrote it. */
  original_peak: number | null;
  history_count: number;
  stale: boolean;
  score_state: "" | "provisional" | "final";
  pending_stages: string[];
  /** Display labels from the heat breakdown. Empty when the scan stored none. */
  evidence_tags: string[];
  /** Draft triage. Empty when the scan stored none. */
  disclosure_status: "" | "unreviewed" | "reviewing" | "fp" | "credible";
  origin: ScanOrigin;
  /** Display-only notes. They do not change heat, the bucket, or the rank. */
  review_notes: string[];
  /** Stored bug classes. Display only. */
  bug_classes: string[];
  /** Engine agreement on the stored finding. Display only. */
  agreement_score: number | null;
  engines_agreeing: string[];
  finding_rule: string | null;
};

export type BlendBoard = {
  chain: string;
  scanned: number;
  totals: Record<BlendVerdict, number>;
  leaderboard: LeaderRow[];
  flagged: LeaderRow[];
  requeue: LeaderRow[];
};

const FINISHED = new Set(["", "done", "dropped", "gated"]);
const VERDICT_LABEL: Record<Exclude<BlendVerdict, "other">, string> = {
  yes: "Yes",
  maybe: "Maybe",
  no: "No",
};

function numberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** A row with no chain is an Ethereum row. That keeps today's totals stable. */
export function chainOf(row: BlendRunLike): string {
  return normalizeChain(row.chain);
}

function storedCoreFindings(row: BlendRunLike): CoreFinding[] {
  const receipt = receiptOf(row);
  const raw = receipt?.bugbounty_core;
  const fromReceipt = Array.isArray(raw) ? raw : [];
  const fromFindings = receiptFindings(row).filter((finding) => String(finding.kind || "") === "core-surface");
  const rows = [...fromReceipt, ...fromFindings];
  const out: CoreFinding[] = [];
  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const rule = String((item as { rule?: unknown }).rule || "").trim();
    if (!rule) continue;
    out.push({
      engine: "bugbounty-core",
      kind: "core-surface",
      rule,
      label: "Bug Bounty Potential",
      evidence: String((item as { evidence?: unknown }).evidence || rule),
    });
  }
  const breakdown = breakdownOfSafe(row);
  const rules = Array.isArray(breakdown?.bugbounty_core) ? breakdown?.bugbounty_core : [];
  for (const rule of rules) {
    const text = String(rule || "").trim();
    if (text) {
      out.push({
        engine: "bugbounty-core",
        kind: "core-surface",
        rule: text,
        label: "Bug Bounty Potential",
        evidence: text,
      });
    }
  }
  return out;
}

function breakdownOfSafe(row: BlendRunLike): Record<string, unknown> | null {
  const raw = row.heat_breakdown;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) return raw as Record<string, unknown>;
  const receipt = receiptOf(row)?.heat_breakdown;
  return receipt && typeof receipt === "object" ? (receipt as Record<string, unknown>) : null;
}

function storedCorePromote(row: BlendRunLike): boolean {
  if (row.known_safe === true || breakdownOfSafe(row)?.known_safe === true) return false;
  if (hasDrainProof(row)) return false;
  if (corePromotes(storedCoreFindings(row))) return true;
  const breakdown = breakdownOfSafe(row);
  const funds = fundsOf(row);
  if (funds == null || funds <= 0) return false;
  const surface = Number(breakdown?.surface_evidence || 0) > 0
    || breakdown?.bytecode_surface === true
    || Number(breakdown?.unprotected_evidence || 0) > 0;
  return surface;
}

export function heatOf(row: BlendRunLike): number {
  const values = [numberOrNull(row.blend_heat), numberOrNull(row.heat)].filter(
    (n): n is number => n != null,
  );
  const stored = values.length ? Math.max(...values) : 0;
  if (storedCorePromote(row) && stored < 2) return 2;
  return stored;
}

export function fundsOf(row: BlendRunLike): number | null {
  for (const value of [row.funds_usd, row.money_at_risk_usd, row.tvl_usd]) {
    const n = numberOrNull(value);
    if (n != null) return n;
  }
  return null;
}

function receiptOf(row: BlendRunLike): Record<string, unknown> | null {
  const raw = row.blend_receipt;
  if (!raw) return null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return typeof raw === "object" ? (raw as Record<string, unknown>) : null;
}

function storedBucket(row: BlendRunLike): string {
  const direct = String(row.blend_bucket || "").trim().toLowerCase();
  if (direct) return direct;
  const receipt = receiptOf(row);
  return String(receipt?.bucket || "").trim().toLowerCase();
}

/** A blend decision stays the desk verdict. A later lane-a row does not replace it. */
export function isBlendDecision(row: BlendRunLike): boolean {
  const kind = String(row.kind || "").trim().toLowerCase();
  if (kind === "blend") return true;
  return Boolean(storedBucket(row));
}

function receiptFindings(row: BlendRunLike): Record<string, unknown>[] {
  const findings = receiptOf(row)?.findings;
  if (!Array.isArray(findings)) return [];
  return findings.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object");
}

function hasDrainProof(row: BlendRunLike): boolean {
  if (row.proven_caller_profit === true) return true;
  return receiptFindings(row).some((finding) => String(finding.kind || "") === "drain-proof");
}

function stringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const text = String(item || "").trim();
    if (text && !out.includes(text)) out.push(text);
  }
  return out;
}

function topFinding(row: BlendRunLike): Record<string, unknown> | null {
  const findings = receiptFindings(row);
  return findings.find((finding) => String(finding.kind || "") === "drain-proof") || findings[0] || null;
}

/** Receipt details the desk can show. They do not change the verdict or the rank. */
export function receiptDetails(row: BlendRunLike): {
  bug_classes: string[];
  agreement_score: number | null;
  engines_agreeing: string[];
  finding_rule: string | null;
} {
  const receipt = receiptOf(row);
  const finding = topFinding(row);
  const agreement = Number(row.agreement_score ?? finding?.agreement_score);
  const classes = stringList(row.bug_classes).length ? stringList(row.bug_classes) : stringList(receipt?.bug_classes);
  const engines = stringList(row.engines_agreeing).length
    ? stringList(row.engines_agreeing)
    : stringList(finding?.engines_agreeing);
  const rule = String(finding?.rule || "").trim();
  return {
    bug_classes: classes,
    agreement_score: Number.isFinite(agreement) ? agreement : null,
    engines_agreeing: engines,
    finding_rule: rule || null,
  };
}

/** Desk bucket, in the page's words. Blend's drain-found is Yes. */
export function verdictOf(row: BlendRunLike): { bucket: string; verdict: BlendVerdict; label: string } {
  const raw = storedBucket(row);
  if (raw === "drain-found" || raw === "drain" || raw === "yes") {
    return { bucket: "drain-found", verdict: "yes", label: VERDICT_LABEL.yes };
  }
  if (raw === "maybe") return { bucket: "maybe", verdict: "maybe", label: VERDICT_LABEL.maybe };
  if (raw === "no") {
    if (storedCorePromote(row)) return { bucket: "maybe", verdict: "maybe", label: VERDICT_LABEL.maybe };
    return { bucket: "no", verdict: "no", label: VERDICT_LABEL.no };
  }
  const outcome = classifyOutcome({
    heat: heatOf(row),
    heat_breakdown: breakdownOf(row),
    notes: row.notes,
    drop_reason: row.drop_reason,
  });
  if (outcome === "drain") return { bucket: "drain-found", verdict: "yes", label: VERDICT_LABEL.yes };
  if (outcome === "maybe") return { bucket: "maybe", verdict: "maybe", label: VERDICT_LABEL.maybe };
  if (outcome === "no") return { bucket: "no", verdict: "no", label: VERDICT_LABEL.no };
  const bucket = raw || String(row.bucket || "").trim() || "other";
  return { bucket, verdict: "other", label: bucket };
}

function finished(row: BlendRunLike): boolean {
  return FINISHED.has(String(row.status || "").trim().toLowerCase());
}

function breakdownOf(row: BlendRunLike): Record<string, unknown> | null {
  const raw = row.heat_breakdown;
  if (!raw || (typeof raw === "object" && !Array.isArray(raw) && Object.keys(raw as object).length === 0)) {
    const receiptBreakdown = receiptOf(row)?.heat_breakdown;
    if (receiptBreakdown && typeof receiptBreakdown === "object") return receiptBreakdown as Record<string, unknown>;
    if (!raw) return null;
  }
  if (!raw) return null;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return typeof raw === "object" ? (raw as Record<string, unknown>) : null;
}

/** Trace evidence that the contract already paid an EOA and then collapsed. */
export function livenessOf(row: BlendRunLike): Liveness {
  const block = breakdownOf(row)?.liveness;
  const status =
    block && typeof block === "object" ? String((block as { status?: unknown }).status || "") : "";
  if (status === "dead" || status === "already-exploited") return status;
  return "live";
}

function scoreOf(row: BlendRunLike): { state: "" | "provisional" | "final"; pending: string[] } {
  const raw = breakdownOf(row);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { state: "", pending: [] };
  const record = raw as { score_state?: unknown; pending_stages?: unknown };
  const state = record.score_state === "provisional" || record.score_state === "final" ? record.score_state : "";
  const pending = Array.isArray(record.pending_stages)
    ? record.pending_stages.map((name) => String(name || "")).filter(Boolean)
    : [];
  return { state, pending };
}

/** Draft triage stored on a scan. Unknown values stay blank. */
export function disclosureStatus(
  breakdown: Record<string, unknown> | null,
): "" | "unreviewed" | "reviewing" | "fp" | "credible" {
  const raw = String(breakdown?.disclosure_status || "").trim().toLowerCase();
  if (raw === "unreviewed" || raw === "reviewing" || raw === "fp" || raw === "credible") return raw;
  return "";
}

/** Labels the board can show. Points stay in the breakdown; this list is display only. */
export function evidenceTags(breakdown: Record<string, unknown> | null): string[] {
  if (!breakdown) return [];
  const amount = (key: string) => {
    const value = Number(breakdown[key]);
    return Number.isFinite(value) ? value : 0;
  };
  const flagged = (key: string) => breakdown[key] === true || amount(key) > 0;
  const tags: string[] = [];
  if (amount("invariants_failed") > 0) tags.push("invariant");
  if (flagged("sequence")) tags.push("sequence");
  if (flagged("oracle")) tags.push("oracle");
  if (amount("static_evidence") > 0) tags.push("static");
  if (amount("corpus_evidence") > 0) tags.push("corpus");
  if (amount("clone_evidence") > 0) tags.push("clone");
  if (amount("surface_evidence") > 0 || flagged("bytecode_surface")) tags.push("surface");
  if (flagged("storage_layout")) tags.push("layout");
  if (flagged("source_metadata")) tags.push("metadata");
  if (flagged("erc4626_suite")) tags.push("erc4626");
  if (flagged("crytic_properties")) tags.push("properties");
  if (flagged("weird_tokens")) tags.push("weird");
  if (flagged("decompile_triage")) tags.push("decompile");
  if (amount("certora_evidence") > 0 || flagged("certora")) tags.push("certora");
  if (flagged("hevm")) tags.push("hevm");
  if (flagged("wake")) tags.push("wake");
  if (flagged("pyrometer")) tags.push("pyrometer");
  if (amount("smt_evidence") > 0 || flagged("smt")) tags.push("smt");
  if (amount("upgrade_evidence") > 0 || flagged("upgrade")) tags.push("upgrade");
  if (amount("unprotected_evidence") > 0) tags.push("unprotected");
  if (amount("proxy_evidence") > 0) tags.push("proxy");
  if (amount("fresh_evidence") > 0) tags.push("fresh");
  if (amount("eoa_admin") > 0) tags.push("admin");
  if (flagged("specs")) tags.push("specs");
  if (flagged("replay")) tags.push("replay");
  if (flagged("shaped")) tags.push("shaped");
  if (flagged("flow") || amount("flow_score") > 0) tags.push("flow");
  if (flagged("system")) tags.push("system");
  if (flagged("fuzz_corpus")) tags.push("fuzz-corpus");
  if (flagged("disclosure") || disclosureStatus(breakdown)) tags.push("disclosure");
  if (flagged("archive")) tags.push("archive");
  return tags;
}

function amountOf(breakdown: Record<string, unknown> | null, key: string): number {
  const value = Number(breakdown?.[key]);
  return Number.isFinite(value) ? value : 0;
}

function implementationInit(breakdown: Record<string, unknown> | null): boolean {
  const admin = breakdown?.admin;
  if (!admin || typeof admin !== "object") return false;
  const confirmed = (admin as { confirmed?: unknown }).confirmed;
  if (!Array.isArray(confirmed)) return false;
  return confirmed.some((item) => {
    if (!item || typeof item !== "object") return false;
    const row = item as { id?: unknown; evidence?: unknown };
    return String(row.id || "") === "admin-uninit-impl" && /selector dispatched/i.test(String(row.evidence || ""));
  });
}

function fundsChecked(row: BlendRunLike): boolean {
  if (row.funds_checked_at) return true;
  return fundsOf(row) != null;
}

/** Notes for the desk. Stored heat and the scanner bucket stay as they are. */
export function reviewNotes(row: BlendRunLike, verdict: BlendVerdict, heat: number): string[] {
  const breakdown = breakdownOf(row);
  const notes: string[] = [];
  if (verdict === "maybe" && heat === 0 && breakdown?.rescore === "evidence-read") {
    notes.push("evidence withdrawn");
  }
  if (amountOf(breakdown, "eoa_admin") > 0) notes.push("saved admin points");
  if (implementationInit(breakdown)) notes.push("implementation init");
  const fuzz = breakdown?.fuzz;
  if (fuzz && typeof fuzz === "object" && String((fuzz as { status?: unknown }).status || "") === "failed") {
    notes.push("fuzz failed");
  }
  if (row.known_safe === true || breakdown?.known_safe === true) notes.push("known safe");
  if (hasDrainProof(row) && verdict !== "yes") notes.push("caller profit gated");
  const gate = String(breakdown?.gate_reason || "");
  if (/no value held/i.test(gate)) notes.push("no value held");
  if (!fundsChecked(row)) notes.push("funds unchecked");
  return notes;
}

function toRow(address: string, row: BlendRunLike): LeaderRow {
  const decision = verdictOf(row);
  const name = String(row.contract_name || "").trim();
  const score = scoreOf(row);
  return {
    address,
    chain: chainOf(row),
    heat: heatOf(row),
    bucket: decision.bucket,
    verdict: decision.verdict,
    label: decision.label,
    funds_usd: fundsOf(row),
    contract_name: name || null,
    scanned_at: row.created_at ? String(row.created_at) : null,
    liveness: livenessOf(row),
    peak_heat: heatOf(row),
    history_count: 1,
    stale: false,
    score_state: score.state,
    pending_stages: score.pending,
    original_peak: null,
    evidence_tags: evidenceTags(breakdownOf(row)),
    disclosure_status: disclosureStatus(breakdownOf(row)),
    origin: scanOrigin(row),
    review_notes: reviewNotes(row, decision.verdict, heatOf(row)),
    ...receiptDetails(row),
  };
}

function auditPeak(row: BlendRunLike): number | null {
  const breakdown = breakdownOf(row);
  if (!breakdown) return null;
  return numberOrNull(breakdown.original_peak);
}

/** A rescore stores the recomputed all-time peak. Raw heat on that row is not a second peak. */
function contributedHeat(row: BlendRunLike): number {
  const breakdown = breakdownOf(row);
  if (breakdown && breakdown.rescore === "evidence-read") {
    const recomputed = numberOrNull(breakdown.peak_heat);
    if (recomputed != null) return recomputed;
  }
  return heatOf(row);
}

function scannedAt(row: LeaderRow): number {
  const parsed = Date.parse(row.scanned_at || "");
  return Number.isFinite(parsed) ? parsed : 0;
}

/** The newest finished scan wins. Heat is that scan's heat, not the historical max. */
function newer(next: LeaderRow, prev: LeaderRow): boolean {
  const nextAt = scannedAt(next);
  const prevAt = scannedAt(prev);
  if (nextAt !== prevAt) return nextAt > prevAt;
  return next.heat > prev.heat;
}

function observationKey(chain: string, address: string, row: BlendRunLike): string {
  return [
    chain,
    address,
    String(row.created_at || ""),
    String(row.heat ?? ""),
    String(row.blend_heat ?? ""),
    String(row.status || ""),
    String(row.blend_bucket || ""),
    String(row.bucket || ""),
  ].join("|");
}

/** Unique finished contracts, ranked by all-time heat. Age does not remove a row. */
export function summarizeBlendRuns(
  rows: BlendRunLike[],
  limit = LEADERBOARD_LIMIT,
  now = Date.now(),
  chain = DEFAULT_CHAIN,
): BlendBoard {
  const selected = normalizeChain(chain);
  const best = new Map<string, {
    latest: LeaderRow;
    peak: number;
    count: number;
    original: number | null;
    blend: boolean;
    funds: number | null;
    fundsAt: number;
    name: string | null;
    liveness: Liveness;
    livenessAt: number;
  }>();
  const seen = new Set<string>();
  for (const row of rows) {
    if (!finished(row)) continue;
    const rowChain = chainOf(row);
    if (selected !== "all" && rowChain !== selected) continue;
    const address = rowChain === "ethereum" ? normalizeAddress(row.address) : String(row.address || "").trim();
    if (!address) continue;
    const mark = observationKey(rowChain, address, row);
    if (seen.has(mark)) continue;
    seen.add(mark);
    const next = toRow(address, row);
    next.chain = rowChain;
    const key = `${rowChain}:${address}`;
    const prev = best.get(key);
    const contributed = contributedHeat(row);
    const audit = auditPeak(row);
    const blend = isBlendDecision(row);
    const funds = fundsOf(row);
    const at = scannedAt(next);
    const live = livenessOf(row);
    if (!prev) {
      best.set(key, {
        latest: next,
        peak: contributed,
        count: 1,
        original: audit,
        blend,
        funds,
        fundsAt: funds != null ? at : 0,
        name: next.contract_name,
        liveness: live,
        livenessAt: live !== "live" ? at : 0,
      });
      continue;
    }
    prev.peak = Math.max(prev.peak, contributed);
    if (audit != null) prev.original = prev.original == null ? audit : Math.max(prev.original, audit);
    prev.count += 1;
    if (funds != null && at >= prev.fundsAt) {
      prev.funds = funds;
      prev.fundsAt = at;
    }
    if (!prev.name && next.contract_name) prev.name = next.contract_name;
    if (next.contract_name && blend) prev.name = next.contract_name;
    if (live !== "live" && at >= prev.livenessAt) {
      prev.liveness = live;
      prev.livenessAt = at;
    }
    const take = blend && !prev.blend ? true : blend === prev.blend && newer(next, prev.latest);
    if (take) {
      prev.latest = next;
      prev.blend = blend;
    }
  }
  const ranked = [...best.values()].map((acc) => {
    const age = acc.latest.scanned_at ? now - scannedAt(acc.latest) : Number.POSITIVE_INFINITY;
    const stale =
      acc.liveness === "live" && acc.peak >= STALE_MIN_HEAT && age >= STALE_AFTER_MS;
    return {
      ...acc.latest,
      contract_name: acc.latest.contract_name || acc.name,
      funds_usd: acc.funds ?? acc.latest.funds_usd,
      liveness: acc.liveness,
      peak_heat: acc.peak,
      original_peak: acc.original,
      history_count: acc.count,
      stale,
    };
  });
  ranked.sort((a, b) => {
    const proof = Number(b.verdict === "yes") - Number(a.verdict === "yes");
    if (proof !== 0) return proof;
    if (b.peak_heat !== a.peak_heat) return b.peak_heat - a.peak_heat;
    const funds = (b.funds_usd ?? -1) - (a.funds_usd ?? -1);
    if (funds !== 0) return funds;
    return a.address.localeCompare(b.address);
  });
  const totals: Record<BlendVerdict, number> = { yes: 0, maybe: 0, no: 0, other: 0 };
  for (const row of ranked) totals[row.verdict] += 1;
  const cap = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : LEADERBOARD_LIMIT;
  const flagged = ranked.filter((row) => row.liveness !== "live");
  const requeue = ranked.filter((row) => row.stale);
  return {
    chain: selected,
    scanned: ranked.length,
    totals,
    leaderboard: ranked.slice(0, cap),
    flagged: flagged.slice(0, cap),
    requeue,
  };
}
