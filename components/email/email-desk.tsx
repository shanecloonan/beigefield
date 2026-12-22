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
const EMAIL_SEND_LOG_PAGE_SIZE = 20;

type EmailSendLogModeFilter = "all" | "single" | "burst";
type EmailSendLogStatusFilter = "all" | "sent" | "failed";
type EmailDeliveryStatusFilter =
  | "all"
  | "pending"
  | "delivered"
  | "bounced"
  | "complained"
  | "delivery_delayed"
  | "opened"
  | "clicked"
  | "sent"
  | "suppressed";

type EmailSendLogEntry = {
  id: number;
  recipientEmail: string;
  subject: string;
  body: string;
  mode: "single" | "burst";
  status: "sent" | "failed";
  resendId: string | null;
  errorMessage: string | null;
  sentAt: string;
  deliveryStatus: string | null;
  deliveryUpdatedAt: string | null;
};

type EmailDeliverySummary = {
  total: number;
  sent: number;
  failed: number;
  delivered: number;
  bounced: number;
  complained: number;
  delivery_delayed: number;
  opened: number;
  pending: number;
};

type DeliverySyncResult = {
  ok: boolean;
  synced?: number;
  accountsChecked?: number;
  counts?: Record<string, number>;
  errors?: string[];
  error?: string;
};

const SPREADSHEET_ACCEPT = ".xlsx,.xls,.csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";

