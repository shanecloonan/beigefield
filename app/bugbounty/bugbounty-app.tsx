"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CHAIN_FILTERS } from "@/lib/bugbounty/chain-filters";
import { groupByEngineRule } from "@/lib/bugbounty/groups";
import {
  isBountySpreadsheetFilename,
  parseBountySpreadsheet,
} from "@/lib/bugbounty/bounty-spreadsheet";

const BOUNTY_ACCEPT = ".xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";

const SCAN_SOURCE = "public.test_scan_runs";
const SCAN_STAGES = [
  { id: "intake", label: "Intake" },
  { id: "facts", label: "Facts" },
  { id: "trace-seeds", label: "Trace" },
  { id: "storage-fidelity", label: "Storage" },
  { id: "liveness", label: "Live" },
  { id: "spec", label: "Spec" },
  { id: "symbolic", label: "Symbolic" },
  { id: "engine-medusa", label: "Medusa" },
  { id: "engine-echidna", label: "Echidna" },
  { id: "engine-ityfuzz", label: "Ityfuzz" },
  { id: "engine-halmos", label: "Halmos" },
  { id: "fusion", label: "Fusion" },
];

function scanProgress(stages: { stage: string; status: string }[] | undefined): number {
  const done = new Set((stages || []).map((row) => row.stage));
  const hit = SCAN_STAGES.filter((stage) => done.has(stage.id)).length;
  return Math.round((hit / SCAN_STAGES.length) * 100);
}
type EngineRow = { engine: string; status: string; note?: string; version_pin?: string };
type Finding = {
  id: string;
  rule: string;
  title: string;
  kind: string;
  label: string;
  severity: string;
  agreement_score: number;
  agreement_count: number;
  engines_agreeing: string[];
  caller_profit_delta: number;
  heat_contribution: number;
  evidence: string;
  engine: string;
  incentive?: { who_benefits?: string; what_breaks?: string } | null;
};

type Board = {
  connected: boolean;
  complete: boolean;
  truncated: boolean;
  chain?: string;
  source?: string;
  tableRowCount?: number;
  rowCount?: number;
  scanned: number;
  totals: { yes: number; maybe: number; no: number; other: number };
  leaderboard: {
    address: string;
    chain?: string;
    heat: number;
    bucket: string;
    label: string;
    funds_usd: number | null;
    contract_name: string | null;
    liveness?: string;
    peak_heat?: number;
    history_count?: number;
    scanned_at?: string | null;
    stale?: boolean;
    score_state?: "" | "provisional" | "final";
    pending_stages?: string[];
    original_peak?: number | null;
    evidence_tags?: string[];
    disclosure_status?: "" | "unreviewed" | "reviewing" | "fp" | "credible";
    origin?: string;
    review_notes?: string[];
    bug_classes?: string[];
    agreement_score?: number | null;
    engines_agreeing?: string[];
    finding_rule?: string | null;
  }[];
  flagged?: {
    address: string;
    chain?: string;
    heat: number;
    label: string;
    liveness?: string;
    contract_name: string | null;
    scanned_at?: string | null;
    origin?: string;
  }[];
  requeue?: { address: string; heat: number; peak_heat?: number; scanned_at?: string | null }[];
};

type Receipt = {
  schema: string;
  bucket: string;
  heat: number;
  engines: EngineRow[];
  findings: Finding[];
  groups: Finding[];
  target?: { address?: string; contracts?: string[]; funds_usd?: number | null };
  heat_breakdown?: { gate_reason?: string; caller_profit_gate?: boolean };
  adaptations?: Record<string, { version?: string; heat_contribution?: number }>;
};

const BUCKET: Record<string, string> = {
  "drain-found": "text-rose-200 border-rose-800/70",
  maybe: "text-amber-200 border-amber-800/70",
  no: "text-brand-300 border-brand-700",
};

function money(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}

/** Calendar date of the scan this row represents. UTC keeps server and phone in agreement. */
function scanDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(parsed);
}

