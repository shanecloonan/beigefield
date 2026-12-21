/**
 * Permanent send history for /email.
 * Persist in Supabase with the service role. Logging never throws to callers
 * so a log write cannot undo a send or skip recipient send-count tracking.
 */

import { createServiceSupabaseClient } from "@/lib/eth-scanner/service-supabase";

export const EMAIL_SEND_LOG_PAGE_SIZE = 20;
export const EMAIL_SEND_LOG_PAGE_SIZE_MAX = 100;

export type EmailSendMode = "single" | "burst";
export type EmailSendLogStatus = "sent" | "failed";
export type EmailSendLogStatusFilter = "all" | EmailSendLogStatus;
export type EmailSendLogModeFilter = "all" | EmailSendMode;
export type EmailDeliveryStatus =
  | "sent"
  | "delivered"
  | "bounced"
  | "complained"
  | "delivery_delayed"
  | "opened"
  | "clicked"
  | "suppressed"
  | "failed"
  | "queued"
  | "scheduled"
  | "canceled";
export type EmailDeliveryStatusFilter = "all" | EmailDeliveryStatus | "pending";

export type EmailDeliverySummary = {
  total: number;
  sent: number;
  failed: number;
  delivered: number;
  bounced: number;
  complained: number;
  delivery_delayed: number;
  opened: number;
  clicked: number;
  pending: number;
};

export type EmailDeliveryEvent = {
  resendId: string;
  toEmail: string;
  fromEmail?: string | null;
  subject?: string | null;
  slotKey?: string | null;
  deliveryStatus: string | null;
  deliveryUpdatedAt?: string | null;
  createdAt?: string | null;
  deliveryMetadata?: unknown;
};

export type EmailSendLogEntry = {
  id: number;
  recipientEmail: string;
  subject: string;
  body: string;
  mode: EmailSendMode;
  status: EmailSendLogStatus;
  resendId: string | null;
  errorMessage: string | null;
  sentAt: string;
  deliveryStatus: string | null;
  deliveryUpdatedAt: string | null;
};

export type EmailSendLogWrite = {
  recipientEmail: string;
  subject: string;
  body: string;
  mode: EmailSendMode;
  status: EmailSendLogStatus;
  resendId?: string | null;
  errorMessage?: string | null;
  sentAt?: string;
};

export type EmailSendLogQuery = {
  email: string;
  query: string;
  status: EmailSendLogStatusFilter;
  mode: EmailSendLogModeFilter;
  delivery: EmailDeliveryStatusFilter;
  from: string | null;
  to: string | null;
  page: number;
  pageSize: number;
};

export type EmailSendLogPage = {
  rows: EmailSendLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  summary: EmailDeliverySummary;
};

export type EmailSendLogStore = {
  insert(rows: EmailSendLogWrite[]): Promise<void>;
  search(query: EmailSendLogQuery): Promise<EmailSendLogPage>;
  upsertDelivery(events: EmailDeliveryEvent[]): Promise<number>;
};

const DELIVERY_FILTERS = new Set<string>([
  "all",
  "pending",
  "sent",
  "delivered",
  "bounced",
  "complained",
  "delivery_delayed",
  "opened",
  "clicked",
  "suppressed",
  "failed",
]);

export function emptyDeliverySummary(): EmailDeliverySummary {
  return {
    total: 0,
    sent: 0,
    failed: 0,
    delivered: 0,
    bounced: 0,
    complained: 0,
    delivery_delayed: 0,
    opened: 0,
    clicked: 0,
    pending: 0,
  };
}

export function deliveryRank(status: string | null | undefined): number {
  switch ((status ?? "").trim().toLowerCase()) {
    case "clicked":
      return 50;
    case "opened":
      return 40;
    case "complained":
      return 35;
    case "bounced":
    case "suppressed":
      return 30;
    case "failed":
      return 28;
    case "delivered":
      return 20;
    case "delivery_delayed":
      return 10;
    case "sent":
      return 5;
    case "queued":
      return 4;
    case "scheduled":
      return 3;
    case "canceled":
      return 2;
    default:
      return 0;
  }
}

export function isPendingDelivery(row: Pick<EmailSendLogEntry, "status" | "deliveryStatus">): boolean {
  return row.status === "sent" && (row.deliveryStatus == null || row.deliveryStatus === "sent");
}

