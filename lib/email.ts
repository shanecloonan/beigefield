/**
 * Transactional email for /email and /api/email/*.
 * Brevo, Mailjet, and Resend credentials stay in the server environment.
 * Status and errors never include secret values.
 */

import { timingSafeEqual } from "node:crypto";
import {
  EMAIL_COMBINED_FREE_DAILY,
  EMAIL_COMBINED_SAFE_CAP,
  EMAIL_DAY_TIMEZONE,
  EMAIL_FREE_DAILY,
  EMAIL_PROVIDERS,
  EMAIL_SAFE_CAP,
  getEmailQuotaStore,
  remainingFor,
  utcDay,
  type EmailProviderId,
  type EmailQuotaSnapshot,
  type EmailQuotaStore,
} from "@/lib/email-quota";

export const EMAIL_MAX_RECIPIENTS = 50;
export const EMAIL_MAX_SUBJECT = 500;
export const EMAIL_MAX_BODY = 200_000;

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const MAILJET_SEND_URL = "https://api.mailjet.com/v3.1/send";
const RESEND_SEND_URL = "https://api.resend.com/emails";
const RESEND_FALLBACK_FROM = "onboarding@resend.dev";

const PROVIDER_LABEL: Record<EmailProviderId, string> = {
  brevo: "Brevo",
  mailjet: "Mailjet",
  resend: "Resend",
};

export type EmailProviderChoice = "auto" | EmailProviderId;

export type EmailEnv = {
  BREVO_API_KEY?: string;
  BREVO_FROM_EMAIL?: string;
  MAILJET_API_KEY?: string;
  MAILJET_SECRET_KEY?: string;
  MAILJET_FROM_EMAIL?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  EMAIL_FROM_ADDRESS?: string;
  EMAIL_FROM_NAME?: string;
  EMAIL_API_SECRET?: string;
} & Record<string, string | undefined>;

export type EmailProviderStatus = {
  configured: boolean;
  freeDaily: number;
  safeCap: number;
  sentToday: number;
  remaining: number;
};

export type EmailStatus = {
  ok: true;
  brevo: boolean;
  mailjet: boolean;
  resend: boolean;
  limits: {
    brevo: EmailProviderStatus;
    mailjet: EmailProviderStatus;
    resend: EmailProviderStatus;
    combined: {
      freeDaily: number;
      safeCap: number;
      sentToday: number;
      remaining: number;
    };
  };
  day: string;
  dayTimezone: typeof EMAIL_DAY_TIMEZONE;
  tracking: EmailQuotaSnapshot["tracking"];
  fromAddress: string | null;
  fromName: string | null;
  authRequired: boolean;
};

export type EmailRecipientResult = {
  to: string;
  sent: boolean;
  failed: boolean;
  provider: EmailProviderId | null;
  messageId: string | null;
  error: string | null;
};

export type EmailSendOk = {
  ok: true;
  provider: EmailProviderChoice;
  results: EmailRecipientResult[];
  sent: number;
  failed: number;
};

export type EmailSendErr = {
  ok: false;
  error: string;
  results?: EmailRecipientResult[];
  sent?: number;
  failed?: number;
};

export type EmailSendResult = EmailSendOk | EmailSendErr;

export type EmailDeps = {
  env?: EmailEnv;
  fetchImpl?: typeof fetch;
  quota?: EmailQuotaStore;
  now?: Date;
};

type ParsedSend = {
  recipients: string[];
  subject: string;
  text: string;
  html: string;
  from: string;
  fromName: string;
  replyTo: string;
  provider: EmailProviderChoice;
};

type ProviderAttempt =
  | { ok: true; messageId: string | null }
  | { ok: false; error: string; failover: boolean; quota: boolean; uncertain: boolean };

function trimmed(value: string | undefined): string {
  return value?.trim() ?? "";
}

function readEnv(env: EmailEnv = process.env): Required<EmailEnv> {
  return {
    BREVO_API_KEY: trimmed(env.BREVO_API_KEY),
    BREVO_FROM_EMAIL: trimmed(env.BREVO_FROM_EMAIL),
    MAILJET_API_KEY: trimmed(env.MAILJET_API_KEY),
    MAILJET_SECRET_KEY: trimmed(env.MAILJET_SECRET_KEY),
    MAILJET_FROM_EMAIL: trimmed(env.MAILJET_FROM_EMAIL),
    RESEND_API_KEY: trimmed(env.RESEND_API_KEY),
    RESEND_FROM_EMAIL: trimmed(env.RESEND_FROM_EMAIL),
    EMAIL_FROM_ADDRESS: trimmed(env.EMAIL_FROM_ADDRESS),
    EMAIL_FROM_NAME: trimmed(env.EMAIL_FROM_NAME),
    EMAIL_API_SECRET: trimmed(env.EMAIL_API_SECRET),
  };
}