function scanDate(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

function deskBucket(value: string | null | undefined): string {
  const raw = String(value || "").trim().toLowerCase();
  if (raw === "drain" || raw === "drain-found" || raw === "yes") return "Bug Bounty Potential";
  return String(value || "—");
}

function chainLabel(id: string): string {
  return CHAIN_FILTERS.find((item) => item.id === id)?.label || id;
}

function paceLabel(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms) || ms < 0) return "—";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const seconds = ms / 1000;
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 1 : 0)} s`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return `${minutes}m ${String(rest).padStart(2, "0")}s`;
}

function RateSpark({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const width = 320;
  const height = 72;
  const max = Math.max(...values, 1);
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = height - (value / max) * (height - 8) - 4;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="mt-4 h-20 w-full" role="img" aria-label="Recent scan times">
      <polyline fill="none" stroke="#d4a843" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={points} />
    </svg>
  );
}

function InfoNote({ children }: { children: ReactNode }) {
  return (
    <details className="mt-3 rounded-md border border-brand-800/80 bg-brand-950/50 px-3 py-2">
      <summary className="cursor-pointer text-[10px] uppercase tracking-[0.16em] text-brand-500">Info</summary>
      <div className="mt-2 text-xs leading-5 text-brand-400">{children}</div>
    </details>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-lg border border-brand-800 bg-brand-900/40 px-4 py-3">
      <p className="text-[11px] tracking-[0.16em] uppercase text-brand-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-50">{value}</p>
      <p className="mt-1 text-[11px] text-brand-400">{hint}</p>
    </div>
  );
}

export default function BugBountyApp() {
  const [pins, setPins] = useState<Record<string, { version: string }> | null>(null);
  const [random, setRandom] = useState<{ enabled: boolean; etherscan_configured: boolean; reason: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [sample, setSample] = useState<{ address: string; contract_name: string | null } | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [bounty, setBounty] = useState<{ pending: number; done: number; filename: string | null } | null>(null);
  const [bountyNotice, setBountyNotice] = useState<string | null>(null);
  const [bountyBusy, setBountyBusy] = useState(false);
  const [rate, setRate] = useState<{
    latest_ms: number | null;
    average_ms: number | null;
    scans_per_hour: number | null;
    recent: { address: string; at: string; ms: number }[];
    hours: { hour: string; scans: number; avgMs: number; lastMs: number }[];
    log?: { address: string; name: string | null; result: string; score: number; ms: number | null; at: string; origin?: string }[];
  } | null>(null);
  const [rateError, setRateError] = useState<string | null>(null);
  const [scanStartedAt, setScanStartedAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [chain, setChain] = useState("ethereum");
  const [phases, setPhases] = useState<{
    phases: { id: string; name: string; detail: string }[];
    fixtures: { fixture: string; findings: { phase: string; rule: string; severity: string; message: string; swc?: string }[] }[];
  } | null>(null);
  const [lookupAddress, setLookupAddress] = useState("");
  const [lookup, setLookup] = useState<{
    match: string | null;
    compiler: string | null;
    source_files: string[];
    signatures?: string[];
    project?: string | null;
    darklist?: string | null;
    proxy?: string | null;
    implementation?: string | null;
    price?: string | null;
    goplus?: string[];
    privileges?: string[];
    interfaces?: string[];
    token?: string | null;
    deployment?: string | null;
    bytecode?: string | null;
    protocol?: string | null;
    hacks?: string[];
    source_findings?: { rule: string; message: string; swc?: string }[];
    error?: string;
  } | null>(null);
  const [live, setLive] = useState<{
    phase: string;
    status: string;
    message: string;
    current_address: string;
    random_scanned_this_run: number;
    random_enabled: boolean;
    schedule: string;
    lists: { id: string; name: string; scanned: number; total: number; unscanned: number; buckets: { drain: number; maybe: number; no: number } }[];
    random_stream: { address: string; bucket: string; heat: number; at: string | null; origin?: string }[];
    connected: boolean;
    stages?: { stage: string; status: string }[];
    passes?: string[];
  } | null>(null);

  const loadLive = useCallback(async () => {
    const res = await fetch("/api/bugbounty/status", { cache: "no-store" });
    const body = await res.json();
    if (body.ok) setLive(body);
  }, []);

  const loadBoard = useCallback(async () => {
    try {
      const res = await fetch(`/api/bugbounty/stats?chain=${encodeURIComponent(chain)}`, { cache: "no-store" });
      const body = await res.json();
      if (!res.ok || !body.ok || body.complete === false) {
        setBoard(null);
        setBoardError(body.error || "Scan totals could not be loaded.");
        return;
      }
      setBoard(body);
      setBoardError(null);
    } catch {
      setBoard(null);
      setBoardError("Scan totals could not be loaded.");
    }
  }, [chain]);

  const loadRate = useCallback(async () => {
    try {
      const res = await fetch("/api/bugbounty/rate", { cache: "no-store" });
      const body = await res.json();
      if (!res.ok || !body.ok) {
        setRate(null);
        setRateError(body.error || "Scan rate could not be loaded.");
        return;
      }
      setRate(body);
      setRateError(null);
    } catch {
      setRate(null);
      setRateError("Scan rate could not be loaded.");
    }
  }, []);

  const loadBounty = useCallback(async () => {
    const res = await fetch("/api/bugbounty/bounty", { cache: "no-store" });
    const body = await res.json();
    if (body.ok) {
      setBounty({
        pending: Number(body.pending || 0),
        done: Number(body.done || 0),
        filename: body.filename || null,
      });
    }
  }, []);

  const loadPhases = useCallback(async () => {
    const res = await fetch("/api/bugbounty/phases", { cache: "no-store" });
    const body = await res.json();
    if (body.ok) setPhases({ phases: body.phases || [], fixtures: body.fixtures || [] });
  }, []);

  const lookupSourcify = useCallback(async () => {
    const res = await fetch("/api/bugbounty/phases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ address: lookupAddress }),
    });
    const body = await res.json();
    setLookup({
      match: body.match ?? null,
      compiler: body.compiler ?? null,
      source_files: Array.isArray(body.source_files) ? body.source_files : [],
      signatures: Array.isArray(body.signatures) ? body.signatures : [],
      project: body.project ?? null,
      darklist: body.darklist ?? null,
      proxy: body.proxy ?? null,
      implementation: body.implementation ?? null,
      price: body.price ?? null,
      goplus: Array.isArray(body.goplus) ? body.goplus : [],
      privileges: Array.isArray(body.privileges) ? body.privileges : [],
      interfaces: Array.isArray(body.interfaces) ? body.interfaces : [],
      token: body.token ?? null,
      deployment: body.deployment ?? null,
      bytecode: body.bytecode ?? null,
      protocol: body.protocol ?? null,
      hacks: Array.isArray(body.hacks) ? body.hacks : [],
      source_findings: Array.isArray(body.source_findings) ? body.source_findings : [],
      error: body.ok ? undefined : body.error || "Sourcify lookup failed.",
    });
  }, [lookupAddress]);

  const loadCatalog = useCallback(async () => {
    const res = await fetch("/api/bugbounty", { cache: "no-store" });
    const body = await res.json();
    if (!body.ok) {
      setError(body.error || "Bug Bounty could not load.");
      return;
    }
    setPins(body.pins);
    setRandom(body.random);
    setError(null);
  }, []);

  useEffect(() => {
    const kick = window.setTimeout(() => {
      void loadCatalog();
      void loadLive();
      void loadBoard();
      void loadBounty();
      void loadRate();
      void loadPhases();
    }, 0);
    const timer = window.setInterval(() => void loadLive(), 2500);
    const rateTimer = window.setInterval(() => void loadRate(), 5000);
    const clock = window.setInterval(() => setNowMs(Date.now()), 1000);
    const boardTimer = window.setInterval(() => {
      void loadBoard();
      void loadBounty();
    }, 60000);
    return () => {
      window.clearTimeout(kick);
      window.clearInterval(timer);
      window.clearInterval(rateTimer);
      window.clearInterval(clock);
      window.clearInterval(boardTimer);
    };
  }, [loadCatalog, loadLive, loadBoard, loadBounty, loadRate, loadPhases]);

  useEffect(() => {
    if (!live?.current_address) {
      setScanStartedAt(null);
      return;
    }
    const started = Date.now();
    setScanStartedAt(started);
    setNowMs(started);
  }, [live?.current_address]);

  const uploadBounty = useCallback(async (file: File) => {
    if (bountyBusy) return;
    if (!isBountySpreadsheetFilename(file.name)) {
      setBountyNotice("Upload a .xlsx, .xls, or .csv spreadsheet.");
      return;
    }
    setBountyBusy(true);
    setBountyNotice("Reading spreadsheet…");
    try {
      const parsed = parseBountySpreadsheet(await file.arrayBuffer(), file.name);
      if (!parsed.ok) {
        setBountyNotice(parsed.error);
        return;
      }
      const res = await fetch("/api/bugbounty/bounty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ addresses: parsed.addresses, filename: file.name }),
      });
      const body = await res.json();
      if (!body.ok) {
        setBountyNotice(body.error || "The bug bounty spreadsheet could not be saved.");
        return;
      }
      setBounty({
        pending: Number(body.pending || 0),
        done: Number(body.done || 0),
        filename: body.filename || file.name,
      });
      const skipped = parsed.skipped + Number(body.skipped || 0);
      setBountyNotice(
        `${parsed.addresses.length.toLocaleString()} contract${parsed.addresses.length === 1 ? "" : "s"} queued ahead of the automatic run${skipped ? ` · ${skipped} skipped` : ""}.`,
      );
    } catch {
      setBountyNotice("The bug bounty spreadsheet could not be saved.");
    } finally {
      setBountyBusy(false);
    }
  }, [bountyBusy]);

  const runRandom = useCallback(async () => {
    setBusy("random");
    setReceipt(null);
    setSample(null);
    const res = await fetch("/api/bugbounty/random", { method: "POST" });
    const body = await res.json();
    setBusy(null);
    if (!body.ok) {
      setError(body.error || "Random scan did not run.");
      return;
    }
    setError(null);
    setSample(body.sample);
    setReceipt(body.receipt);
  }, []);

  const groups = groupByEngineRule(receipt?.findings || receipt?.groups || []);

  return (
    <main className="min-h-screen bg-brand-950 text-brand-100">
      <div className="max-w-[1100px] mx-auto px-5 sm:px-8 pt-10 pb-16">
        <Link href="/" className="inline-block mb-10 text-[11px] tracking-[0.2em] uppercase text-brand-400 hover:text-gold">
          ← Beigefield
        </Link>
        <p className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold mb-2">
          Beigefield · Bug Bounty
        </p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-brand-50">Bug Bounty</h1>

        <section className="mt-8 rounded-lg border border-brand-800 bg-brand-900/40 p-4" aria-labelledby="bounty-heading">
          <h2 id="bounty-heading" className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">
            Bug bounty
          </h2>
          <InfoNote>
            Upload a spreadsheet with one column headed contract address. Those contracts are scanned before the automatic run.
          </InfoNote>
          <label className="mt-3 block text-[11px] uppercase tracking-[0.14em] text-brand-300">
            {bountyBusy ? "Uploading" : "Upload spreadsheet"}
            <input
              type="file"
              accept={BOUNTY_ACCEPT}
              disabled={bountyBusy}
              className="mt-2 block w-full text-xs normal-case tracking-normal text-brand-400 file:mr-3 file:rounded-md file:border file:border-brand-700 file:bg-transparent file:px-3 file:py-2 file:text-[11px] file:uppercase file:tracking-[0.14em] file:text-brand-300"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void uploadBounty(file);
              }}
            />
          </label>
          {bounty && (
            <p className="mt-3 text-xs text-brand-400">
              {bounty.pending.toLocaleString()} waiting · {bounty.done.toLocaleString()} scanned
              {bounty.filename ? ` · ${bounty.filename}` : ""}
            </p>
          )}
          {bountyNotice && <p className="mt-2 text-xs text-brand-300">{bountyNotice}</p>}
        </section>

        <section className="mt-8 rounded-lg border border-brand-800 bg-brand-900/40 p-4" aria-labelledby="phases-heading">
          <h2 id="phases-heading" className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">
            Phases
          </h2>
          <InfoNote>
            Extra checks for the Bug Bounty desk. They add notes only. Heat, verdict, and rank stay as the scanner stored them.
            Solhint is Protofire’s Solidity linter. Sourcify is a single verified-source lookup.
            SWC IDs come from the SmartContractSecurity registry. Selector names come from Sourcify 4byte.
            Project names come from ethereum-lists/contracts. Darklist warnings come from MyEtherWallet’s public list.
            A verified lookup also lints the Sourcify source, follows a resolved proxy implementation, and adds DefiLlama and GoPlus notes.
            ABI privilege and interface notes, ethereum-lists/tokens, public runtime bytecode, Sourcify deployment data, and DefiLlama protocol and hack history are extra notes only.
          </InfoNote>
          <ul className="mt-3 space-y-2">
            {(phases?.phases || []).map((phase) => (
              <li key={phase.id} className="rounded-md border border-brand-800/80 px-3 py-2">
                <p className="text-sm text-brand-50">{phase.name}</p>
                <p className="mt-1 text-xs text-brand-400">{phase.detail}</p>
              </li>
            ))}
          </ul>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {(phases?.fixtures || []).map((fixture) => (
              <div key={fixture.fixture} className="rounded-md border border-brand-800/80 px-3 py-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-brand-300">{fixture.fixture} fixture</p>
                <ul className="mt-2 space-y-1">
                  {fixture.findings.map((finding) => (
                    <li key={`${fixture.fixture}-${finding.phase}-${finding.rule}-${finding.message}`} className="text-xs text-brand-400">
                      {finding.swc ? `${finding.swc} · ` : ""}{finding.rule} · {finding.message}
                    </li>
                  ))}
                  {fixture.findings.length === 0 && <li className="text-xs text-brand-500">No phase notes.</li>}
                </ul>
              </div>
            ))}
          </div>
          <label className="mt-4 block text-[11px] uppercase tracking-[0.14em] text-brand-300">
            Sourcify lookup
            <input
              value={lookupAddress}
              onChange={(event) => setLookupAddress(event.target.value)}
              placeholder="0x…"
              className="mt-2 block w-full rounded-md border border-brand-700 bg-brand-950 px-3 py-2 text-xs normal-case tracking-normal text-brand-100"
            />
          </label>
          <button
            type="button"
            onClick={() => void lookupSourcify()}
            className="mt-3 rounded-md border border-brand-700 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-brand-300"
          >
            Look up
          </button>
          {lookup && (
            <p className="mt-2 text-xs text-brand-400">
              {lookup.error || [
                lookup.match || "not verified",
                lookup.compiler,
                lookup.project,
                lookup.darklist ? `darklist: ${lookup.darklist}` : "",
                lookup.source_files.length ? lookup.source_files.join(", ") : "",
                lookup.signatures && lookup.signatures.length ? lookup.signatures.join(", ") : "",
                lookup.proxy,
                lookup.implementation,
                lookup.price,
                lookup.goplus && lookup.goplus.length ? lookup.goplus.join(", ") : "",
                lookup.privileges && lookup.privileges.length ? `privileges: ${lookup.privileges.join(", ")}` : "",
                lookup.interfaces && lookup.interfaces.length ? lookup.interfaces.join(", ") : "",
                lookup.token,
                lookup.deployment,
                lookup.bytecode,
                lookup.protocol,
                lookup.hacks && lookup.hacks.length ? `history: ${lookup.hacks.join("; ")}` : "",
              ].filter(Boolean).join(" · ")}
            </p>
          )}
          {lookup?.source_findings && lookup.source_findings.length > 0 && (
            <ul className="mt-2 space-y-1">
              {lookup.source_findings.map((finding) => (
                <li key={`${finding.rule}-${finding.message}`} className="text-xs text-brand-400">
                  {finding.swc ? `${finding.swc} · ` : ""}{finding.rule} · {finding.message}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="mt-8 overflow-hidden rounded-lg border border-brand-800 bg-brand-900/40 p-4" aria-labelledby="board-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="board-heading" className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">
              Scans
            </h2>
            <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">{chainLabel(chain)}</p>
          </div>
          <InfoNote>
            {chainLabel(chain)} totals. Each contract is counted once, using its latest finished scan.
            {" "}
            Source {board?.source || SCAN_SOURCE}
            {board && board.rowCount != null ? ` · ${board.rowCount.toLocaleString()} scan rows` : ""}
            {board && board.tableRowCount != null && board.tableRowCount !== board.rowCount
              ? ` · ${board.tableRowCount.toLocaleString()} in the table`
              : ""}
            .
          </InfoNote>
          {boardError && (
            <p className="mt-3 text-sm text-rose-300">{boardError}</p>
          )}
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Stat label="Scanned" value={board ? board.scanned.toLocaleString() : "—"} hint="Unique finished contracts" />
            <Stat label="Yes" value={board ? board.totals.yes.toLocaleString() : "—"} hint="Bug Bounty Potential" />
            <Stat label="Maybe" value={board ? board.totals.maybe.toLocaleString() : "—"} hint="Heat, no Bug Bounty Potential" />
            <Stat label="No" value={board ? board.totals.no.toLocaleString() : "—"} hint="Cold" />
          </div>
          {board && board.totals.other > 0 && (
            <p className="mt-2 text-xs text-brand-400">Other {board.totals.other.toLocaleString()}</p>
          )}

          {board && (board.flagged || []).length > 0 && (
            <div className="mt-6 overflow-hidden rounded-md border border-brand-800/80">
              <h3 className="px-3 pt-3 text-[11px] tracking-[0.2em] uppercase text-brand-400 font-semibold">
                Already exploited
              </h3>
              <ul className="mt-2">
                {(board.flagged || []).slice(0, 20).map((row) => (
                  <li key={`${row.chain || "ethereum"}:${row.address}`} className="border-t border-brand-800/70 px-3 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 truncate text-sm text-brand-50">{row.contract_name || "Unnamed contract"}</p>
                      <p className="shrink-0 text-[11px] uppercase tracking-[0.14em] text-brand-300">
                        {row.liveness === "dead" ? "Dead" : "Exploited"}
                      </p>
                    </div>
                    <p className="mt-1 break-all font-mono text-[10px] text-brand-400">{row.address}</p>
                    <p className="mt-1 text-[11px] text-brand-500">
                      {scanDate(row.scanned_at)} · {row.origin || "Auto scan"} · {row.chain || "ethereum"}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">
              Highest heat
            </h3>
            <label className="flex items-center gap-2 text-[10px] uppercase tracking-[0.14em] text-brand-500">
              Chain
              <select
                value={chain}
                onChange={(event) => {
                  setChain(event.target.value);
                  setBoard(null);
                  setBoardError(null);
                }}
                className="min-w-[9rem] rounded-md border border-brand-700 bg-brand-950 px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-brand-100"
              >
                {CHAIN_FILTERS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-3 overflow-x-auto rounded-md border border-brand-800/80 max-h-[32rem]">
            <table className="w-full text-xs">
              <thead className="bg-brand-900/80 text-brand-400 text-left sticky top-0">
                <tr>
                  <th className="px-3 py-2 w-10">#</th>
                  <th className="px-3 py-2">Contract</th>
                  <th className="px-3 py-2">Chain</th>
                  <th className="px-3 py-2">Heat</th>
                  <th className="px-3 py-2 hidden sm:table-cell">Latest</th>
                  <th className="px-3 py-2 hidden sm:table-cell">Result</th>
                  <th className="px-3 py-2">Funds</th>
                </tr>
              </thead>
              <tbody>
                {(board?.leaderboard || []).map((row, index) => (
                  <tr key={`${row.chain || "ethereum"}:${row.address}`} className="border-t border-brand-800/60">
                    <td className="px-3 py-2 text-brand-500 tabular-nums">{index + 1}</td>
                    <td className="px-3 py-2">
                      {row.contract_name && <span className="block text-brand-100">{row.contract_name}</span>}
                      <span className="block font-mono text-[10px] text-brand-400">{row.address}</span>
                      <span className="mt-0.5 block text-[10px] text-brand-500">{scanDate(row.scanned_at)} · {row.origin || "Auto scan"}</span>
                      {row.review_notes && row.review_notes.length > 0 ? (
                        <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-300">
                          {row.review_notes.join(" · ")}
                        </span>
                      ) : null}
                      {row.finding_rule || (row.bug_classes && row.bug_classes.length > 0) || (row.engines_agreeing && row.engines_agreeing.length > 0) ? (
                        <span className="mt-0.5 block text-[10px] text-brand-400">
                          {[
                            row.finding_rule,
                            row.bug_classes && row.bug_classes.length ? row.bug_classes.join(", ") : "",
                            row.engines_agreeing && row.engines_agreeing.length
                              ? `${row.engines_agreeing.length} engines${row.agreement_score != null ? ` · ${row.agreement_score.toFixed(2)}` : ""}`
                              : "",
                          ].filter(Boolean).join(" · ")}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2">
                      <span className="inline-block rounded border border-brand-700 px-1.5 py-0.5 uppercase tracking-wider text-brand-300">
                        {row.chain || "ethereum"}
                      </span>
                    </td>
                    <td className="px-3 py-2 tabular-nums text-brand-100">
                      {row.peak_heat ?? row.heat}
                      {row.liveness && row.liveness !== "live" ? (
                        <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-500">
                          {row.liveness === "dead" ? "Dead" : "Exploited"}
                        </span>
                      ) : null}
                      {row.stale ? <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-500">Stale</span> : null}
                      {row.score_state === "provisional" ? (
                        <span
                          className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-500"
                          title={(row.pending_stages || []).join(", ")}
                        >
                          Provisional{row.pending_stages && row.pending_stages.length ? ` · ${row.pending_stages.length} pending` : ""}
                        </span>
                      ) : row.score_state === "final" ? (
                        <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-500">Final</span>
                      ) : null}
                      {row.original_peak != null && row.original_peak !== (row.peak_heat ?? row.heat) ? (
                        <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-500">
                          was {row.original_peak}
                        </span>
                      ) : null}
                      {row.evidence_tags && row.evidence_tags.length > 0 ? (
                        <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-400">
                          {row.evidence_tags.join(" · ")}
                        </span>
                      ) : null}
                      {row.disclosure_status ? (
                        <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-400">
                          Draft {row.disclosure_status === "fp" ? "FP" : row.disclosure_status}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-brand-400 hidden sm:table-cell">{row.heat}</td>
                    <td className="px-3 py-2 hidden sm:table-cell">
                      <span className={`inline-block rounded border px-2 py-0.5 uppercase tracking-wider ${BUCKET[row.bucket] || BUCKET.no}`}>
                        {row.label}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-brand-200">
                      {money(row.funds_usd)}
                      {row.review_notes?.includes("funds unchecked") ? (
                        <span className="mt-0.5 block text-[10px] uppercase tracking-wider text-brand-500">Unchecked</span>
                      ) : null}
                    </td>
                  </tr>
                ))}
                {!board && !boardError && (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-brand-500">
                      Loading scans.
                    </td>
                  </tr>
                )}
                {!board && boardError && (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-brand-500">
                      Scan totals unavailable.
                    </td>
                  </tr>
                )}
                {board && board.leaderboard.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-brand-500">
                      No finished scans yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-8 overflow-hidden rounded-lg border border-brand-800 bg-brand-900/40 p-4" aria-labelledby="rate-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="rate-heading" className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">
              Scan rate
            </h2>
            <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">
              {live?.current_address ? "Live" : "Idle"}
            </p>
          </div>
          {rateError && <p className="mt-3 text-sm text-rose-300">{rateError}</p>}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">This scan</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-50">
                {live?.current_address && scanStartedAt ? paceLabel(Math.max(0, nowMs - scanStartedAt)) : "—"}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">Last scan</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-50">{rate ? paceLabel(rate.latest_ms) : "—"}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">Average</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-50">{rate ? paceLabel(rate.average_ms) : "—"}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">Per hour</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-brand-50">
                {rate?.scans_per_hour != null ? rate.scans_per_hour.toLocaleString() : "—"}
              </p>
            </div>
          </div>
          {rate && <RateSpark values={rate.recent.map((row) => row.ms)} />}
          {rate && rate.hours.length > 0 && (
            <div className="mt-4 flex h-16 items-end gap-1" aria-label="Hourly average scan time">
              {rate.hours.slice(-24).map((hour) => {
                const peak = Math.max(...rate.hours.slice(-24).map((row) => row.avgMs), 1);
                const height = Math.max(8, Math.round((hour.avgMs / peak) * 64));
                return (
                  <div
                    key={hour.hour}
                    title={`${hour.hour.slice(11, 16)} UTC · ${paceLabel(hour.avgMs)} · ${hour.scans} scans`}
                    className="min-w-0 flex-1 rounded-sm bg-gold/70"
                    style={{ height }}
                  />
                );
              })}
            </div>
          )}
          {rate && rate.recent.length > 0 && (
            <ul className="mt-4 space-y-1 text-xs">
              {rate.recent.slice(-6).reverse().map((row) => (
                <li key={`${row.at}-${row.address}`} className="flex items-baseline justify-between gap-3 border-t border-brand-800/60 py-1.5">
                  <span className="min-w-0 truncate font-mono text-[10px] text-brand-400">{row.address}</span>
                  <span className="shrink-0 tabular-nums text-brand-200">{paceLabel(row.ms)}</span>
                </li>
              ))}
            </ul>
          )}
          {!rate && !rateError && <p className="mt-3 text-xs text-brand-500">Reading scan times.</p>}
        </section>

        <section className="mt-8 rounded-lg border border-brand-800 bg-brand-900/40 p-4" aria-labelledby="live-heading">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="live-heading" className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">
              Live scan
            </h2>
            <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">
              {live?.current_address ? "Building" : live?.status || "Scheduled"}
            </p>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {(rate?.recent || []).slice(-4).map((row) => (
                <div key={`${row.at}-${row.address}`} className="bugbounty-scan-seal min-w-[5.5rem] rounded-md border border-brand-800 bg-brand-950/70 px-2 py-2">
                  <p className="text-[9px] uppercase tracking-[0.16em] text-brand-500">Sealed</p>
                  <p className="mt-1 truncate font-mono text-[10px] text-brand-300">{row.address.slice(0, 8)}</p>
                  <p className="mt-1 text-[10px] tabular-nums text-brand-500">{paceLabel(row.ms)}</p>
                </div>
              ))}
            </div>
            <div className={`bugbounty-scan-block rounded-md border px-3 py-3 ${live?.current_address ? "border-gold/50 bg-brand-950/80" : "border-brand-800 bg-brand-950/50"}`}>
              {live?.current_address ? <div className="bugbounty-scan-beam" aria-hidden /> : null}
              <div className="relative">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-gold/80">
                    {live?.phase || "scheduled"} · {live?.status || "scheduled"}
                  </p>
                  <span className={`h-2 w-2 rounded-full ${live?.current_address ? "bugbounty-scan-live bg-gold" : "bg-brand-700"}`} aria-hidden />
                </div>
                <p className="mt-2 break-all font-mono text-xs text-brand-100">
                  {live?.current_address || "Waiting for the next scan"}
                </p>
                <p className="mt-1 text-[11px] tabular-nums text-brand-400">
                  {live?.current_address && scanStartedAt ? paceLabel(Math.max(0, nowMs - scanStartedAt)) : "Idle"}
                  {" · "}random {live?.random_scanned_this_run ?? 0}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {SCAN_STAGES.map((stage) => {
                    const found = (live?.stages || []).find((row) => row.stage === stage.id);
                    const active = Boolean(live?.current_address) && !found;
                    return (
                      <div
                        key={stage.id}
                        className={`rounded border px-1.5 py-1.5 ${
                          found
                            ? "border-gold/40 bg-gold/10 text-brand-100"
                            : active
                              ? "bugbounty-scan-live border-brand-700 bg-brand-900/80 text-brand-400"
                              : "border-brand-800 text-brand-600"
                        }`}
                      >
                        <p className="text-[9px] uppercase tracking-[0.12em]">{stage.label}</p>
                        <p className="mt-0.5 text-[10px] text-brand-500">{found ? found.status : active ? "scanning" : "waiting"}</p>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-brand-800">
                  <div
                    className="h-full rounded-full bg-gold transition-[width] duration-500"
                    style={{ width: `${scanProgress(live?.stages)}%` }}
                  />
                </div>
                {live?.message && !/waiting for the next scheduled run|lists are scanned first/i.test(live.message) ? (
                  <p className="mt-2 text-[11px] leading-4 text-brand-500">{live.message}</p>
                ) : null}
                <InfoNote>
                  {live?.schedule || "The monitor runs on its own schedule."}
                  {" "}
                  {live?.message && /waiting for the next scheduled run|lists are scanned first/i.test(live.message)
                    ? live.message
                    : "Lists are scanned first, then random contracts."}
                </InfoNote>
              </div>
            </div>
          </div>
        </section>
        {error && <p className="mt-4 text-sm text-rose-300">{error}</p>}

        <section className="mt-8 overflow-hidden rounded-lg border border-brand-800 bg-brand-900/40" aria-labelledby="log-heading">
          <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
            <h2 id="log-heading" className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">
              Latest scans
            </h2>
            <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">Last 24 hours · Auto scan or Manual list</p>
          </div>
          {rateError && <p className="px-4 pt-3 text-sm text-rose-300">{rateError}</p>}
          <ul className="mt-3 max-h-[28rem] overflow-y-auto">
            {(rate?.log || []).map((row) => (
              <li key={`${row.at}-${row.address}`} className="border-t border-brand-800/70 px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate text-sm text-brand-50">{row.name || "Unnamed contract"}</p>
                  <p className="shrink-0 text-[11px] uppercase tracking-[0.14em] text-brand-300">
                    {row.result} · {row.score}
                  </p>
                </div>
                <p className="mt-1 break-all font-mono text-[10px] text-brand-400">{row.address}</p>
                <div className="mt-1 flex items-baseline justify-between gap-3 text-[11px] text-brand-500">
                  <span className="tabular-nums">{scanDateTime(row.at)} UTC · {row.origin || "Auto scan"}</span>
                  <span className="tabular-nums text-brand-300">{paceLabel(row.ms)}</span>
                </div>
              </li>
            ))}
            {rate && (rate.log || []).length === 0 && (
              <li className="border-t border-brand-800/70 px-4 py-6 text-center text-xs text-brand-500">
                No scans in the last 24 hours.
              </li>
            )}
            {!rate && !rateError && (
              <li className="border-t border-brand-800/70 px-4 py-6 text-center text-xs text-brand-500">
                Reading the scan log.
              </li>
            )}
          </ul>
        </section>

        <section className="mt-8 overflow-hidden rounded-lg border border-brand-800 bg-brand-900/40" aria-labelledby="random-heading">
          <div className="flex items-baseline justify-between gap-3 px-4 pt-4">
            <h2 id="random-heading" className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">
              Scanning random contracts
            </h2>
            <p className="text-[10px] uppercase tracking-[0.16em] text-brand-500">Auto scan</p>
          </div>
          <ul className="mt-3 max-h-[28rem] overflow-y-auto">
            {(live?.random_stream || []).map((row) => (
              <li key={`${row.at}-${row.address}`} className="border-t border-brand-800/70 px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 break-all font-mono text-[11px] text-brand-100">{row.address}</p>
                  <p className="shrink-0 text-[11px] uppercase tracking-[0.14em] text-brand-300">
                    {deskBucket(row.bucket)} · {row.heat}
                  </p>
                </div>
                <p className="mt-1 text-[11px] text-brand-500">
                  {scanDate(row.at)} · {row.origin || "Auto scan"}
                </p>
              </li>
            ))}
            {(live?.random_stream || []).length === 0 && (
              <li className="border-t border-brand-800/70 px-4 py-6 text-center text-xs text-brand-500">
                No random contracts recorded yet.
              </li>
            )}
          </ul>
          <div className="px-4 pb-4">
            <button
              type="button"
              disabled={!random?.enabled || !random.etherscan_configured || busy === "random"}
              onClick={() => void runRandom()}
              className="mt-3 rounded-md border border-brand-700 px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-brand-300 disabled:text-brand-600"
            >
              {busy === "random" ? "Sampling" : "Run now"}
            </button>
            {sample && (
              <p className="mt-3 text-xs text-brand-400">
                {sample.contract_name || "Verified contract"} · <span className="font-mono">{sample.address}</span>
              </p>
            )}
          </div>
        </section>

        {receipt && (
          <section className="mt-8 overflow-hidden rounded-lg border border-brand-800 bg-brand-900/40 p-4" aria-label="Receipt">
            <h2 className="text-[11px] tracking-[0.2em] uppercase text-gold/80 font-semibold">Receipt</h2>
            <p className="text-sm text-brand-200">
              Bucket <span className="uppercase">{deskBucket(receipt.bucket)}</span>
              {" · "}heat {receipt.heat}
              {receipt.heat_breakdown?.gate_reason ? ` · ${receipt.heat_breakdown.gate_reason}` : ""}
            </p>
            {receipt.adaptations && (
              <ul className="mt-3 flex flex-wrap gap-2 text-[11px] text-brand-400">
                {Object.entries(receipt.adaptations).map(([name, block]) => (
                  <li key={name} className="rounded border border-brand-800 px-2 py-1">
                    {name} · {block.version || "pinned"} · heat {block.heat_contribution ?? 0}
                  </li>
                ))}
              </ul>
            )}
            <ul className="mt-3 flex flex-wrap gap-2 text-[11px]">
              {receipt.engines.map((engine) => (
                <li key={engine.engine} className="rounded border border-brand-800 px-2 py-1 text-brand-300">
                  {engine.engine} {engine.version_pin ? `· ${engine.version_pin.slice(0, 18)}` : ""} · {engine.status}
                </li>
              ))}
            </ul>
            <div className="mt-4 overflow-x-auto rounded-lg border border-brand-800/80">
              <table className="w-full text-xs">
                <thead className="bg-brand-900/60 text-brand-400 text-left">
                  <tr>
                    <th className="px-3 py-2">Engine</th>
                    <th className="px-3 py-2">Rule</th>
                    <th className="px-3 py-2">Agreement</th>
                    <th className="px-3 py-2">Label</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((row) => (
                    <tr key={`${row.engine}:${row.rule}`} className="border-t border-brand-800/60">
                      <td className="px-3 py-2 text-brand-100">{row.engine}</td>
                      <td className="px-3 py-2 text-brand-300">{row.rule}</td>
                      <td className="px-3 py-2 font-mono">{row.agreement_score.toFixed(2)} · {row.engines_agreeing.join(", ")}</td>
                      <td className="px-3 py-2">{row.label}</td>
                    </tr>
                  ))}
                  {groups.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-brand-500">
                        None
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {pins && (
          <p className="mt-10 text-[11px] text-brand-500">
            Pins {Object.entries(pins).map(([name, row]) => `${name} ${row.version}`).join(" · ")}
          </p>
        )}
      </div>
    </main>
  );
}