const PROVIDERS = [
  "brevo",
  "mailjet",
  "resend",
  "resend2",
  "resend3",
  "resend4",
  "resend5",
  "resend6",
  "resend7",
  "resend8",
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
  resend6: "Resend 6",
  resend7: "Resend 7",
  resend8: "Resend 8",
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
  resend6: 99,
  resend7: 99,
  resend8: 99,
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
  resend6: 100,
  resend7: 100,
  resend8: 100,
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

type SendLogFilters = {
  email: string;
  query: string;
  status: EmailSendLogStatusFilter;
  mode: EmailSendLogModeFilter;
  delivery: EmailDeliveryStatusFilter;
  from: string;
  to: string;
};

type SendLogPage = {
  rows: EmailSendLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: EmailDeliverySummary;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PREVIEW_PARAGRAPHS = EMAIL_HARDCODED_BODY.split(/\n{2,}/);
const EMPTY_FILTERS: SendLogFilters = {
  email: "",
  query: "",
  status: "all",
  mode: "all",
  delivery: "all",
  from: "",
  to: "",
};

const EMPTY_SUMMARY: EmailDeliverySummary = {
  total: 0,
  sent: 0,
  failed: 0,
  delivered: 0,
  bounced: 0,
  complained: 0,
  delivery_delayed: 0,
  opened: 0,
  pending: 0,
};

const DELIVERY_PILLS: Array<{
  key: Exclude<EmailDeliveryStatusFilter, "all" | "sent" | "suppressed" | "opened" | "clicked">;
  label: string;
  summaryKey: keyof EmailDeliverySummary;
}> = [
  { key: "delivered", label: "Delivered", summaryKey: "delivered" },
  { key: "bounced", label: "Bounced", summaryKey: "bounced" },
  { key: "complained", label: "Complained", summaryKey: "complained" },
  { key: "delivery_delayed", label: "Delayed", summaryKey: "delivery_delayed" },
  { key: "pending", label: "Pending", summaryKey: "pending" },
];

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

function parseSummary(value: unknown): EmailDeliverySummary {
  if (!value || typeof value !== "object") return EMPTY_SUMMARY;
  const row = value as Record<string, unknown>;
  return {
    total: asCount(row.total) ?? 0,
    sent: asCount(row.sent) ?? 0,
    failed: asCount(row.failed) ?? 0,
    delivered: asCount(row.delivered) ?? 0,
    bounced: asCount(row.bounced) ?? 0,
    complained: asCount(row.complained) ?? 0,
    delivery_delayed: asCount(row.delivery_delayed) ?? 0,
    opened: asCount(row.opened) ?? 0,
    pending: asCount(row.pending) ?? 0,
  };
}

function parseSendLogPage(value: unknown): SendLogPage | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (row.ok !== true || !Array.isArray(row.rows)) return null;
  const total = asCount(row.total);
  const page = asCount(row.page);
  const pageSize = asCount(row.pageSize);
  const pageCount = asCount(row.pageCount);
  if (total === null || page === null || pageSize === null || pageCount === null) return null;
  const rows: EmailSendLogEntry[] = [];
  for (const item of row.rows) {
    if (!item || typeof item !== "object") continue;
    const entry = item as Partial<EmailSendLogEntry>;
    if (
      typeof entry.id !== "number" ||
      typeof entry.recipientEmail !== "string" ||
      typeof entry.subject !== "string" ||
      typeof entry.body !== "string" ||
      (entry.mode !== "single" && entry.mode !== "burst") ||
      (entry.status !== "sent" && entry.status !== "failed") ||
      typeof entry.sentAt !== "string"
    ) {
      continue;
    }
    rows.push({
      id: entry.id,
      recipientEmail: entry.recipientEmail,
      subject: entry.subject,
      body: entry.body,
      mode: entry.mode,
      status: entry.status,
      resendId: typeof entry.resendId === "string" ? entry.resendId : null,
      errorMessage: typeof entry.errorMessage === "string" ? entry.errorMessage : null,
      sentAt: entry.sentAt,
      deliveryStatus: typeof entry.deliveryStatus === "string" ? entry.deliveryStatus : null,
      deliveryUpdatedAt: typeof entry.deliveryUpdatedAt === "string" ? entry.deliveryUpdatedAt : null,
    });
  }
  return { rows, total, page, pageSize, pageCount, summary: parseSummary(row.summary) };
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

function formatLocalTimestamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function previewSnippet(body: string): string {
  return body.replace(/\s+/g, " ").trim();
}

function deliveryLabel(row: Pick<EmailSendLogEntry, "status" | "deliveryStatus">): string {
  if (row.deliveryStatus === "delivery_delayed") return "Delayed";
  if (row.deliveryStatus && row.deliveryStatus !== "sent") {
    return row.deliveryStatus.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  }
  if (row.status === "failed") return "—";
  return "Pending";
}

function deliveryTone(row: Pick<EmailSendLogEntry, "status" | "deliveryStatus">): string {
  if (row.deliveryStatus && row.deliveryStatus !== "sent") return row.deliveryStatus;
  if (row.status === "failed") return "none";
  return "pending";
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
  const [uploadProgress, setUploadProgress] = useState<{ saved: number; total: number } | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [stats, setStats] = useState<RecipientStats | null>(null);
  const [results, setResults] = useState<RecipientResult[]>([]);
  const [origin, setOrigin] = useState("");
  const [logFilters, setLogFilters] = useState<SendLogFilters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<SendLogFilters>(EMPTY_FILTERS);
  const [logPage, setLogPage] = useState(1);
  const [logs, setLogs] = useState<SendLogPage | null>(null);
  const [logError, setLogError] = useState<string | null>(null);
  const [logLoading, setLogLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncFailed, setSyncFailed] = useState(false);
  const [inspected, setInspected] = useState<EmailSendLogEntry | null>(null);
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

  async function refreshLogs(page = logPage, filters = appliedFilters) {
    setLogLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.email.trim()) params.set("email", filters.email.trim());
      if (filters.query.trim()) params.set("q", filters.query.trim());
      params.set("status", filters.status);
      params.set("mode", filters.mode);
      params.set("delivery", filters.delivery);
      if (filters.from) params.set("from", filters.from);
      if (filters.to) params.set("to", filters.to);
      params.set("page", String(page));
      params.set("pageSize", String(EMAIL_SEND_LOG_PAGE_SIZE));
      const response = await fetch(`/api/email/logs?${params.toString()}`, { cache: "no-store" });
      const payload: unknown = await response.json();
      const parsed = parseSendLogPage(payload);
      if (!response.ok || !parsed) {
        const error =
          payload && typeof payload === "object" && typeof (payload as { error?: unknown }).error === "string"
            ? (payload as { error: string }).error
            : "The send log could not be read.";
        setLogError(error);
        return;
      }
      setLogs(parsed);
      setLogError(null);
    } catch {
      setLogError("The send log could not be read.");
    } finally {
      setLogLoading(false);
    }
  }

  useEffect(() => {
    setOrigin(originBase());
    void Promise.all([refreshStatus(), refreshRecipients(), refreshLogs(1, EMPTY_FILTERS)]);
    // Initial desk load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    setUploadProgress(null);
    setUploadNotice("Reading spreadsheet…");
    try {
      await paintUi();
      const parsed = await parseSpreadsheetFileInBrowser(file);
      if (!parsed.ok) {
        setUploadFailed(true);
        setUploadNotice(parsed.error);
        return;
      }

      setUploadProgress({ saved: 0, total: parsed.emails.length });
      setUploadNotice(formatRecipientUploadProgress(0, parsed.emails.length));
      const uploaded = await uploadRecipientEmailChunks(parsed.emails, {
        skipped: parsed.skipped,
        onProgress: ({ saved, total }) => {
          setUploadProgress({ saved, total });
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
      await refreshLogs(1, appliedFilters);
      setLogPage(1);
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
      await refreshLogs(1, appliedFilters);
      setLogPage(1);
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

  function applyLogFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedFilters(logFilters);
    setLogPage(1);
    void refreshLogs(1, logFilters);
  }

  function resetLogFilters() {
    setLogFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setLogPage(1);
    void refreshLogs(1, EMPTY_FILTERS);
  }

  function toggleDeliveryFilter(delivery: EmailDeliveryStatusFilter) {
    const nextDelivery = appliedFilters.delivery === delivery ? "all" : delivery;
    const next = { ...appliedFilters, delivery: nextDelivery };
    setLogFilters((current) => ({ ...current, delivery: nextDelivery }));
    setAppliedFilters(next);
    setLogPage(1);
    void refreshLogs(1, next);
  }

  async function syncDelivery() {
    if (syncing) return;
    setSyncing(true);
    setSyncNotice(null);
    try {
      const response = await fetch("/api/email/sync-delivery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const payload = (await response.json()) as DeliverySyncResult;
      if (!response.ok || !payload.ok) {
        setSyncFailed(true);
        setSyncNotice(payload.error || payload.errors?.[0] || "Delivery status could not be synced.");
        return;
      }
      const counts = payload.counts ?? {};
      const parts = [
        `${payload.synced ?? 0} synced`,
        `${payload.accountsChecked ?? 0} ${(payload.accountsChecked ?? 0) === 1 ? "account" : "accounts"}`,
        `${counts.delivered ?? 0} delivered`,
        `${counts.bounced ?? 0} bounced`,
        `${counts.complained ?? 0} complained`,
      ];
      if (payload.errors && payload.errors.length > 0) parts.push(payload.errors[0] ?? "");
      setSyncFailed(Boolean(payload.errors && payload.errors.length > 0));
      setSyncNotice(`Last synced: ${parts.filter(Boolean).join(" · ")}`);
      await refreshLogs(1, appliedFilters);
      setLogPage(1);
    } catch {
      setSyncFailed(true);
      setSyncNotice("The delivery sync request did not answer.");
    } finally {
      setSyncing(false);
    }
  }

  function goToLogPage(nextPage: number) {
    const pageCount = logs?.pageCount ?? 1;
    const page = Math.min(Math.max(1, nextPage), pageCount);
    setLogPage(page);
    void refreshLogs(page, appliedFilters);
  }

  const remaining = status?.limits.combined.remaining ?? 0;
  const todayCap = status
    ? PROVIDERS.reduce(
        (sum, id) => sum + (status[id] ? status.limits[id].safeCap : 0),
        0,
      )
    : 0;
  const uploadPercent =
    uploadProgress && uploadProgress.total > 0
      ? Math.min(100, Math.round((uploadProgress.saved / uploadProgress.total) * 100))
      : uploading
        ? 8
        : 0;

  return (
    <div className="email-desk">
      <section className="email-stats" aria-label="Desk totals">
        <article className="email-stat">
          <p className="ton-kicker">Left today</p>
          <p className="email-stat-value">{status ? remaining.toLocaleString("en-US") : "—"}</p>
          <p className="email-remaining" aria-live="polite">
            {status
              ? `${remaining} / ${todayCap} left today`
              : "Checking today’s remaining sends"}
          </p>
        </article>
        <article className="email-stat">
          <p className="ton-kicker">Recipients</p>
          <p className="email-stat-value">{stats ? stats.total.toLocaleString("en-US") : "—"}</p>
          <p className="email-remaining" aria-live="polite">
            {stats
              ? `${stats.total} recipients · round ${stats.currentRound || 1} · ${stats.sentInCurrentRound} sent this round`
              : "Checking the recipient list"}
          </p>
        </article>
        <article className="email-stat">
          <p className="ton-kicker">Current round</p>
          <p className="email-stat-value">{stats ? stats.currentRound || 1 : "—"}</p>
          <p className="ton-hint">
            {stats
              ? `${stats.sentInCurrentRound.toLocaleString("en-US")} sent this round`
              : "Waiting for the stored list."}
          </p>
        </article>
        <article className="email-stat">
          <p className="ton-kicker">Send log</p>
          <p className="email-stat-value">{logs ? logs.total.toLocaleString("en-US") : "—"}</p>
          <p className="ton-hint">Permanent history of every send attempt.</p>
        </article>
      </section>
      {statusError ? <p className="ton-error">{statusError}</p> : null}

      <label
        className="email-drop"
        data-dragging={dragging ? "yes" : "no"}
        data-uploading={uploading ? "yes" : "no"}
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
        <span className="email-drop-copy">Column B holds the email addresses. Accepts .xlsx, .xls, and .csv. Large files are read in the browser. Click to browse.</span>
        {uploading || uploadProgress ? (
          <span className="email-progress" aria-hidden="true">
            <span className="email-progress-bar" style={{ width: `${uploadPercent}%` }} />
          </span>
        ) : null}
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
      {stats && stats.total < BURST_SIZE ? (
        <p className="ton-error">
          A burst sends exactly {BURST_SIZE} emails. The list has {stats.total}{" "}
          {stats.total === 1 ? "recipient" : "recipients"}. Upload at least {BURST_SIZE} addresses
          before sending.
        </p>
      ) : null}

      <div className="email-compose">
        <form className="ton-form email-simple" onSubmit={(event) => void onSubmit(event)}>
          <div className="email-panel">
            <p className="ton-kicker">Single send</p>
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
            <div className="email-actions">
              <button
                className="ton-button"
                type="submit"
                disabled={sending || (extracted.length === 0 && (!stats || stats.total < BURST_SIZE))}
              >
                {sending ? "Sending" : extracted.length > 0 ? "Send" : `Send ${BURST_SIZE}`}
              </button>
              <button
                className="ton-button ton-button-quiet"
                type="button"
                disabled={sending || !stats || stats.total < BURST_SIZE}
                onClick={() => void sendBurst()}
              >
                {sending ? "Sending" : `Burst ${BURST_SIZE}`}
              </button>
            </div>
          </div>
        </form>

        <aside className="email-preview">
          <p className="ton-kicker">Subject</p>
          <p className="email-preview-subject">{EMAIL_HARDCODED_SUBJECT}</p>
          <p className="ton-kicker">Message</p>
          {PREVIEW_PARAGRAPHS.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </aside>
      </div>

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

      <section className="email-history" aria-labelledby="email-history-title">
        <div className="email-history-head">
          <div>
            <p className="ton-kicker">Lookup</p>
            <h2 id="email-history-title">Send log</h2>
          </div>
          <div className="email-history-head-actions">
            <p className="ton-hint">
              {logs
                ? `${logs.total.toLocaleString("en-US")} matching ${logs.total === 1 ? "send" : "sends"}`
                : logLoading
                  ? "Reading the send log"
                  : "Search any address to see what it received."}
            </p>
            <button
              className="ton-button"
              type="button"
              disabled={syncing}
              onClick={() => void syncDelivery()}
            >
              {syncing ? (
                <>
                  <span className="email-spinner" aria-hidden="true" />
                  Syncing
                </>
              ) : (
                "Sync Delivery"
              )}
            </button>
          </div>
        </div>
        {syncNotice ? <p className={syncFailed ? "ton-error" : "ton-good"}>{syncNotice}</p> : null}

        <div className="email-delivery-stats" aria-label="Delivery totals">
          {DELIVERY_PILLS.map((pill) => {
            const active = appliedFilters.delivery === pill.key;
            const count = logs?.summary[pill.summaryKey] ?? 0;
            return (
              <button
                key={pill.key}
                className="email-delivery-stat"
                type="button"
                data-delivery={pill.key}
                data-active={active ? "yes" : "no"}
                aria-pressed={active}
                onClick={() => toggleDeliveryFilter(pill.key)}
              >
                <span className="ton-kicker">{pill.label}</span>
                <strong>{logs ? count.toLocaleString("en-US") : "—"}</strong>
              </button>
            );
          })}
        </div>

        <form className="email-filters" onSubmit={applyLogFilters}>
          <label className="ton-field">
            <span>Recipient</span>
            <input
              name="email"
              value={logFilters.email}
              onChange={(event) => setLogFilters((current) => ({ ...current, email: event.target.value }))}
              placeholder="ada@example.com"
              autoComplete="off"
            />
          </label>
          <label className="ton-field">
            <span>Subject or message</span>
            <input
              name="q"
              value={logFilters.query}
              onChange={(event) => setLogFilters((current) => ({ ...current, query: event.target.value }))}
              placeholder="Search subject or body"
              autoComplete="off"
            />
          </label>
          <label className="ton-field">
            <span>Status</span>
            <select
              name="status"
              value={logFilters.status}
              onChange={(event) =>
                setLogFilters((current) => ({
                  ...current,
                  status: event.target.value as EmailSendLogStatusFilter,
                }))
              }
            >
              <option value="all">All</option>
              <option value="sent">Sent</option>
              <option value="failed">Failed</option>
            </select>
          </label>
          <label className="ton-field">
            <span>Mode</span>
            <select
              name="mode"
              value={logFilters.mode}
              onChange={(event) =>
                setLogFilters((current) => ({
                  ...current,
                  mode: event.target.value as EmailSendLogModeFilter,
                }))
              }
            >
              <option value="all">All</option>
              <option value="single">Single</option>
              <option value="burst">Burst</option>
            </select>
          </label>
          <label className="ton-field">
            <span>Delivery</span>
            <select
              name="delivery"
              value={logFilters.delivery}
              onChange={(event) =>
                setLogFilters((current) => ({
                  ...current,
                  delivery: event.target.value as EmailDeliveryStatusFilter,
                }))
              }
            >
              <option value="all">All</option>
              <option value="pending">Pending</option>
              <option value="delivered">Delivered</option>
              <option value="bounced">Bounced</option>
              <option value="complained">Complained</option>
              <option value="delivery_delayed">Delayed</option>
              <option value="opened">Opened</option>
              <option value="clicked">Clicked</option>
              <option value="sent">Sent</option>
              <option value="suppressed">Suppressed</option>
            </select>
          </label>
          <label className="ton-field">
            <span>From</span>
            <input
              type="date"
              name="from"
              value={logFilters.from}
              onChange={(event) => setLogFilters((current) => ({ ...current, from: event.target.value }))}
            />
          </label>
          <label className="ton-field">
            <span>To</span>
            <input
              type="date"
              name="to"
              value={logFilters.to}
              onChange={(event) => setLogFilters((current) => ({ ...current, to: event.target.value }))}
            />
          </label>
          <div className="email-filter-actions">
            <button className="ton-button" type="submit" disabled={logLoading}>
              {logLoading ? "Searching" : "Search"}
            </button>
            <button className="ton-button ton-button-quiet" type="button" onClick={resetLogFilters}>
              Reset
            </button>
          </div>
        </form>

        {logError ? <p className="ton-error">{logError}</p> : null}

        <div className="email-history-table-wrap">
          <table className="email-history-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Recipient</th>
                <th>Subject</th>
                <th>Status</th>
                <th>Delivery</th>
                <th>Mode</th>
                <th>Message</th>
              </tr>
            </thead>
            <tbody>
              {(logs?.rows ?? []).map((row) => (
                <tr key={row.id}>
                  <td data-label="When">{formatLocalTimestamp(row.sentAt)}</td>
                  <td data-label="Recipient">
                    <span className="ton-mono">{row.recipientEmail}</span>
                  </td>
                  <td data-label="Subject">{row.subject}</td>
                  <td data-label="Status">
                    <span className="email-pill" data-status={row.status}>
                      {row.status}
                    </span>
                  </td>
                  <td data-label="Delivery">
                    <span className="email-pill" data-delivery={deliveryTone(row)}>
                      {deliveryLabel(row)}
                    </span>
                  </td>
                  <td data-label="Mode">
                    <span className="email-pill" data-mode={row.mode}>
                      {row.mode}
                    </span>
                  </td>
                  <td data-label="Message">
                    <button className="email-inspect" type="button" onClick={() => setInspected(row)}>
                      {previewSnippet(row.body).slice(0, 72) || "View message"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {logs && logs.rows.length === 0 ? (
            <p className="email-history-empty">No sends match these filters yet.</p>
          ) : null}
        </div>

        <div className="email-history-cards">
          {(logs?.rows ?? []).map((row) => (
            <article className="email-history-card" key={`card-${row.id}`}>
              <div className="email-history-card-top">
                <span className="email-pill" data-status={row.status}>
                  {row.status}
                </span>
                <span className="email-pill" data-delivery={deliveryTone(row)}>
                  {deliveryLabel(row)}
                </span>
                <span className="email-pill" data-mode={row.mode}>
                  {row.mode}
                </span>
              </div>
              <p className="ton-mono">{row.recipientEmail}</p>
              <p className="email-history-card-subject">{row.subject}</p>
              <p className="ton-hint">{formatLocalTimestamp(row.sentAt)}</p>
              <button className="email-inspect" type="button" onClick={() => setInspected(row)}>
                View full message
              </button>
            </article>
          ))}
        </div>

        <div className="email-pager">
          <button
            className="ton-button ton-button-quiet"
            type="button"
            disabled={logLoading || (logs?.page ?? 1) <= 1}
            onClick={() => goToLogPage((logs?.page ?? 1) - 1)}
          >
            Previous
          </button>
          <p className="ton-hint">
            Page {logs?.page ?? logPage} of {logs?.pageCount ?? 1}
          </p>
          <button
            className="ton-button ton-button-quiet"
            type="button"
            disabled={logLoading || (logs?.page ?? 1) >= (logs?.pageCount ?? 1)}
            onClick={() => goToLogPage((logs?.page ?? 1) + 1)}
          >
            Next
          </button>
        </div>
      </section>

      {inspected ? (
        <div className="email-inspector" role="dialog" aria-modal="true" aria-labelledby="email-inspector-title">
          <div className="email-inspector-card">
            <div className="email-history-head">
              <div>
                <p className="ton-kicker">Sent message</p>
                <h2 id="email-inspector-title">{inspected.subject}</h2>
              </div>
              <button className="ton-button ton-button-quiet" type="button" onClick={() => setInspected(null)}>
                Close
              </button>
            </div>
            <dl className="email-inspector-meta">
              <div>
                <dt>Recipient</dt>
                <dd className="ton-mono">{inspected.recipientEmail}</dd>
              </div>
              <div>
                <dt>When</dt>
                <dd>{formatLocalTimestamp(inspected.sentAt)}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <span className="email-pill" data-status={inspected.status}>
                    {inspected.status}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Delivery</dt>
                <dd>
                  <span className="email-pill" data-delivery={deliveryTone(inspected)}>
                    {deliveryLabel(inspected)}
                  </span>
                  {inspected.deliveryUpdatedAt ? ` · ${formatLocalTimestamp(inspected.deliveryUpdatedAt)}` : ""}
                </dd>
              </div>
              <div>
                <dt>Mode</dt>
                <dd>
                  <span className="email-pill" data-mode={inspected.mode}>
                    {inspected.mode}
                  </span>
                </dd>
              </div>
              {inspected.resendId ? (
                <div>
                  <dt>Message ID</dt>
                  <dd className="ton-mono">{inspected.resendId}</dd>
                </div>
              ) : null}
              {inspected.errorMessage ? (
                <div>
                  <dt>Error</dt>
                  <dd>{inspected.errorMessage}</dd>
                </div>
              ) : null}
            </dl>
            <pre className="email-inspector-body">{inspected.body}</pre>
          </div>
        </div>
      ) : null}

      <details className="email-fold" id="limits">
        <summary>API & Limits</summary>
        <p className="ton-section-copy">
          Free tiers total 1,750/day. This desk stops one send early on each
          provider, 1,736/day combined. Counts use the UTC day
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
            <p className="email-badge-cap">1736/day safe</p>
            <p className="ton-hint">
              Free tier 1750/day.{" "}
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
          <span className="ton-mono">GET /api/email/status</span>. Send history is at{" "}
          <span className="ton-mono">GET /api/email/logs</span>. Delivery
          sync is at <span className="ton-mono">POST /api/email/sync-delivery</span>.
          Resend webhooks post to <span className="ton-mono">POST /api/email/webhook</span>.
          Provider may be auto, brevo, mailjet, resend, resend2, resend3, resend4, resend5, resend6, resend7, resend8, mailtrap, mailgun, maileroo, or elasticemail.
        </p>
        <ScriptBlock label="curl" value={curlExample} />
        <ScriptBlock label="Node" value={nodeExample} />
        <ScriptBlock label="Python" value={pythonExample} />
      </details>
    </div>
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