export function brevoConfigured(env: EmailEnv = process.env): boolean {
  return Boolean(readEnv(env).BREVO_API_KEY);
}

export function mailjetConfigured(env: EmailEnv = process.env): boolean {
  const resolved = readEnv(env);
  return Boolean(resolved.MAILJET_API_KEY && resolved.MAILJET_SECRET_KEY);
}

export function resendConfigured(env: EmailEnv = process.env): boolean {
  return Boolean(readEnv(env).RESEND_API_KEY);
}

export function emailAuthRequired(env: EmailEnv = process.env): boolean {
  return Boolean(readEnv(env).EMAIL_API_SECRET);
}

function defaultFromAddress(env: Required<EmailEnv>, provider?: EmailProviderId): string {
  if (provider === "brevo") return env.BREVO_FROM_EMAIL || env.EMAIL_FROM_ADDRESS;
  if (provider === "mailjet") return env.MAILJET_FROM_EMAIL || env.EMAIL_FROM_ADDRESS;
  if (provider === "resend") {
    return env.RESEND_FROM_EMAIL || env.EMAIL_FROM_ADDRESS || RESEND_FALLBACK_FROM;
  }
  return (
    env.EMAIL_FROM_ADDRESS ||
    env.BREVO_FROM_EMAIL ||
    env.MAILJET_FROM_EMAIL ||
    env.RESEND_FROM_EMAIL ||
    (env.RESEND_API_KEY ? RESEND_FALLBACK_FROM : "")
  );
}

function defaultFromName(env: Required<EmailEnv>): string {
  return env.EMAIL_FROM_NAME || "Beigefield";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isEmailAddress(value: string): boolean {
  return EMAIL_RE.test(value) && value.length <= 254;
}

export function parseRecipientList(value: unknown): string[] | { error: string } {
  const raw: string[] = [];
  if (typeof value === "string") {
    raw.push(...value.split(/[\s,;]+/));
  } else if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item !== "string") return { error: "Each recipient must be an email address." };
      raw.push(...item.split(/[\s,;]+/));
    }
  } else {
    return { error: "Provide to as an email address or a list of addresses." };
  }

  const seen = new Set<string>();
  const recipients: string[] = [];
  for (const part of raw) {
    const address = part.trim();
    if (!address) continue;
    if (!isEmailAddress(address)) return { error: `Invalid recipient address: ${address}` };
    const key = address.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    recipients.push(address);
  }
  if (recipients.length === 0) return { error: "Provide at least one recipient." };
  if (recipients.length > EMAIL_MAX_RECIPIENTS) {
    return { error: `Send at most ${EMAIL_MAX_RECIPIENTS} recipients in one request.` };
  }
  return recipients;
}

function asOptionalString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function parseProvider(value: unknown): EmailProviderChoice | { error: string } {
  if (value === undefined || value === null || value === "") return "auto";
  if (value === "auto" || value === "brevo" || value === "mailjet" || value === "resend") return value;
  return { error: 'provider must be "auto", "brevo", "mailjet", or "resend".' };
}

export function parseEmailSendRequest(
  input: unknown,
  env: EmailEnv = process.env,
): ParsedSend | { error: string } {
  if (!input || typeof input !== "object") return { error: "The message could not be read." };
  const body = input as Record<string, unknown>;
  const recipients = parseRecipientList(body.to);
  if ("error" in recipients) return recipients;

  const subject = asOptionalString(body.subject);
  if (!subject) return { error: "Provide a subject." };
  if (subject.length > EMAIL_MAX_SUBJECT) return { error: "The subject is too long." };

  const text = typeof body.text === "string" ? body.text : "";
  const html = typeof body.html === "string" ? body.html : "";
  if (!text.trim() && !html.trim()) return { error: "Provide text and/or html." };
  if (text.length > EMAIL_MAX_BODY || html.length > EMAIL_MAX_BODY) {
    return { error: "The message body is too long." };
  }

  const provider = parseProvider(body.provider);
  if (typeof provider !== "string") return provider;

  const resolved = readEnv(env);
  const from = asOptionalString(body.from) || defaultFromAddress(resolved, provider === "auto" ? undefined : provider);
  if (!from) {
    return {
      error:
        "No sender address is configured. Set EMAIL_FROM_ADDRESS, BREVO_FROM_EMAIL, MAILJET_FROM_EMAIL, or RESEND_FROM_EMAIL, or pass from.",
    };
  }
  if (!isEmailAddress(from)) return { error: "The sender address is invalid." };

  const replyTo = asOptionalString(body.replyTo);
  if (replyTo && !isEmailAddress(replyTo)) return { error: "The reply-to address is invalid." };

  return {
    recipients,
    subject,
    text,
    html,
    from,
    fromName: asOptionalString(body.fromName) || defaultFromName(resolved),
    replyTo,
    provider,
  };
}

function secretsEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) {
    timingSafeEqual(a, a);
    return false;
  }
  return timingSafeEqual(a, b);
}

function bearerToken(header: string | null): string {
  if (!header) return "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() ?? "";
}

export function requestHasEmailSecret(request: Request, env: EmailEnv = process.env): boolean {
  const secret = readEnv(env).EMAIL_API_SECRET;
  if (!secret) return true;
  const headerKey = request.headers.get("x-api-key")?.trim() ?? "";
  const bearer = bearerToken(request.headers.get("authorization"));
  return (headerKey !== "" && secretsEqual(headerKey, secret)) || (bearer !== "" && secretsEqual(bearer, secret));
}

export function requestIsSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/** Scripts need the secret when it is set. The /email page may call from the same origin. */
export function authorizeEmailRequest(request: Request, env: EmailEnv = process.env): boolean {
  if (!emailAuthRequired(env)) return true;
  if (requestHasEmailSecret(request, env)) return true;
  return requestIsSameOrigin(request);
}

function redactSecrets(message: string, env: Required<EmailEnv>): string {
  let next = message;
  for (const secret of [
    env.BREVO_API_KEY,
    env.MAILJET_API_KEY,
    env.MAILJET_SECRET_KEY,
    env.RESEND_API_KEY,
    env.EMAIL_API_SECRET,
  ]) {
    if (secret && next.includes(secret)) next = next.split(secret).join("[redacted]");
  }
  return next;
}

function looksLikeQuota(status: number, body: string): boolean {
  if (status === 429 || status === 402) return true;
  return /quota|rate.?limit|too many requests|daily.?limit|exceeded.*(limit|quota)|not enough credit/i.test(body);
}

function looksLikeTransient(status: number): boolean {
  return status === 408 || status === 425 || status >= 500;
}

async function readBodyText(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch {
    return "";
  }
}

