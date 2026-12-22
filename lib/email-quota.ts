/**
 * Daily send counters for /email.
 * Caps stay one below each provider's free-tier daily limit.
 * Days are UTC. Persist in Supabase when the service role and table exist;
 * otherwise count in this process.
 */

import { createServiceSupabaseClient } from "@/lib/eth-scanner/service-supabase";

export const EMAIL_DAY_TIMEZONE = "UTC";

export const EMAIL_PROVIDERS = [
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

export const EMAIL_RESEND_SLOTS = [
  "resend",
  "resend2",
  "resend3",
  "resend4",
  "resend5",
  "resend6",
  "resend7",
  "resend8",
] as const;

export const EMAIL_FREE_DAILY = {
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
} as const;

export const EMAIL_SAFE_CAP = {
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
} as const;

export const EMAIL_COMBINED_FREE_DAILY = EMAIL_PROVIDERS.reduce(
  (sum, provider) => sum + EMAIL_FREE_DAILY[provider],
  0,
);
export const EMAIL_COMBINED_SAFE_CAP = EMAIL_PROVIDERS.reduce(
  (sum, provider) => sum + EMAIL_SAFE_CAP[provider],
  0,
);

export type EmailProviderId = (typeof EMAIL_PROVIDERS)[number];
export type EmailResendSlotId = (typeof EMAIL_RESEND_SLOTS)[number];
export type EmailQuotaTracking = "supabase" | "memory";

export type EmailQuotaSnapshot = {
  day: string;
  dayTimezone: typeof EMAIL_DAY_TIMEZONE;
  tracking: EmailQuotaTracking;
} & Record<EmailProviderId, number>;

export type EmailQuotaStore = {
  snapshot(day: string): Promise<EmailQuotaSnapshot>;
  reserve(provider: EmailProviderId, day: string, cap: number): Promise<boolean>;
  release(provider: EmailProviderId, day: string): Promise<void>;
  exhaust(provider: EmailProviderId, day: string, cap: number): Promise<void>;
};

type DayCounts = Record<EmailProviderId, number>;

const processMemoryDays = new Map<string, DayCounts>();

export function isEmailProviderId(value: unknown): value is EmailProviderId {
  return typeof value === "string" && (EMAIL_PROVIDERS as readonly string[]).includes(value);
}

export function isEmailResendSlot(value: unknown): value is EmailResendSlotId {
  return typeof value === "string" && (EMAIL_RESEND_SLOTS as readonly string[]).includes(value);
}

function emptyCounts(): DayCounts {
  return {
    brevo: 0,
    mailjet: 0,
    resend: 0,
    resend2: 0,
    resend3: 0,
    resend4: 0,
    resend5: 0,
    resend6: 0,
    resend7: 0,
    resend8: 0,
    mailtrap: 0,
    mailgun: 0,
    maileroo: 0,
    elasticemail: 0,
  };
}

function memoryCounts(days: Map<string, DayCounts>, day: string): DayCounts {
  const current = days.get(day);
  if (current) return current;
  const created = emptyCounts();
  days.set(day, created);
  return created;
}

function snapshotFromCounts(
  day: string,
  tracking: EmailQuotaTracking,
  counts: DayCounts,
): EmailQuotaSnapshot {
  return {
    day,
    dayTimezone: EMAIL_DAY_TIMEZONE,
    tracking,
    ...counts,
  };
}

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function createMemoryEmailQuotaStore(
  days: Map<string, DayCounts> = new Map(),
): EmailQuotaStore {
  return {
    async snapshot(day) {
      return snapshotFromCounts(day, "memory", memoryCounts(days, day));
    },
    async reserve(provider, day, cap) {
      const counts = memoryCounts(days, day);
      if (counts[provider] >= cap) return false;
      counts[provider] += 1;
      return true;
    },
    async release(provider, day) {
      const counts = memoryCounts(days, day);
      counts[provider] = Math.max(0, counts[provider] - 1);
    },
    async exhaust(provider, day, cap) {
      const counts = memoryCounts(days, day);
      counts[provider] = Math.max(counts[provider], cap);
    },
  };
}

export function resetMemoryEmailQuota(): void {
  processMemoryDays.clear();
}

function asCount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
    return Math.max(0, Math.floor(Number(value)));
  }
  return null;
}

export function createSupabaseEmailQuotaStore(
  env: NodeJS.ProcessEnv = process.env,
): EmailQuotaStore | null {
  const client = createServiceSupabaseClient(env);
  if (!client) return null;

  const memory = createMemoryEmailQuotaStore(processMemoryDays);
  let remoteOk = true;

  async function fallbackSnapshot(day: string): Promise<EmailQuotaSnapshot> {
    remoteOk = false;
    return memory.snapshot(day);
  }

  return {
    async snapshot(day) {
      if (!remoteOk) return memory.snapshot(day);
      try {
        const { data, error } = await client
          .from("email_daily_sends")
          .select("provider,sent_count")
          .eq("day", day);
        if (error) return fallbackSnapshot(day);
        const counts = emptyCounts();
        for (const row of data ?? []) {
          const provider = row && typeof row === "object" ? (row as { provider?: unknown }).provider : null;
          const sent = row && typeof row === "object" ? asCount((row as { sent_count?: unknown }).sent_count) : null;
          if (isEmailProviderId(provider) && sent !== null) {
            counts[provider] = sent;
          }
        }
        return snapshotFromCounts(day, "supabase", counts);
      } catch {
        return fallbackSnapshot(day);
      }
    },
    async reserve(provider, day, cap) {
      if (!remoteOk) return memory.reserve(provider, day, cap);
      try {
        const { data, error } = await client.rpc("email_reserve_daily_send", {
          p_provider: provider,
          p_day: day,
          p_cap: cap,
        });
        if (error) {
          remoteOk = false;
          return memory.reserve(provider, day, cap);
        }
        return asCount(data) !== null;
      } catch {
        remoteOk = false;
        return memory.reserve(provider, day, cap);
      }
    },
    async release(provider, day) {
      if (!remoteOk) {
        await memory.release(provider, day);
        return;
      }
      try {
        const { error } = await client.rpc("email_release_daily_send", {
          p_provider: provider,
          p_day: day,
        });
        if (error) {
          remoteOk = false;
          await memory.release(provider, day);
        }
      } catch {
        remoteOk = false;
        await memory.release(provider, day);
      }
    },
    async exhaust(provider, day, cap) {
      if (!remoteOk) {
        await memory.exhaust(provider, day, cap);
        return;
      }
      try {
        const { error } = await client.rpc("email_exhaust_daily_send", {
          p_provider: provider,
          p_day: day,
          p_cap: cap,
        });
        if (error) {
          remoteOk = false;
          await memory.exhaust(provider, day, cap);
        }
      } catch {
        remoteOk = false;
        await memory.exhaust(provider, day, cap);
      }
    },
  };
}

let processStore: EmailQuotaStore | null = null;

export function getEmailQuotaStore(env: NodeJS.ProcessEnv = process.env): EmailQuotaStore {
  if (processStore) return processStore;
  processStore = createSupabaseEmailQuotaStore(env) ?? createMemoryEmailQuotaStore(processMemoryDays);
  return processStore;
}

export function setEmailQuotaStoreForTests(store: EmailQuotaStore | null): void {
  processStore = store;
}

export function remainingFor(provider: EmailProviderId, sent: number): number {
  return Math.max(0, EMAIL_SAFE_CAP[provider] - sent);
}
