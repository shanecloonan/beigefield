/**
 * Opt-in recipient list for /email bursts.
 * Persist in Supabase with the service role. Uploads insert new addresses
 * and never reset send_count or last_sent_at on rows that already exist.
 */

import { createServiceSupabaseClient } from "@/lib/eth-scanner/service-supabase";

export const EMAIL_BURST_SIZE = 40;

export type EmailRecipientStats = {
  total: number;
  minSendCount: number;
  currentRound: number;
  sentInCurrentRound: number;
};

export type EmailRecipientUpsertResult = EmailRecipientStats & {
  parsed: number;
  added: number;
  alreadyExisting: number;
};

export type EmailClaimedRecipient = {
  id: number;
  email: string;
};

export type EmailRecipientStore = {
  stats(): Promise<EmailRecipientStats>;
  upsert(emails: string[]): Promise<EmailRecipientUpsertResult>;
  claimBurst(limit?: number): Promise<EmailClaimedRecipient[]>;
  markSent(email: string): Promise<void>;
  releaseClaim(email: string): Promise<void>;
};

type MemoryRow = {
  id: number;
  email: string;
  sendCount: number;
  lastSentAt: string | null;
  claimedAt: string | null;
  createdAt: string;
};

function asCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Math.max(0, Math.floor(Number(value)));
  }
  return 0;
}

function asStats(value: unknown): EmailRecipientStats {
  const row = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const total = asCount(row.total);
  const minSendCount = asCount(row.minSendCount ?? row.min_send_count);
  const currentRound =
    row.currentRound !== undefined || row.current_round !== undefined
      ? asCount(row.currentRound ?? row.current_round)
      : total === 0
        ? 0
        : minSendCount + 1;
  return {
    total,
    minSendCount,
    currentRound,
    sentInCurrentRound: asCount(row.sentInCurrentRound ?? row.sent_in_current_round),
  };
}

export function statsFromRows(
  rows: Array<{ sendCount: number }>,
): EmailRecipientStats {
  const total = rows.length;
  if (total === 0) {
    return { total: 0, minSendCount: 0, currentRound: 0, sentInCurrentRound: 0 };
  }
  const minSendCount = rows.reduce((min, row) => Math.min(min, row.sendCount), rows[0]?.sendCount ?? 0);
  const sentInCurrentRound = rows.filter((row) => row.sendCount > minSendCount).length;
  return {
    total,
    minSendCount,
    currentRound: minSendCount + 1,
    sentInCurrentRound,
  };
}

function compareBurstOrder(left: MemoryRow, right: MemoryRow): number {
  if (left.sendCount !== right.sendCount) return left.sendCount - right.sendCount;
  if (left.lastSentAt === null && right.lastSentAt !== null) return -1;
  if (left.lastSentAt !== null && right.lastSentAt === null) return 1;
  if (left.lastSentAt && right.lastSentAt && left.lastSentAt !== right.lastSentAt) {
    return left.lastSentAt < right.lastSentAt ? -1 : 1;
  }
  if (left.createdAt !== right.createdAt) return left.createdAt < right.createdAt ? -1 : 1;
  return left.id - right.id;
}