function parseJson(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function brevoErrorMessage(status: number, text: string): string {
  const parsed = parseJson(text);
  if (parsed && typeof parsed === "object") {
    const message = (parsed as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message.trim();
  }
  return text.trim() || `Brevo returned HTTP ${status}.`;
}

function mailjetErrorMessage(status: number, text: string): string {
  const parsed = parseJson(text);
  if (parsed && typeof parsed === "object") {
    const messages = (parsed as { Messages?: unknown }).Messages;
    if (Array.isArray(messages) && messages[0] && typeof messages[0] === "object") {
      const errors = (messages[0] as { Errors?: unknown }).Errors;
      if (Array.isArray(errors) && errors[0] && typeof errors[0] === "object") {
        const message = (errors[0] as { ErrorMessage?: unknown }).ErrorMessage;
        if (typeof message === "string" && message.trim()) return message.trim();
      }
    }
    const errorMessage = (parsed as { ErrorMessage?: unknown }).ErrorMessage;
    if (typeof errorMessage === "string" && errorMessage.trim()) return errorMessage.trim();
  }
  return text.trim() || `Mailjet returned HTTP ${status}.`;
}

function resendErrorMessage(status: number, text: string): string {
  const parsed = parseJson(text);
  if (parsed && typeof parsed === "object") {
    const message = (parsed as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message.trim();
  }
  return text.trim() || `Resend returned HTTP ${status}.`;
}

function resendFromHeader(parsed: ParsedSend): string {
  return parsed.fromName ? `${parsed.fromName} <${parsed.from}>` : parsed.from;
}

async function sendBrevo(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
): Promise<ProviderAttempt> {
  const payload: Record<string, unknown> = {
    sender: { email: parsed.from, name: parsed.fromName },
    to: [{ email: to }],
    subject: parsed.subject,
  };
  if (parsed.html.trim()) payload.htmlContent = parsed.html;
  if (parsed.text.trim()) payload.textContent = parsed.text;
  if (parsed.replyTo) payload.replyTo = { email: parsed.replyTo };

  let response: Response;
  try {
    response = await fetchImpl(BREVO_SEND_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": env.BREVO_API_KEY,
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Brevo did not answer.";
    return { ok: false, error: redactSecrets(message, env), failover: true, quota: false, uncertain: true };
  }

  const text = await readBodyText(response);
  if (response.ok) {
    const parsedBody = parseJson(text);
    const messageId =
      parsedBody && typeof parsedBody === "object" && typeof (parsedBody as { messageId?: unknown }).messageId === "string"
        ? (parsedBody as { messageId: string }).messageId
        : null;
    return { ok: true, messageId };
  }

  const error = redactSecrets(brevoErrorMessage(response.status, text), env);
  const quota = looksLikeQuota(response.status, text);
  const transient = looksLikeTransient(response.status);
  return {
    ok: false,
    error,
    failover: quota || transient,
    quota,
    uncertain: transient,
  };
}

async function sendMailjet(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
): Promise<ProviderAttempt> {
  const message: Record<string, unknown> = {
    From: { Email: parsed.from, Name: parsed.fromName },
    To: [{ Email: to }],
    Subject: parsed.subject,
  };
  if (parsed.text.trim()) message.TextPart = parsed.text;
  if (parsed.html.trim()) message.HTMLPart = parsed.html;
  if (parsed.replyTo) message.ReplyTo = { Email: parsed.replyTo };

  const token = Buffer.from(`${env.MAILJET_API_KEY}:${env.MAILJET_SECRET_KEY}`).toString("base64");

  let response: Response;
  try {
    response = await fetchImpl(MAILJET_SEND_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Basic ${token}`,
      },
      body: JSON.stringify({ Messages: [message] }),
    });
  } catch (error) {
    const messageText = error instanceof Error ? error.message : "Mailjet did not answer.";
    return { ok: false, error: redactSecrets(messageText, env), failover: true, quota: false, uncertain: true };
  }

  const text = await readBodyText(response);
  const parsedBody = parseJson(text);
  if (response.ok && parsedBody && typeof parsedBody === "object") {
    const messages = (parsedBody as { Messages?: unknown }).Messages;
    const first = Array.isArray(messages) ? messages[0] : null;
    if (first && typeof first === "object" && (first as { Status?: unknown }).Status === "success") {
      const recipients = (first as { To?: unknown }).To;
      const delivered = Array.isArray(recipients) ? recipients[0] : null;
      let messageId: string | null = null;
      if (delivered && typeof delivered === "object") {
        const id = (delivered as { MessageID?: unknown; MessageUUID?: unknown }).MessageID;
        const uuid = (delivered as { MessageUUID?: unknown }).MessageUUID;
        if (typeof id === "number" || typeof id === "string") messageId = String(id);
        else if (typeof uuid === "string") messageId = uuid;
      }
      return { ok: true, messageId };
    }
  }

  const error = redactSecrets(mailjetErrorMessage(response.status, text), env);
  const quota = looksLikeQuota(response.status, text);
  const transient = looksLikeTransient(response.status) || (response.ok && !parsedBody);
  return {
    ok: false,
    error,
    failover: quota || transient,
    quota,
    uncertain: transient,
  };
}

async function sendResend(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
): Promise<ProviderAttempt> {
  const payload: Record<string, unknown> = {
    from: resendFromHeader(parsed),
    to,
    subject: parsed.subject,
  };
  if (parsed.text.trim()) payload.text = parsed.text;
  if (parsed.html.trim()) payload.html = parsed.html;
  if (parsed.replyTo) payload.reply_to = parsed.replyTo;

  let response: Response;
  try {
    response = await fetchImpl(RESEND_SEND_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${env.RESEND_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Resend did not answer.";
    return { ok: false, error: redactSecrets(message, env), failover: true, quota: false, uncertain: true };
  }

  const text = await readBodyText(response);
  if (response.ok) {
    const parsedBody = parseJson(text);
    const messageId =
      parsedBody && typeof parsedBody === "object" && typeof (parsedBody as { id?: unknown }).id === "string"
        ? (parsedBody as { id: string }).id
        : null;
    return { ok: true, messageId };
  }

  const error = redactSecrets(resendErrorMessage(response.status, text), env);
  const quota = looksLikeQuota(response.status, text);
  const transient = looksLikeTransient(response.status);
  return {
    ok: false,
    error,
    failover: quota || transient,
    quota,
    uncertain: transient,
  };
}

function providerReady(provider: EmailProviderId, env: Required<EmailEnv>): boolean {
  if (provider === "brevo") return Boolean(env.BREVO_API_KEY);
  if (provider === "mailjet") return Boolean(env.MAILJET_API_KEY && env.MAILJET_SECRET_KEY);
  return Boolean(env.RESEND_API_KEY);
}

function senderFor(parsed: ParsedSend, provider: EmailProviderId, env: Required<EmailEnv>): ParsedSend {
  if (parsed.from) {
    const overrideFrom =
      parsed.from === defaultFromAddress(env) ||
      parsed.from === env.BREVO_FROM_EMAIL ||
      parsed.from === env.MAILJET_FROM_EMAIL ||
      parsed.from === env.RESEND_FROM_EMAIL ||
      parsed.from === env.EMAIL_FROM_ADDRESS ||
      parsed.from === RESEND_FALLBACK_FROM
        ? defaultFromAddress(env, provider) || parsed.from
        : parsed.from;
    return { ...parsed, from: overrideFrom };
  }
  return parsed;
}

function quotaCapMessage(snapshot: EmailQuotaSnapshot): string {
  return (
    `Daily safe sending cap reached for the ${snapshot.day} ${snapshot.dayTimezone} day. ` +
    `Brevo is at ${Math.min(snapshot.brevo, EMAIL_SAFE_CAP.brevo)}/${EMAIL_SAFE_CAP.brevo}, ` +
    `Mailjet is at ${Math.min(snapshot.mailjet, EMAIL_SAFE_CAP.mailjet)}/${EMAIL_SAFE_CAP.mailjet}, ` +
    `and Resend is at ${Math.min(snapshot.resend, EMAIL_SAFE_CAP.resend)}/${EMAIL_SAFE_CAP.resend}. ` +
    `Combined safe cap is ${EMAIL_COMBINED_SAFE_CAP}/day.`
  );
}

function orderProviders(
  choice: EmailProviderChoice,
  env: Required<EmailEnv>,
  snapshot: EmailQuotaSnapshot,
): EmailProviderId[] {
  if (choice !== "auto") {
    return providerReady(choice, env) ? [choice] : [];
  }
  const ready = EMAIL_PROVIDERS.filter((provider) => providerReady(provider, env));
  return ready.sort((left, right) => remainingFor(right, snapshot[right]) - remainingFor(left, snapshot[left]));
}

export async function readEmailStatus(deps: EmailDeps = {}): Promise<EmailStatus> {
  const env = readEnv(deps.env);
  const quota = deps.quota ?? getEmailQuotaStore(deps.env as NodeJS.ProcessEnv | undefined);
  const day = utcDay(deps.now);
  const snapshot = await quota.snapshot(day);
  const brevo = brevoConfigured(env);
  const mailjet = mailjetConfigured(env);
  const resend = resendConfigured(env);
  const brevoRemaining = brevo ? remainingFor("brevo", snapshot.brevo) : 0;
  const mailjetRemaining = mailjet ? remainingFor("mailjet", snapshot.mailjet) : 0;
  const resendRemaining = resend ? remainingFor("resend", snapshot.resend) : 0;
  const fromAddress = defaultFromAddress(env) || null;

  return {
    ok: true,
    brevo,
    mailjet,
    resend,
    limits: {
      brevo: {
        configured: brevo,
        freeDaily: EMAIL_FREE_DAILY.brevo,
        safeCap: EMAIL_SAFE_CAP.brevo,
        sentToday: snapshot.brevo,
        remaining: brevoRemaining,
      },
      mailjet: {
        configured: mailjet,
        freeDaily: EMAIL_FREE_DAILY.mailjet,
        safeCap: EMAIL_SAFE_CAP.mailjet,
        sentToday: snapshot.mailjet,
        remaining: mailjetRemaining,
      },
      resend: {
        configured: resend,
        freeDaily: EMAIL_FREE_DAILY.resend,
        safeCap: EMAIL_SAFE_CAP.resend,
        sentToday: snapshot.resend,
        remaining: resendRemaining,
      },
      combined: {
        freeDaily: EMAIL_COMBINED_FREE_DAILY,
        safeCap: EMAIL_COMBINED_SAFE_CAP,
        sentToday: snapshot.brevo + snapshot.mailjet + snapshot.resend,
        remaining: brevoRemaining + mailjetRemaining + resendRemaining,
      },
    },
    day,
    dayTimezone: EMAIL_DAY_TIMEZONE,
    tracking: snapshot.tracking,
    fromAddress,
    fromName: defaultFromName(env),
    authRequired: Boolean(env.EMAIL_API_SECRET),
  };
}

async function sendOne(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
  quota: EmailQuotaStore,
  day: string,
): Promise<EmailRecipientResult> {
  const snapshot = await quota.snapshot(day);
  const order = orderProviders(parsed.provider, env, snapshot);
  if (order.length === 0) {
    const missing =
      parsed.provider === "brevo"
        ? "Brevo is not configured. Set BREVO_API_KEY."
        : parsed.provider === "mailjet"
          ? "Mailjet is not configured. Set MAILJET_API_KEY and MAILJET_SECRET_KEY."
          : parsed.provider === "resend"
            ? "Resend is not configured. Set RESEND_API_KEY."
            : "No email provider is configured. Set BREVO_API_KEY, MAILJET_API_KEY and MAILJET_SECRET_KEY, or RESEND_API_KEY.";
    return { to, sent: false, failed: true, provider: null, messageId: null, error: missing };
  }

  const errors: string[] = [];
  let lastProvider: EmailProviderId | null = null;

  for (const provider of order) {
    lastProvider = provider;
    const reserved = await quota.reserve(provider, day, EMAIL_SAFE_CAP[provider]);
    if (!reserved) {
      errors.push(
        `${PROVIDER_LABEL[provider]} is at its safe daily cap of ${EMAIL_SAFE_CAP[provider]}.`,
      );
      continue;
    }

    const attemptParsed = senderFor(parsed, provider, env);
    const attempt =
      provider === "brevo"
        ? await sendBrevo(attemptParsed, to, env, fetchImpl)
        : provider === "mailjet"
          ? await sendMailjet(attemptParsed, to, env, fetchImpl)
          : await sendResend(attemptParsed, to, env, fetchImpl);

    if (attempt.ok) {
      return { to, sent: true, failed: false, provider, messageId: attempt.messageId, error: null };
    }

    if (attempt.quota) {
      await quota.exhaust(provider, day, EMAIL_SAFE_CAP[provider]);
    } else if (!attempt.uncertain) {
      await quota.release(provider, day);
    }

    errors.push(`${PROVIDER_LABEL[provider]}: ${attempt.error}`);
    if (!attempt.failover || parsed.provider !== "auto") break;
  }

  const latest = await quota.snapshot(day);
  const autoCapped =
    parsed.provider === "auto" &&
    order.every((provider) => remainingFor(provider, latest[provider]) === 0);
  const chosenCapped =
    parsed.provider !== "auto" && order[0] !== undefined && remainingFor(order[0], latest[order[0]]) === 0;

  return {
    to,
    sent: false,
    failed: true,
    provider: lastProvider,
    messageId: null,
    error: autoCapped || chosenCapped ? quotaCapMessage(latest) : errors.join(" "),
  };
}

export async function sendEmail(input: unknown, deps: EmailDeps = {}): Promise<EmailSendResult> {
  const env = readEnv(deps.env);
  const parsed = parseEmailSendRequest(input, env);
  if ("error" in parsed) return { ok: false, error: parsed.error };

  const fetchImpl = deps.fetchImpl ?? fetch;
  const quota = deps.quota ?? getEmailQuotaStore(deps.env as NodeJS.ProcessEnv | undefined);
  const day = utcDay(deps.now);
  const results: EmailRecipientResult[] = [];

  for (const to of parsed.recipients) {
    results.push(await sendOne(parsed, to, env, fetchImpl, quota, day));
  }

  const sent = results.filter((result) => result.sent).length;
  const failed = results.length - sent;
  if (sent === 0) {
    return {
      ok: false,
      error: results[0]?.error || "Nothing was sent.",
      results,
      sent,
      failed,
    };
  }
  return { ok: true, provider: parsed.provider, results, sent, failed };
}

export function emailStatusContainsSecret(status: EmailStatus, env: EmailEnv = process.env): boolean {
  const blob = JSON.stringify(status);
  const resolved = readEnv(env);
  return [
    resolved.BREVO_API_KEY,
    resolved.MAILJET_API_KEY,
    resolved.MAILJET_SECRET_KEY,
    resolved.RESEND_API_KEY,
    resolved.EMAIL_API_SECRET,
  ]
    .filter(Boolean)
    .some((secret) => blob.includes(secret));
}
