"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from "react";
import { CopyButton } from "@/components/ton/copy-button";
import { EMAIL_HARDCODED_BODY, EMAIL_HARDCODED_SUBJECT } from "@/lib/email-copy";
import {
  formatRecipientUploadProgress,
  formatRecipientUploadTotals,
  readRecipientUploadResponse,
  recipientUploadErrorMessage,
  uploadRecipientEmailChunks,
} from "@/lib/email-recipient-upload";
import {
  EMAIL_SPREADSHEET_CLIENT_MAX_BYTES,
  isSpreadsheetFilename,
} from "@/lib/email-spreadsheet";
import { parseSpreadsheetFileInBrowser } from "@/lib/email-spreadsheet-client";

const BURST_SIZE = 40;
const SPREADSHEET_ACCEPT = ".xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";

const PROVIDERS = [
  "brevo",
  "mailjet",
  "resend",
  "resend2",
  "resend3",
  "resend4",
  "resend5",
  "mailtrap",
  "mailgun",
  "maileroo",
  "elasticemail",
] as const;

type ProviderId = (typeof PROVIDERS)[number];

const PROVIDER_LABEL: Record<ProviderId, string> = {
  brevo: "Brevo",
  mailjet: "Mailjet",
  resend: "Resend",
  resend2: "Resend 2",
  resend3: "Resend 3",
  resend4: "Resend 4",
  resend5: "Resend 5",
  mailtrap: "Mailtrap",
  mailgun: "Mailgun",
  maileroo: "Maileroo",
  elasticemail: "Elastic Email",
};

const FALLBACK_CAP: Record<ProviderId, number> = {
  brevo: 299,
  mailjet: 199,
  resend: 99,
  resend2: 99,
  resend3: 99,
  resend4: 99,
  resend5: 99,
  mailtrap: 149,
  mailgun: 99,
  maileroo: 99,
  elasticemail: 99,
};

const FALLBACK_FREE: Record<ProviderId, number> = {
  brevo: 300,
  mailjet: 200,
  resend: 100,
  resend2: 100,
  resend3: 100,
  resend4: 100,
  resend5: 100,
  mailtrap: 150,
  mailgun: 100,
  maileroo: 100,
  elasticemail: 100,
};

type ProviderLimit = {
  configured: boolean;
  freeDaily: number;
  safeCap: number;
  sentToday: number;
  remaining: number;
};

type EmailStatus = {
  ok: true;
  limits: Record<ProviderId, ProviderLimit> & {
    combined: {
      freeDaily: number;
      safeCap: number;
      sentToday: number;
      remaining: number;
    };
  };
  day: string;
  dayTimezone: string;
  tracking: "supabase" | "memory";
  fromAddress: string | null;
  fromName: string | null;
  authRequired: boolean;
} & Record<ProviderId, boolean>;

type RecipientResult = {
  to: string;
  sent: boolean;
  failed: boolean;
  provider: ProviderId | null;
  messageId: string | null;
  error: string | null;
};

type SendResponse = {
  ok: boolean;
  error?: string;
  results?: RecipientResult[];
  sent?: number;
  failed?: number;
};

type RecipientStats = {
  total: number;
  minSendCount: number;
  currentRound: number;
  sentInCurrentRound: number;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PREVIEW_PARAGRAPHS = EMAIL_HARDCODED_BODY.split(/\n{2,}/);

function extractEmails(value: string): string[] {
  const seen = new Set<string>();
  const recipients: string[] = [];
  for (const part of value.split(/[\s,;]+/)) {
    const address = part.trim();
    if (!address || !EMAIL_RE.test(address) || address.length > 254) continue;
    const key = address.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    recipients.push(address);
  }
  return recipients;
}

function parseStatus(value: unknown): EmailStatus | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<EmailStatus>;
  if (row.ok !== true || !row.limits) return null;
  return row as EmailStatus;
}

function asCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : null;
}

function parseRecipientStats(value: unknown): RecipientStats | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const total = asCount(row.total);
  const minSendCount = asCount(row.minSendCount);
  const currentRound = asCount(row.currentRound);
  const sentInCurrentRound = asCount(row.sentInCurrentRound);
  if (total === null || minSendCount === null || currentRound === null || sentInCurrentRound === null) {
    return null;
  }
  return { total, minSendCount, currentRound, sentInCurrentRound };
}

function originBase(): string {
  if (typeof window === "undefined") return "";
  return window.location.origin;
}

async function paintUi(): Promise<void> {
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      window.setTimeout(resolve, 0);
    });
  });
}