export function createMemoryEmailRecipientStore(
  seed: Array<{ email: string; sendCount?: number; lastSentAt?: string | null }> = [],
): EmailRecipientStore {
  const rows: MemoryRow[] = [];
  let nextId = 1;
  const now = () => new Date().toISOString();

  for (const item of seed) {
    rows.push({
      id: nextId,
      email: item.email.trim().toLowerCase(),
      sendCount: item.sendCount ?? 0,
      lastSentAt: item.lastSentAt ?? null,
      claimedAt: null,
      createdAt: now(),
    });
    nextId += 1;
  }

  function snapshot(): EmailRecipientStats {
    return statsFromRows(rows.map((row) => ({ sendCount: row.sendCount })));
  }

  return {
    async stats() {
      return snapshot();
    },
    async upsert(emails) {
      const unique = [...new Set(emails.map((email) => email.trim().toLowerCase()).filter(Boolean))];
      let added = 0;
      let alreadyExisting = 0;
      for (const email of unique) {
        const existing = rows.find((row) => row.email === email);
        if (existing) {
          alreadyExisting += 1;
          continue;
        }
        rows.push({
          id: nextId,
          email,
          sendCount: 0,
          lastSentAt: null,
          claimedAt: null,
          createdAt: now(),
        });
        nextId += 1;
        added += 1;
      }
      return { parsed: unique.length, added, alreadyExisting, ...snapshot() };
    },
    async claimBurst(limit = EMAIL_BURST_SIZE) {
      if (rows.length < limit) return [];
      const picked = rows
        .filter((row) => row.claimedAt === null)
        .sort(compareBurstOrder)
        .slice(0, limit);
      if (picked.length < limit) return [];
      const claimedAt = now();
      for (const row of picked) row.claimedAt = claimedAt;
      return picked.map((row) => ({ id: row.id, email: row.email }));
    },
    async markSent(email) {
      const key = email.trim().toLowerCase();
      const row = rows.find((item) => item.email === key);
      if (!row) return;
      row.sendCount += 1;
      row.lastSentAt = now();
      row.claimedAt = null;
    },
    async releaseClaim(email) {
      const key = email.trim().toLowerCase();
      const row = rows.find((item) => item.email === key);
      if (row) row.claimedAt = null;
    },
  };
}

export function createSupabaseEmailRecipientStore(
  env: NodeJS.ProcessEnv = process.env,
): EmailRecipientStore | null {
  const client = createServiceSupabaseClient(env);
  if (!client) return null;

  return {
    async stats() {
      const { data, error } = await client.rpc("email_recipient_stats");
      if (error) throw new Error("Recipient stats could not be read from Supabase.");
      return asStats(data);
    },
    async upsert(emails) {
      const { data, error } = await client.rpc("email_upsert_recipients", { p_emails: emails });
      if (error) {
        throw new Error(error.message || "The recipient list could not be saved to Supabase.");
      }
      const stats = asStats(data);
      const row = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
      return {
        ...stats,
        parsed: asCount(row.parsed),
        added: asCount(row.added),
        alreadyExisting: asCount(row.alreadyExisting ?? row.already_existing),
      };
    },
    async claimBurst(limit = EMAIL_BURST_SIZE) {
      const { data, error } = await client.rpc("email_claim_burst_recipients", { p_limit: limit });
      if (error) throw new Error("The next burst could not be claimed from Supabase.");
      const claimed: EmailClaimedRecipient[] = [];
      for (const item of data ?? []) {
        if (!item || typeof item !== "object") continue;
        const row = item as { id?: unknown; email?: unknown };
        const id = typeof row.id === "number" ? row.id : Number(row.id);
        const email = typeof row.email === "string" ? row.email : "";
        if (Number.isFinite(id) && email) claimed.push({ id, email });
      }
      return claimed;
    },
    async markSent(email) {
      const { error } = await client.rpc("email_mark_recipient_sent", { p_email: email });
      if (error) throw new Error("A recipient send count could not be updated.");
    },
    async releaseClaim(email) {
      const { error } = await client.rpc("email_release_recipient_claim", { p_email: email });
      if (error) throw new Error("A recipient claim could not be released.");
    },
  };
}

let processStore: EmailRecipientStore | null = null;

export function getEmailRecipientStore(
  env: NodeJS.ProcessEnv = process.env,
): EmailRecipientStore | null {
  if (processStore) return processStore;
  return createSupabaseEmailRecipientStore(env);
}

export function setEmailRecipientStoreForTests(store: EmailRecipientStore | null): void {
  processStore = store;
}

export function recipientStoreConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return getEmailRecipientStore(env) !== null;
}