export function summarizeDelivery(rows: EmailSendLogEntry[]): EmailDeliverySummary {
  const summary = emptyDeliverySummary();
  summary.total = rows.length;
  for (const row of rows) {
    if (row.status === "sent") summary.sent += 1;
    if (row.status === "failed") summary.failed += 1;
    if (row.deliveryStatus === "delivered") summary.delivered += 1;
    if (row.deliveryStatus === "bounced") summary.bounced += 1;
    if (row.deliveryStatus === "complained") summary.complained += 1;
    if (row.deliveryStatus === "delivery_delayed") summary.delivery_delayed += 1;
    if (row.deliveryStatus === "opened" || row.deliveryStatus === "clicked") summary.opened += 1;
    if (row.deliveryStatus === "clicked") summary.clicked += 1;
    if (isPendingDelivery(row)) summary.pending += 1;
  }
  return summary;
}

function asCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Math.max(0, Math.floor(Number(value)));
  }
  return 0;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNullableText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function asIso(value: unknown): string | null {
  const text = asNullableText(value);
  if (!text) return null;
  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export function normalizeSendLogEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isEmailSendMode(value: unknown): value is EmailSendMode {
  return value === "single" || value === "burst";
}

export function isEmailSendLogStatus(value: unknown): value is EmailSendLogStatus {
  return value === "sent" || value === "failed";
}

export function parseDeliveryStatusFilter(value: string): EmailDeliveryStatusFilter {
  const normalized = value.trim().toLowerCase();
  if (!normalized || normalized === "all") return "all";
  return DELIVERY_FILTERS.has(normalized) ? (normalized as EmailDeliveryStatusFilter) : "all";
}

function parseDayBound(value: string, endOfDay: boolean): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return endOfDay ? `${trimmed}T23:59:59.999Z` : `${trimmed}T00:00:00.000Z`;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export function parseEmailSendLogQuery(input: URLSearchParams | Record<string, string | undefined>): EmailSendLogQuery {
  const read = (key: string): string => {
    if (input instanceof URLSearchParams) return input.get(key) ?? "";
    return input[key] ?? "";
  };

  const statusRaw = read("status").trim().toLowerCase();
  const modeRaw = read("mode").trim().toLowerCase();
  const page = Math.max(1, asCount(read("page") || "1") || 1);
  const requestedSize = asCount(read("pageSize") || read("limit") || String(EMAIL_SEND_LOG_PAGE_SIZE));
  const pageSize = Math.min(
    EMAIL_SEND_LOG_PAGE_SIZE_MAX,
    Math.max(1, requestedSize || EMAIL_SEND_LOG_PAGE_SIZE),
  );

  return {
    email: normalizeSendLogEmail(read("email") || read("recipient")),
    query: (read("q") || read("query") || read("content")).trim(),
    status: statusRaw === "sent" || statusRaw === "failed" ? statusRaw : "all",
    mode: modeRaw === "single" || modeRaw === "burst" ? modeRaw : "all",
    delivery: parseDeliveryStatusFilter(read("delivery") || read("deliveryStatus") || read("delivery_status")),
    from: parseDayBound(read("from"), false),
    to: parseDayBound(read("to"), true),
    page,
    pageSize,
  };
}

export function emailSendLogPageCount(total: number, pageSize: number): number {
  if (total <= 0) return 1;
  return Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
}

function matchesBaseQuery(row: EmailSendLogEntry, query: EmailSendLogQuery): boolean {
  if (query.email) {
    const haystack = row.recipientEmail.toLowerCase();
    if (haystack !== query.email && !haystack.includes(query.email)) return false;
  }
  if (query.query) {
    const needle = query.query.toLowerCase();
    const inSubject = row.subject.toLowerCase().includes(needle);
    const inBody = row.body.toLowerCase().includes(needle);
    if (!inSubject && !inBody) return false;
  }
  if (query.status !== "all" && row.status !== query.status) return false;
  if (query.mode !== "all" && row.mode !== query.mode) return false;
  if (query.from && row.sentAt < query.from) return false;
  if (query.to && row.sentAt > query.to) return false;
  return true;
}

function matchesDelivery(row: EmailSendLogEntry, delivery: EmailDeliveryStatusFilter): boolean {
  if (delivery === "all") return true;
  if (delivery === "pending") return isPendingDelivery(row);
  return row.deliveryStatus === delivery;
}

function asSummary(value: unknown, fallback: EmailDeliverySummary): EmailDeliverySummary {
  if (!value || typeof value !== "object") return fallback;
  const row = value as Record<string, unknown>;
  return {
    total: asCount(row.total),
    sent: asCount(row.sent),
    failed: asCount(row.failed),
    delivered: asCount(row.delivered),
    bounced: asCount(row.bounced),
    complained: asCount(row.complained),
    delivery_delayed: asCount(row.delivery_delayed ?? row.deliveryDelayed),
    opened: asCount(row.opened),
    clicked: asCount(row.clicked),
    pending: asCount(row.pending),
  };
}

function asEntry(value: unknown, fallbackId: number): EmailSendLogEntry | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const recipientEmail = normalizeSendLogEmail(asText(row.recipientEmail ?? row.recipient_email));
  const subject = asText(row.subject);
  const body = asText(row.body);
  const mode = row.mode;
  const status = row.status;
  const sentAtRaw = asText(row.sentAt ?? row.sent_at);
  if (!recipientEmail || !subject || !body || !isEmailSendMode(mode) || !isEmailSendLogStatus(status) || !sentAtRaw) {
    return null;
  }
  const idValue = row.id;
  const id = typeof idValue === "number" ? idValue : Number(idValue);
  return {
    id: Number.isFinite(id) ? id : fallbackId,
    recipientEmail,
    subject,
    body,
    mode,
    status,
    resendId: asNullableText(row.resendId ?? row.resend_id),
    errorMessage: asNullableText(row.errorMessage ?? row.error_message),
    sentAt: new Date(sentAtRaw).toISOString(),
    deliveryStatus: asNullableText(row.deliveryStatus ?? row.delivery_status),
    deliveryUpdatedAt: asIso(row.deliveryUpdatedAt ?? row.delivery_updated_at),
  };
}

