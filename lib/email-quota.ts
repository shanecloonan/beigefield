/**
 * Daily send counters for /email.
 * Caps stay one below each provider's free-tier daily limit.
 * Days are UTC. Persist in Supabase when the service role and table exist;
 * otherwise count in this process.
 */

import { createServiceSupabaseClient } from "@/lib/eth-scanner/service-supabase";

export const EMAIL_DAY_TIMEZONE = "UTC";

export const EMAIL_PROVIDERS = ["brevo", "mailjet", "resend"] as const;

export const EMAIL_FREE_DAILY = {
  brevo: 300,
  mailjet: 200,
  resend: 100,
} as const;

export const EMAIL_SAFE_CAP = {
  brevo: 299,
  mailjet: 199,
  resend: 99,
} as const;

export const EMAIL_COMBINED_FREE_DAILY =
  EMAIL_FREE_DAILY.brevo + EMAIL_FREE_DAILY.mailjet + EMAIL_FREE_DAILY.resend;
export const EMAIL_COMBINED_SAFE_CAP =
  EMAIL_SAFE_CAP.brevo + EMAIL_SAFE_CAP.mailjet + EMAIL_SAFE_CAP.resend;

export type EmailProviderId = (typeof EMAIL_PROVIDERS)[number];
export type EmailQuotaTracking = "supabase" | "memory";

export type EmailQuotaSnapshot = {
  day: string;
  dayTimezone: typeof EMAIL_DAY_TIMEZONE;
  tracking: EmailQuotaTracking;
  brevo: number;
  mailjet: number;
  resend: number;
};

export type EmailQuotaStore = {
  snapshot(day: string): Promise<EmailQuotaSnapshot>;
  reserve(provider: EmailProviderId, day: string, cap: number): Promise<boolean>;
  release(provider: EmailProviderId, day: string): Promise<void>;
  exhaust(provider: EmailProviderId, day: string, cap: number): Promise<void>;
};

type DayCounts = { brevo: number; mailjet: number; resend: number };

const processMemoryDays = new Map<string, DayCounts>();

function emptyCounts(): DayCounts {
  return { brevo: 0, mailjet: 0, resend: 0 };
}

function memoryCounts(days: Map<string, DayCounts>, day: string): DayCounts {
  const current = days.get(day);
  if (current) return current;
  const created = emptyCounts();
  days.set(day, created);
  return created;
}

export function utcDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function createMemoryEmailQuotaStore(
  days: Map<string, DayCounts> = new Map(),
): EmailQuotaStore {
  return {
    async snapshot(day) {
      const counts = memoryCounts(days, day);
      return {
        day,
        dayTimezone: EMAIL_DAY_TIMEZONE,
        tracking: "memory",
        brevo: counts.brevo,
        mailjet: counts.mailjet,
        resend: counts.resend,
      };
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
          if ((provider === "brevo" || provider === "mailjet" || provider === "resend") && sent !== null) {
            counts[provider] = sent;
          }
        }
        return {
          day,
          dayTimezone: EMAIL_DAY_TIMEZONE,
          tracking: "supabase",
          brevo: counts.brevo,
          mailjet: counts.mailjet,
          resend: counts.resend,
        };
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
