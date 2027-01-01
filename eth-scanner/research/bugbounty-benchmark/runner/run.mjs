import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INPUT_JSON =
  process.env.BUGBOUNTY_BENCH_INPUT ||
  path.join(__dirname, "set1-contracts.json");
const PROGRESS_JSON =
  process.env.BUGBOUNTY_BENCH_PROGRESS ||
  "/tmp/bugbounty-bench-progress.json";
const ENDPOINT = "https://beigefield.vercel.app/api/bugbounty";
const CONCURRENCY = 3;
const TIMEOUT_MS = 310_000;
const MAX_RETRIES = 3;

const contracts = JSON.parse(fs.readFileSync(INPUT_JSON, "utf8"));
let progress = {};
if (fs.existsSync(PROGRESS_JSON)) {
  try {
    progress = JSON.parse(fs.readFileSync(PROGRESS_JSON, "utf8"));
  } catch {}
}

function saveProgress() {
  fs.writeFileSync(PROGRESS_JSON, JSON.stringify(progress, null, 2));
}

async function scanOne(row, idx) {
  const key = row.address.toLowerCase();
  if (progress[key] && !progress[key].error) {
    return progress[key];
  }

  let lastErr = null;
  let totalDuration = 0;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const t0 = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ address: row.address }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const dur = Date.now() - t0;
      totalDuration = dur;

      const text = await res.text();
      if (res.status === 429 || res.status >= 500) {
        lastErr = `HTTP ${res.status}: ${text.slice(0, 200)}`;
        if (attempt < MAX_RETRIES) {
          const wait = Math.min(15000, 1500 * Math.pow(2, attempt - 1));
          await new Promise((r) => setTimeout(r, wait));
          continue;
        }
      } else {
        let data = null;
        try {
          data = JSON.parse(text);
        } catch (e) {
          lastErr = `Invalid JSON (HTTP ${res.status}): ${text.slice(0, 200)}`;
        }
        if (data && data.ok && data.receipt) {
          const rc = data.receipt;
          const findings = Array.isArray(rc.findings) ? rc.findings : [];
          const hb = rc.heat_breakdown || {};
          const engines = Array.isArray(rc.engines) ? rc.engines : [];
          const entry = {
            index: idx,
            name: row.name,
            address: row.address,
            bug_class: row.bug_class,
            scanner_check_expected_to_trip: row.scanner_check_expected_to_trip,
            expected_result: row.expected_result,
            holds_eth_or_selfdestructed: row.holds_eth_or_selfdestructed,
            actual_verdict: rc.bucket ?? rc.verdict ?? "",
            actual_heat: typeof rc.heat === "number" ? rc.heat : null,
            bugbounty_core: Array.isArray(hb.bugbounty_core) ? hb.bugbounty_core : [],
            known_safe: Boolean(hb.known_safe),
            known_safe_reasons: Array.isArray(hb.known_safe_reasons) ? hb.known_safe_reasons : [],
            gate_reason: hb.gate_reason ?? "",
            live_confirmed: Boolean(hb.live_confirmed),
            engine_heat: hb.engine_heat ?? 0,
            findings: findings.map((f) => ({
              engine: f.engine,
              kind: f.kind,
              rule: f.rule,
              label: f.label,
              evidence: f.evidence,
            })),
            engines_summary: engines.map((e) => `${e.engine}:${e.status}`).join(","),
            contract_name: rc.target?.contract_name ?? "",
            error: "",
            duration_ms: dur,
            http_status: res.status,
          };
          progress[key] = entry;
          saveProgress();
          return entry;
        } else if (data && !data.ok) {
          lastErr = `API error (HTTP ${res.status}): ${data.error || text.slice(0, 200)}`;
        }
      }
    } catch (err) {
      clearTimeout(timer);
      totalDuration = Date.now() - t0;
      lastErr = err.name === "AbortError" ? `Timeout after ${TIMEOUT_MS}ms` : String(err);
      if (attempt < MAX_RETRIES) {
        const wait = Math.min(15000, 1500 * Math.pow(2, attempt - 1));
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
    }
  }

  const entry = {
    index: idx,
    name: row.name,
    address: row.address,
    bug_class: row.bug_class,
    scanner_check_expected_to_trip: row.scanner_check_expected_to_trip,
    expected_result: row.expected_result,
    holds_eth_or_selfdestructed: row.holds_eth_or_selfdestructed,
    actual_verdict: "",
    actual_heat: null,
    bugbounty_core: [],
    known_safe: false,
    known_safe_reasons: [],
    gate_reason: "",
    live_confirmed: false,
    engine_heat: 0,
    findings: [],
    engines_summary: "",
    contract_name: "",
    error: lastErr || "Unknown error",
    duration_ms: totalDuration,
    http_status: 0,
  };
  progress[key] = entry;
  saveProgress();
  return entry;
}

let nextIdx = 0;
let done = 0;
const tStart = Date.now();

async function worker() {
  while (true) {
    const idx = nextIdx++;
    if (idx >= contracts.length) return;
    const row = contracts[idx];
    const res = await scanOne(row, idx);
    done++;
    if (done % 10 === 0 || done === contracts.length || res.error) {
      const elapsed = ((Date.now() - tStart) / 1000).toFixed(1);
      console.log(`[${done}/${contracts.length} @ ${elapsed}s] ${row.name} => verdict=${res.actual_verdict} heat=${res.actual_heat} core=[${res.bugbounty_core.join(",")}] err=${res.error ? res.error.slice(0, 60) : "-"}`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
console.log("DONE in " + ((Date.now() - tStart) / 1000).toFixed(1) + "s");