function blankEntry(item: EmailSendLogWrite, id: number): EmailSendLogEntry {
  return {
    id,
    recipientEmail: normalizeSendLogEmail(item.recipientEmail),
    subject: item.subject,
    body: item.body,
    mode: item.mode,
    status: item.status,
    resendId: item.resendId?.trim() || null,
    errorMessage: item.errorMessage?.trim() || null,
    sentAt: item.sentAt ? new Date(item.sentAt).toISOString() : new Date().toISOString(),
    deliveryStatus: null,
    deliveryUpdatedAt: null,
  };
}

export function createMemoryEmailSendLogStore(
  seed: EmailSendLogWrite[] = [],
): EmailSendLogStore {
  const rows: EmailSendLogEntry[] = [];
  let nextId = 1;

  for (const item of seed) {
    rows.push(blankEntry(item, nextId));
    nextId += 1;
  }

  return {
    async insert(entries) {
      for (const item of entries) {
        const recipientEmail = normalizeSendLogEmail(item.recipientEmail);
        if (!recipientEmail || !item.subject || !item.body) continue;
        rows.push(blankEntry(item, nextId));
        nextId += 1;
      }
    },
    async search(query) {
      const base = rows.filter((row) => matchesBaseQuery(row, query));
      const matched = base
        .filter((row) => matchesDelivery(row, query.delivery))
        .sort((left, right) => {
          if (left.sentAt !== right.sentAt) return left.sentAt < right.sentAt ? 1 : -1;
          return right.id - left.id;
        });
      const offset = (query.page - 1) * query.pageSize;
      return {
        rows: matched.slice(offset, offset + query.pageSize),
        total: matched.length,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: emailSendLogPageCount(matched.length, query.pageSize),
        summary: summarizeDelivery(base),
      };
    },
    async upsertDelivery(events) {
      let upserted = 0;
      for (const event of events) {
        const resendId = event.resendId.trim();
        if (!resendId) continue;
        const nextStatus = event.deliveryStatus?.trim().toLowerCase() || null;
        const updatedAt = asIso(event.deliveryUpdatedAt) ?? new Date().toISOString();
        const existing = rows.find((row) => row.resendId === resendId);
        if (existing) {
          if (!nextStatus || deliveryRank(nextStatus) >= deliveryRank(existing.deliveryStatus)) {
            existing.deliveryStatus = nextStatus ?? existing.deliveryStatus;
            existing.deliveryUpdatedAt = nextStatus ? updatedAt : existing.deliveryUpdatedAt;
          }
          upserted += 1;
          continue;
        }
        const toEmail = normalizeSendLogEmail(event.toEmail);
        if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail) || toEmail.length > 254) continue;
        rows.push({
          id: nextId,
          recipientEmail: toEmail,
          subject: event.subject?.trim() || "(no subject)",
          body: "(synced from Resend)",
          mode: "single",
          status: "sent",
          resendId,
          errorMessage: null,
          sentAt: asIso(event.createdAt) ?? updatedAt,
          deliveryStatus: nextStatus,
          deliveryUpdatedAt: updatedAt,
        });
        nextId += 1;
        upserted += 1;
      }
      return upserted;
    },
  };
}