export function EmailDesk() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [recipients, setRecipients] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [uploadFailed, setUploadFailed] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [stats, setStats] = useState<RecipientStats | null>(null);
  const [results, setResults] = useState<RecipientResult[]>([]);
  const [origin, setOrigin] = useState("");
  const fileInput = useRef<HTMLInputElement | null>(null);

  const extracted = useMemo(() => extractEmails(recipients), [recipients]);

  async function refreshStatus() {
    try {
      const response = await fetch("/api/email/status", { cache: "no-store" });
      const payload: unknown = await response.json();
      const parsed = parseStatus(payload);
      if (!parsed) {
        setStatusError("Provider status could not be read.");
        return;
      }
      setStatus(parsed);
      setStatusError(null);
    } catch {
      setStatusError("Provider status could not be read.");
    }
  }

  async function refreshRecipients() {
    try {
      const response = await fetch("/api/email/recipients", { cache: "no-store" });
      const { payload, text } = await readRecipientUploadResponse(response);
      const parsed = parseRecipientStats(payload);
      if (!response.ok || !parsed) {
        setListError(recipientUploadErrorMessage(response.status, payload, text));
        return;
      }
      setStats(parsed);
      setListError(null);
    } catch (error) {
      const detail = error instanceof Error && error.message ? error.message : "network error";
      setListError(`The recipient list could not be read: ${detail}`);
    }
  }

  useEffect(() => {
    setOrigin(originBase());
    void refreshStatus();
    void refreshRecipients();
  }, []);

  const curlExample = useMemo(() => {
    const base = origin || "https://www.beigefield.com";
    const auth = status?.authRequired
      ? ` \\\n  -H "Authorization: Bearer $EMAIL_API_SECRET"`
      : "";
    return `curl -sS -X POST ${base}/api/email/send \\
  -H "Content-Type: application/json"${auth} \\
  -d '{
    "to": ["ada@example.com", "alan@example.com"]
  }'`;
  }, [origin, status?.authRequired]);

  const nodeExample = useMemo(() => {
    const base = origin || "https://www.beigefield.com";
    const authLine = status?.authRequired
      ? `    Authorization: \`Bearer \${process.env.EMAIL_API_SECRET}\`,\n`
      : "";
    return `const response = await fetch("${base}/api/email/send", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
${authLine}  },
  body: JSON.stringify({
    to: "ada@example.com",
  }),
});
console.log(await response.json());`;
  }, [origin, status?.authRequired]);

  const pythonExample = useMemo(() => {
    const base = origin || "https://www.beigefield.com";
    const auth = status?.authRequired
      ? `headers["Authorization"] = f"Bearer {os.environ['EMAIL_API_SECRET']}"\n`
      : "";
    return `import json, os, urllib.request

headers = {"Content-Type": "application/json"}
${auth}payload = {
    "to": ["ada@example.com"],
}
request = urllib.request.Request(
    "${base}/api/email/send",
    data=json.dumps(payload).encode(),
    headers=headers,
    method="POST",
)
print(urllib.request.urlopen(request).read().decode())`;
  }, [origin, status?.authRequired]);

  async function uploadSpreadsheet(file: File) {
    if (uploading) return;
    if (!isSpreadsheetFilename(file.name)) {
      setUploadFailed(true);
      setUploadNotice("Upload a .xlsx, .xls, or .csv spreadsheet.");
      return;
    }
    if (file.size > EMAIL_SPREADSHEET_CLIENT_MAX_BYTES) {
      setUploadFailed(true);
      setUploadNotice("The spreadsheet is larger than 40 MB.");
      return;
    }
    setUploading(true);
    setUploadFailed(false);
    setUploadNotice("Reading spreadsheet…");
    try {
      await paintUi();
      const parsed = await parseSpreadsheetFileInBrowser(file);
      if (!parsed.ok) {
        setUploadFailed(true);
        setUploadNotice(parsed.error);
        return;
      }

      setUploadNotice(formatRecipientUploadProgress(0, parsed.emails.length));
      const uploaded = await uploadRecipientEmailChunks(parsed.emails, {
        skipped: parsed.skipped,
        onProgress: ({ saved, total }) => {
          setUploadNotice(formatRecipientUploadProgress(saved, total));
        },
      });
      if (uploaded.totals) setStats(uploaded.totals);
      if (!uploaded.ok) {
        setUploadFailed(true);
        const savedNote =
          uploaded.saved > 0
            ? ` Saved ${uploaded.saved.toLocaleString("en-US")} of ${parsed.emails.length.toLocaleString("en-US")} before the error.`
            : "";
        setUploadNotice(`${uploaded.error}${savedNote}`);
        return;
      }
      setUploadNotice(formatRecipientUploadTotals(uploaded.totals));
      setListError(null);
    } catch (error) {
      setUploadFailed(true);
      const detail = error instanceof Error && error.message ? error.message : "The spreadsheet upload did not answer.";
      setUploadNotice(detail);
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void uploadSpreadsheet(file);
  }

  async function sendBurst() {
    if (sending) return;
    setSending(true);
    setNotice(null);

    try {
      const response = await fetch("/api/email/burst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json()) as SendResponse & { stats?: RecipientStats };
      setResults(payload.results ?? []);
      const parsedStats = parseRecipientStats(payload.stats);
      if (parsedStats) setStats(parsedStats);
      if (!response.ok || !payload.ok) {
        setNotice(payload.error || "Nothing was sent.");
      } else {
        setNotice(
          payload.failed
            ? `Burst sent ${payload.sent ?? 0} of ${BURST_SIZE}, failed ${payload.failed}.`
            : `Burst sent ${payload.sent ?? 0}.`,
        );
      }
      await refreshStatus();
      await refreshRecipients();
    } catch {
      setNotice("The burst request did not answer.");
    } finally {
      setSending(false);
    }
  }

  async function sendManual() {
    if (sending) return;
    setSending(true);
    setNotice(null);

    try {
      const response = await fetch("/api/email/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: extracted.length > 0 ? extracted : recipients,
        }),
      });
      const payload = (await response.json()) as SendResponse;
      setResults(payload.results ?? []);
      if (!response.ok || !payload.ok) {
        setNotice(payload.error || "Nothing was sent.");
      } else {
        setNotice(
          payload.failed
            ? `Sent ${payload.sent ?? 0}, failed ${payload.failed}.`
            : `Sent ${payload.sent ?? 0}.`,
        );
      }
      await refreshStatus();
    } catch {
      setNotice("The send request did not answer.");
    } finally {
      setSending(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (extracted.length > 0) {
      await sendManual();
      return;
    }
    await sendBurst();
  }

  const remaining = status?.limits.combined.remaining ?? 0;
  const todayCap = status
    ? PROVIDERS.reduce(
        (sum, id) => sum + (status[id] ? status.limits[id].safeCap : 0),
        0,
      )
    : 0;

  return (
    <>
      <p className="email-remaining" aria-live="polite">
        {status
          ? `${remaining} / ${todayCap} left today`
          : "Checking today’s remaining sends"}
      </p>
      {statusError ? <p className="ton-error">{statusError}</p> : null}

      <label
        className="email-drop"
        data-dragging={dragging ? "yes" : "no"}
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          event.preventDefault();
          setDragging(false);
        }}
        onDrop={onDrop}
      >
        <span className="ton-kicker">Opt-in list</span>
        <strong>{uploading ? "Reading spreadsheet…" : "Drop a spreadsheet here"}</strong>
        <span>Column B holds the email addresses. Accepts .xlsx, .xls, and .csv. Large files are read in the browser. Click to browse.</span>
        <input
          ref={fileInput}
          type="file"
          accept={SPREADSHEET_ACCEPT}
          disabled={uploading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void uploadSpreadsheet(file);
          }}
        />
      </label>
      {uploadNotice ? <p className={uploadFailed ? "ton-error" : "ton-good"}>{uploadNotice}</p> : null}
      {listError && !uploadNotice ? <p className="ton-error">{listError}</p> : null}
      {stats || !listError ? (
        <p className="email-remaining" aria-live="polite">
          {stats
            ? `${stats.total} recipients · round ${stats.currentRound || 1} · ${stats.sentInCurrentRound} sent this round`
            : "Checking the recipient list"}
        </p>
      ) : null}
      {stats && stats.total < BURST_SIZE ? (
        <p className="ton-error">
          A burst sends exactly {BURST_SIZE} emails. The list has {stats.total}{" "}
          {stats.total === 1 ? "recipient" : "recipients"}. Upload at least {BURST_SIZE} addresses
          before sending.
        </p>
      ) : null}

      <form className="ton-form email-simple" onSubmit={(event) => void onSubmit(event)}>
        <label className="ton-field">
          <span>Emails</span>
          <textarea
            name="to"
            value={recipients}
            onChange={(event) => setRecipients(event.target.value)}
            placeholder="ada@example.com, alan@example.com"
          />
        </label>
        <p className="ton-hint">
          {extracted.length === 0
            ? "Paste addresses to send those, or leave this blank to send the next 40 from the stored list."
            : `${extracted.length} ${extracted.length === 1 ? "address" : "addresses"} ready.`}
        </p>
        <div className="email-preview">
          <p className="ton-kicker">Subject</p>
          <p className="email-preview-subject">{EMAIL_HARDCODED_SUBJECT}</p>
          <p className="ton-kicker">Message</p>
          {PREVIEW_PARAGRAPHS.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <div className="ton-submit">
          <button
            className="ton-button"
            type="submit"
            disabled={sending || (extracted.length === 0 && (!stats || stats.total < BURST_SIZE))}
          >
            {sending ? "Sending" : extracted.length > 0 ? "Send" : `Send ${BURST_SIZE}`}
          </button>
        </div>
      </form>

      {notice ? <p className={results.some((row) => row.failed) ? "ton-error" : "ton-good"}>{notice}</p> : null}
      {results.length > 0 ? (
        <ol className="email-log">
          {results.map((row) => (
            <li key={`${row.to}-${row.messageId ?? row.error ?? "result"}`}>
              <span className="ton-mono">{row.to}</span>
              {" · "}
              {row.sent ? "sent" : "failed"}
              {row.provider ? ` · ${row.provider}` : ""}
              {row.messageId ? ` · ${row.messageId}` : ""}
              {row.error ? ` · ${row.error}` : ""}
            </li>
          ))}
        </ol>
      ) : null}

      <details className="email-fold" id="limits">
        <summary>API & Limits</summary>
        <p className="ton-section-copy">
          Free tiers total 1,450/day. This desk stops one send early on each
          provider, 1,439/day combined. Counts use the UTC day
          {status ? ` (${status.day} ${status.dayTimezone})` : ""}.
        </p>
        <div className="email-badges">
          {PROVIDERS.map((id) => (
            <StatusBadge
              key={id}
              name={PROVIDER_LABEL[id]}
              ready={status?.[id] ?? false}
              limit={status?.limits[id]}
              fallbackCap={FALLBACK_CAP[id]}
              fallbackFree={FALLBACK_FREE[id]}
            />
          ))}
          <article className="email-badge">
            <p className="ton-kicker">Combined</p>
            <p className="email-badge-cap">1439/day safe</p>
            <p className="ton-hint">
              Free tier 1450/day.{" "}
              {status
                ? `${status.limits.combined.sentToday} sent, ${status.limits.combined.remaining} left today.`
                : "Waiting for status."}
            </p>
          </article>
        </div>
        <p className="ton-hint">
          {status
            ? `Default sender ${status.fromAddress ?? "is not set"}${
                status.fromName ? ` · ${status.fromName}` : ""
              }. API secret ${status.authRequired ? "is required for scripts" : "is off"}. Counts are tracked in ${
                status.tracking === "supabase" ? "Supabase" : "this server process"
              }.`
            : "Reading provider status."}
        </p>
        <p className="ton-section-copy">
          POST <span className="ton-mono">/api/email/send</span> with{" "}
          <span className="ton-mono">to</span>. Subject and message default to the
          hardcoded copy when omitted. Status is at{" "}
          <span className="ton-mono">GET /api/email/status</span>.
          Provider may be auto, brevo, mailjet, resend, resend2, resend3, resend4, resend5, mailtrap, mailgun, maileroo, or elasticemail.
        </p>
        <ScriptBlock label="curl" value={curlExample} />
        <ScriptBlock label="Node" value={nodeExample} />
        <ScriptBlock label="Python" value={pythonExample} />
      </details>
    </>
  );
}

function StatusBadge({
  name,
  ready,
  limit,
  fallbackCap,
  fallbackFree,
}: {
  name: string;
  ready: boolean;
  limit?: ProviderLimit;
  fallbackCap: number;
  fallbackFree: number;
}) {
  const cap = limit?.safeCap ?? fallbackCap;
  const free = limit?.freeDaily ?? fallbackFree;
  return (
    <article className="email-badge" data-ready={ready ? "yes" : "no"}>
      <p className="ton-kicker">{name}</p>
      <p className="email-badge-cap">{cap}/day safe</p>
      <p className="ton-hint">
        {ready ? "Configured" : "Not configured"} · free tier {free}/day
        {limit ? ` · ${limit.sentToday} sent, ${limit.remaining} left` : ""}
      </p>
    </article>
  );
}

function ScriptBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="ton-source">
      <div className="ton-step-head">
        <p className="ton-kicker">{label}</p>
        <CopyButton value={value} />
      </div>
      <pre className="ton-code">{value}</pre>
    </div>
  );
}
