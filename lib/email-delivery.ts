/**
 * Resend delivery sync and webhook handling for /email.
 * API keys and webhook secrets stay in the server environment.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import {
  getEmailSendLogStore,
  type EmailDeliveryEvent,
  type EmailSendLogStore,
} from "@/lib/email-send-log";
import { EMAIL_RESEND_SLOTS, type EmailResendSlotId } from "@/lib/email-quota";

export const RESEND_LIST_URL = "https://api.resend.com/emails";
export const RESEND_SYNC_PAGE_SIZE = 100;
export const RESEND_SYNC_MAX_PAGES = 5;
export const RESEND_SYNC_PAGE_DELAY_MS = 250;
export const RESEND_WEBHOOK_TOLERANCE_SEC = 300;

const RESEND_SLOT_KEYS: Record<EmailResendSlotId, string> = {
  resend: "RESEND_API_KEY",
  resend2: "RESEND_API_KEY_2",
  resend3: "RESEND_API_KEY_3",
  resend4: "RESEND_API_KEY_4",
  resend5: "RESEND_API_KEY_5",
  resend6: "RESEND_API_KEY_6",
  resend7: "RESEND_API_KEY_7",
  resend8: "RESEND_API_KEY_8",
};

const WEBHOOK_EVENT_STATUS: Record<string, string> = {
  "email.sent": "sent",
  "email.delivered": "delivered",
  "email.bounced": "bounced",
  "email.complained": "complained",
  "email.delivery_delayed": "delivery_delayed",
  "email.opened": "opened",
  "email.clicked": "clicked",
  "email.failed": "failed",
  "email.suppressed": "suppressed",
};

export type ResendSlotConfig = {
  slot: EmailResendSlotId;
  apiKey: string;
};

export type DeliverySyncCounts = {
  delivered: number;
  bounced: number;
  complained: number;
  delivery_delayed: number;
  opened: number;
  clicked: number;
  sent: number;
  other: number;
};

export type DeliverySyncResult = {
  ok: true;
  synced: number;
  accountsChecked: number;
  counts: DeliverySyncCounts;
  errors: string[];
};

export type DeliverySyncDeps = {
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  store?: EmailSendLogStore;
  sleep?: (ms: number) => Promise<void>;
  now?: Date;
};

function trimmed(value: string | undefined): string {
  return value?.trim() ?? "";
}

function emptyCounts(): DeliverySyncCounts {
  return {
    delivered: 0,
    bounced: 0,
    complained: 0,
    delivery_delayed: 0,
    opened: 0,
    clicked: 0,
    sent: 0,
    other: 0,
  };
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function configuredResendSlots(
  env: Record<string, string | undefined> = process.env,
): ResendSlotConfig[] {
  const slots: ResendSlotConfig[] = [];
  for (const slot of EMAIL_RESEND_SLOTS) {
    const apiKey = trimmed(env[RESEND_SLOT_KEYS[slot]]);
    if (apiKey) slots.push({ slot, apiKey });
  }
  return slots;
}

export function firstEmailAddress(value: unknown): string {
  if (typeof value === "string") {
    const match = value.match(/[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+/);
    return match?.[0]?.trim().toLowerCase() ?? value.trim().toLowerCase();
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const address = firstEmailAddress(item);
      if (address) return address;
    }
  }
  return "";
}

export function normalizeDeliveryStatus(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmedValue = value.trim().toLowerCase();
  if (!trimmedValue) return null;
  if (trimmedValue.startsWith("email.")) return trimmedValue.slice("email.".length);
  return trimmedValue;
}

function countStatus(counts: DeliverySyncCounts, status: string | null): void {
  if (status === "delivered") counts.delivered += 1;
  else if (status === "bounced") counts.bounced += 1;
  else if (status === "complained") counts.complained += 1;
  else if (status === "delivery_delayed") counts.delivery_delayed += 1;
  else if (status === "opened") counts.opened += 1;
  else if (status === "clicked") counts.clicked += 1;
  else if (status === "sent") counts.sent += 1;
  else counts.other += 1;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function eventFromResendListItem(
  item: unknown,
  slot: EmailResendSlotId,
  syncedAt: string,
): EmailDeliveryEvent | null {
  const row = asRecord(item);
  if (!row) return null;
  const resendId = asText(row.id);
  if (!resendId) return null;
  const toEmail = firstEmailAddress(row.to);
  const createdAt = asText(row.created_at) || syncedAt;
  return {
    resendId,
    toEmail,
    fromEmail: firstEmailAddress(row.from) || asText(row.from) || null,
    subject: asText(row.subject) || null,
    slotKey: slot,
    deliveryStatus: normalizeDeliveryStatus(row.last_event) ?? "sent",
    deliveryUpdatedAt: syncedAt,
    createdAt,
    deliveryMetadata: {
      source: "resend.list",
      slot,
      last_event: row.last_event ?? null,
      from: row.from ?? null,
      to: row.to ?? null,
      created_at: row.created_at ?? null,
      message_id: row.message_id ?? null,
    },
  };
}

export function eventFromResendWebhook(payload: unknown, receivedAt: string): EmailDeliveryEvent | null {
  const row = asRecord(payload);
  if (!row) return null;
  const type = asText(row.type);
  const status = WEBHOOK_EVENT_STATUS[type] ?? normalizeDeliveryStatus(type);
  if (!status || type.startsWith("email.") === false) return null;
  const data = asRecord(row.data) ?? {};
  const resendId = asText(data.email_id) || asText(data.id);
  if (!resendId) return null;
  return {
    resendId,
    toEmail: firstEmailAddress(data.to),
    fromEmail: firstEmailAddress(data.from) || asText(data.from) || null,
    subject: asText(data.subject) || null,
    slotKey: null,
    deliveryStatus: status,
    deliveryUpdatedAt: asText(row.created_at) || receivedAt,
    createdAt: asText(data.created_at) || asText(row.created_at) || receivedAt,
    deliveryMetadata: {
      source: "resend.webhook",
      type,
      data,
    },
  };
}

function decodeWebhookSecret(secret: string): Buffer {
  const raw = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  return Buffer.from(raw, "base64");
}

function signaturesMatch(expected: string, actual: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(actual);
  if (left.length !== right.length) {
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}

export function verifyResendWebhookSignature(input: {
  payload: string;
  secret: string;
  svixId: string | null;
  svixTimestamp: string | null;
  svixSignature: string | null;
  now?: Date;
}): boolean {
  const svixId = input.svixId?.trim() ?? "";
  const svixTimestamp = input.svixTimestamp?.trim() ?? "";
  const svixSignature = input.svixSignature?.trim() ?? "";
  if (!svixId || !svixTimestamp || !svixSignature || !input.secret.trim()) return false;

  const timestamp = Number(svixTimestamp);
  if (!Number.isFinite(timestamp)) return false;
  const nowSec = Math.floor((input.now ?? new Date()).getTime() / 1000);
  if (Math.abs(nowSec - timestamp) > RESEND_WEBHOOK_TOLERANCE_SEC) return false;

  const signedContent = `${svixId}.${svixTimestamp}.${input.payload}`;
  const expected = createHmac("sha256", decodeWebhookSecret(input.secret.trim()))
    .update(signedContent)
    .digest("base64");

  for (const part of svixSignature.split(" ")) {
    const signature = part.includes(",") ? part.slice(part.indexOf(",") + 1) : part;
    if (signature && signaturesMatch(expected, signature)) return true;
  }
  return false;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

async function fetchResendPage(input: {
  apiKey: string;
  after: string | null;
  fetchImpl: typeof fetch;
  sleep: (ms: number) => Promise<void>;
}): Promise<{ ok: true; data: unknown[]; hasMore: boolean } | { ok: false; error: string; retry: boolean }> {
  const url = new URL(RESEND_LIST_URL);
  url.searchParams.set("limit", String(RESEND_SYNC_PAGE_SIZE));
  if (input.after) url.searchParams.set("after", input.after);

  let lastError = "Resend did not answer.";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    let response: Response;
    try {
      response = await input.fetchImpl(url, {
        method: "GET",
        headers: {
          accept: "application/json",
          authorization: `Bearer ${input.apiKey}`,
        },
      });
    } catch (error) {
      lastError = error instanceof Error ? error.message : "Resend did not answer.";
      await input.sleep(RESEND_SYNC_PAGE_DELAY_MS * (attempt + 1));
      continue;
    }

    if (response.status === 429 || response.status >= 500) {
      lastError = `Resend returned HTTP ${response.status}.`;
      const retryAfter = Number(response.headers.get("retry-after"));
      const waitMs = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 500 * (attempt + 1);
      await input.sleep(waitMs);
      continue;
    }

    const payload = await readJson(response);
    if (!response.ok) {
      const message =
        payload && typeof payload === "object" && typeof (payload as { message?: unknown }).message === "string"
          ? (payload as { message: string }).message
          : `Resend returned HTTP ${response.status}.`;
      return { ok: false, error: message, retry: false };
    }

    const record = asRecord(payload);
    const data = Array.isArray(record?.data) ? record.data : Array.isArray(payload) ? payload : [];
    const hasMore = record?.has_more === true;
    return { ok: true, data, hasMore };
  }

  return { ok: false, error: lastError, retry: true };
}

export async function syncResendDelivery(deps: DeliverySyncDeps = {}): Promise<DeliverySyncResult> {
  const env = deps.env ?? process.env;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const store = deps.store ?? getEmailSendLogStore(env as NodeJS.ProcessEnv);
  const sleep = deps.sleep ?? sleepMs;
  const syncedAt = (deps.now ?? new Date()).toISOString();
  const slots = configuredResendSlots(env);
  const counts = emptyCounts();
  const errors: string[] = [];
  let synced = 0;

  for (const slot of slots) {
    let after: string | null = null;
    for (let page = 0; page < RESEND_SYNC_MAX_PAGES; page += 1) {
      if (page > 0) await sleep(RESEND_SYNC_PAGE_DELAY_MS);
      const listed = await fetchResendPage({
        apiKey: slot.apiKey,
        after,
        fetchImpl,
        sleep,
      });
      if (!listed.ok) {
        errors.push(`${slot.slot}: ${listed.error}`);
        break;
      }

      const events: EmailDeliveryEvent[] = [];
      for (const item of listed.data) {
        const event = eventFromResendListItem(item, slot.slot, syncedAt);
        if (!event) continue;
        events.push(event);
        countStatus(counts, event.deliveryStatus);
      }

      if (events.length > 0) {
        try {
          synced += await store.upsertDelivery(events);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Delivery events could not be saved.";
          errors.push(`${slot.slot}: ${message}`);
          break;
        }
      }

      const last = listed.data[listed.data.length - 1];
      const lastId = asRecord(last) ? asText(asRecord(last)?.id) : "";
      if (!listed.hasMore || !lastId) break;
      after = lastId;
    }
  }

  return {
    ok: true,
    synced,
    accountsChecked: slots.length,
    counts,
    errors,
  };
}

export async function applyResendWebhookEvent(
  payload: unknown,
  store: EmailSendLogStore = getEmailSendLogStore(),
  now: Date = new Date(),
): Promise<{ ok: true; ignored?: boolean; synced: number } | { ok: false; error: string }> {
  const event = eventFromResendWebhook(payload, now.toISOString());
  if (!event) return { ok: true, ignored: true, synced: 0 };
  try {
    const synced = await store.upsertDelivery([event]);
    return { ok: true, synced };
  } catch (error) {
    const message = error instanceof Error ? error.message : "The delivery event could not be saved.";
    return { ok: false, error: message };
  }
}