export function createSupabaseEmailSendLogStore(
  env: NodeJS.ProcessEnv = process.env,
): EmailSendLogStore | null {
  const client = createServiceSupabaseClient(env);
  if (!client) return null;

  return {
    async insert(entries) {
      if (entries.length === 0) return;
      const payload = entries.map((item) => ({
        recipient_email: normalizeSendLogEmail(item.recipientEmail),
        subject: item.subject,
        body: item.body,
        mode: item.mode,
        status: item.status,
        resend_id: item.resendId?.trim() || null,
        error_message: item.errorMessage?.trim() || null,
        sent_at: item.sentAt ?? new Date().toISOString(),
      }));
      const { error } = await client.rpc("email_insert_send_logs", { p_rows: payload });
      if (error) throw new Error("The send log could not be saved to Supabase.");
    },
    async search(query) {
      const { data, error } = await client.rpc("email_search_send_logs", {
        p_email: query.email || null,
        p_query: query.query || null,
        p_status: query.status,
        p_mode: query.mode,
        p_from: query.from,
        p_to: query.to,
        p_limit: query.pageSize,
        p_offset: (query.page - 1) * query.pageSize,
        p_delivery_status: query.delivery === "all" ? null : query.delivery,
      });
      if (error) throw new Error("The send log could not be read from Supabase.");
      const payload = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
      const rawRows = Array.isArray(payload.rows) ? payload.rows : [];
      const rows: EmailSendLogEntry[] = [];
      rawRows.forEach((item, index) => {
        const parsed = asEntry(item, index + 1);
        if (parsed) rows.push(parsed);
      });
      const total = asCount(payload.total);
      return {
        rows,
        total,
        page: query.page,
        pageSize: query.pageSize,
        pageCount: emailSendLogPageCount(total, query.pageSize),
        summary: asSummary(payload.summary, summarizeDelivery(rows)),
      };
    },
    async upsertDelivery(events) {
      if (events.length === 0) return 0;
      const payload = events.map((event) => ({
        resend_id: event.resendId,
        to_email: event.toEmail,
        from_email: event.fromEmail ?? null,
        subject: event.subject ?? null,
        slot_key: event.slotKey ?? null,
        delivery_status: event.deliveryStatus,
        delivery_updated_at: event.deliveryUpdatedAt ?? new Date().toISOString(),
        created_at: event.createdAt ?? null,
        delivery_metadata: event.deliveryMetadata ?? null,
      }));
      const { data, error } = await client.rpc("email_upsert_delivery_events", { p_events: payload });
      if (error) {
        throw new Error(
          "Delivery events could not be saved. Apply supabase/migrations/20261221060000_email_delivery_tracking.sql.",
        );
      }
      return asCount(data);
    },
  };
}

const processMemoryStore = createMemoryEmailSendLogStore();
let processStore: EmailSendLogStore | null = null;

export function getEmailSendLogStore(
  env: NodeJS.ProcessEnv = process.env,
): EmailSendLogStore {
  if (processStore) return processStore;
  return createSupabaseEmailSendLogStore(env) ?? processMemoryStore;
}

export function setEmailSendLogStoreForTests(store: EmailSendLogStore | null): void {
  processStore = store;
}

export function sendLogStoreTracking(
  env: NodeJS.ProcessEnv = process.env,
): "supabase" | "memory" {
  return createSupabaseEmailSendLogStore(env) ? "supabase" : "memory";
}

export async function recordEmailSendLogs(
  rows: EmailSendLogWrite[],
  store: EmailSendLogStore | null | undefined = getEmailSendLogStore(),
): Promise<void> {
  if (!store || rows.length === 0) return;
  try {
    await store.insert(rows);
  } catch {
    // Logging must never break a send or recipient send-count tracking.
  }
}
