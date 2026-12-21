/**
 * One /email burst: claim 40 recipients from the stored list, send, then
 * increment send_count only for addresses that were actually sent.
 */

import {
  EMAIL_BURST_SIZE,
  getEmailRecipientStore,
  type EmailRecipientStats,
  type EmailRecipientStore,
} from "@/lib/email-recipients";
import {
  sendEmail,
  type EmailDeps,
  type EmailRecipientResult,
  type EmailSendResult,
} from "@/lib/email";

export type EmailBurstOk = {
  ok: true;
  burstSize: typeof EMAIL_BURST_SIZE;
  sent: number;
  failed: number;
  results: EmailRecipientResult[];
  stats: EmailRecipientStats;
};

export type EmailBurstErr = {
  ok: false;
  error: string;
  burstSize: typeof EMAIL_BURST_SIZE;
  sent?: number;
  failed?: number;
  results?: EmailRecipientResult[];
  stats?: EmailRecipientStats;
};

export type EmailBurstResult = EmailBurstOk | EmailBurstErr;

export type EmailBurstDeps = EmailDeps & {
  recipients?: EmailRecipientStore | null;
};

function tooFewMessage(total: number): string {
  return `A burst sends exactly ${EMAIL_BURST_SIZE} emails. The list has ${total} ${
    total === 1 ? "recipient" : "recipients"
  }. Upload at least ${EMAIL_BURST_SIZE} addresses before sending.`;
}

export async function sendEmailBurst(
  input: unknown,
  deps: EmailBurstDeps = {},
): Promise<EmailBurstResult> {
  const store = deps.recipients === undefined ? getEmailRecipientStore() : deps.recipients;
  if (!store) {
    return {
      ok: false,
      burstSize: EMAIL_BURST_SIZE,
      error: "The recipient list needs Supabase. Set SUPABASE_SERVICE_ROLE_KEY and apply the email_recipients migration.",
    };
  }

  const stats = await store.stats();
  if (stats.total < EMAIL_BURST_SIZE) {
    return { ok: false, burstSize: EMAIL_BURST_SIZE, error: tooFewMessage(stats.total), stats };
  }

  const claimed = await store.claimBurst(EMAIL_BURST_SIZE);
  if (claimed.length < EMAIL_BURST_SIZE) {
    for (const row of claimed) await store.releaseClaim(row.email);
    const latest = await store.stats();
    return {
      ok: false,
      burstSize: EMAIL_BURST_SIZE,
      error:
        latest.total < EMAIL_BURST_SIZE
          ? tooFewMessage(latest.total)
          : `A burst sends exactly ${EMAIL_BURST_SIZE} emails. Fewer than ${EMAIL_BURST_SIZE} recipients were free to claim. Try again in a moment.`,
      stats: latest,
    };
  }

  const body = input && typeof input === "object" ? { ...(input as Record<string, unknown>) } : {};
  const emails = claimed.map((row) => row.email);
  const unique = new Set(emails);
  if (unique.size !== emails.length) {
    for (const row of claimed) await store.releaseClaim(row.email);
    return {
      ok: false,
      burstSize: EMAIL_BURST_SIZE,
      error: "The burst picked a duplicate recipient. Nothing was sent.",
      stats: await store.stats(),
    };
  }

  let result: EmailSendResult;
  try {
    result = await sendEmail({ ...body, to: emails }, { ...deps, sendMode: "burst" });
  } catch (error) {
    for (const row of claimed) await store.releaseClaim(row.email);
    const message = error instanceof Error ? error.message : "The burst did not send.";
    return { ok: false, burstSize: EMAIL_BURST_SIZE, error: message, stats: await store.stats() };
  }

  const results = result.results ?? [];
  const sentAddresses = new Set(
    results.filter((row) => row.sent).map((row) => row.to.trim().toLowerCase()),
  );

  for (const row of claimed) {
    if (sentAddresses.has(row.email.trim().toLowerCase())) {
      await store.markSent(row.email);
    } else {
      await store.releaseClaim(row.email);
    }
  }

  const nextStats = await store.stats();
  const sent = results.filter((row) => row.sent).length;
  const failed = claimed.length - sent;

  if (!result.ok && sent === 0) {
    return {
      ok: false,
      burstSize: EMAIL_BURST_SIZE,
      error: result.error,
      results,
      sent,
      failed,
      stats: nextStats,
    };
  }

  return {
    ok: true,
    burstSize: EMAIL_BURST_SIZE,
    sent,
    failed,
    results,
    stats: nextStats,
  };
}
