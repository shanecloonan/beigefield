/**
 * Transactional email for /email and /api/email/*.
 * Provider credentials stay in the server environment.
 * Status and errors never include secret values.
 */

import { timingSafeEqual } from "node:crypto";
import { EMAIL_HARDCODED_BODY, EMAIL_HARDCODED_SUBJECT } from "@/lib/email-copy";
import {
  getEmailSendLogStore,
  recordEmailSendLogs,
  type EmailSendLogStore,
  type EmailSendMode,
} from "@/lib/email-send-log";
import { applyBrandedEmail } from "@/lib/email-template";
import {
  EMAIL_COMBINED_FREE_DAILY,
  EMAIL_COMBINED_SAFE_CAP,
  EMAIL_DAY_TIMEZONE,
  EMAIL_FREE_DAILY,
  EMAIL_PROVIDERS,
  EMAIL_SAFE_CAP,
  getEmailQuotaStore,
  isEmailProviderId,
  isEmailResendSlot,
  remainingFor,
  utcDay,
  type EmailProviderId,
  type EmailQuotaSnapshot,
  type EmailQuotaStore,
  type EmailResendSlotId,
} from "@/lib/email-quota";

export const EMAIL_MAX_RECIPIENTS = 50;
export const EMAIL_MAX_SUBJECT = 500;
export const EMAIL_MAX_BODY = 200_000;
export { EMAIL_HARDCODED_BODY, EMAIL_HARDCODED_SUBJECT };

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const MAILJET_SEND_URL = "https://api.mailjet.com/v3.1/send";
const RESEND_SEND_URL = "https://api.resend.com/emails";
const MAILTRAP_SEND_URL = "https://send.api.mailtrap.io/api/send";
const MAILEROO_SEND_URL = "https://smtp.maileroo.com/api/v2/emails";
const ELASTIC_EMAIL_SEND_URL = "https://api.elasticemail.com/v4/emails/transactional";
const RESEND_FALLBACK_FROM = "onboarding@resend.dev";
const MAILGUN_DEFAULT_DOMAIN = "beigefield.com";

export const EMAIL_PROVIDER_LABEL: Record<EmailProviderId, string> = {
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

const PROVIDER_MISSING: Record<EmailProviderId, string> = {
  brevo: "Brevo is not configured. Set BREVO_API_KEY.",
  mailjet: "Mailjet is not configured. Set MAILJET_API_KEY and MAILJET_SECRET_KEY.",
  resend: "Resend is not configured. Set RESEND_API_KEY.",
  resend2: "Resend 2 is not configured. Set RESEND_API_KEY_2.",
  resend3: "Resend 3 is not configured. Set RESEND_API_KEY_3.",
  resend4: "Resend 4 is not configured. Set RESEND_API_KEY_4.",
  resend5: "Resend 5 is not configured. Set RESEND_API_KEY_5.",
  resend6: "Resend 6 is not configured. Set RESEND_API_KEY_6.",
  resend7: "Resend 7 is not configured. Set RESEND_API_KEY_7.",
  resend8: "Resend 8 is not configured. Set RESEND_API_KEY_8.",
  mailtrap: "Mailtrap is not configured. Set MAILTRAP_API_TOKEN.",
  mailgun: "Mailgun is not configured. Set MAILGUN_API_KEY.",
  maileroo: "Maileroo is not configured. Set MAILEROO_API_KEY.",
  elasticemail: "Elastic Email is not configured. Set ELASTIC_EMAIL_API_KEY.",
};

const RESEND_SLOT_ENV: Record<
  EmailResendSlotId,
  { key: keyof EmailEnv; from: keyof EmailEnv }
> = {
  resend: { key: "RESEND_API_KEY", from: "RESEND_FROM_EMAIL" },
  resend2: { key: "RESEND_API_KEY_2", from: "RESEND_FROM_EMAIL_2" },
  resend3: { key: "RESEND_API_KEY_3", from: "RESEND_FROM_EMAIL_3" },
  resend4: { key: "RESEND_API_KEY_4", from: "RESEND_FROM_EMAIL_4" },
  resend5: { key: "RESEND_API_KEY_5", from: "RESEND_FROM_EMAIL_5" },
  resend6: { key: "RESEND_API_KEY_6", from: "RESEND_FROM_EMAIL_6" },
  resend7: { key: "RESEND_API_KEY_7", from: "RESEND_FROM_EMAIL_7" },
  resend8: { key: "RESEND_API_KEY_8", from: "RESEND_FROM_EMAIL_8" },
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
  RESEND_API_KEY_2?: string;
  RESEND_FROM_EMAIL_2?: string;
  RESEND_API_KEY_3?: string;
  RESEND_FROM_EMAIL_3?: string;
  RESEND_API_KEY_4?: string;
  RESEND_FROM_EMAIL_4?: string;
  RESEND_API_KEY_5?: string;
  RESEND_FROM_EMAIL_5?: string;
  RESEND_API_KEY_6?: string;
  RESEND_FROM_EMAIL_6?: string;
  RESEND_API_KEY_7?: string;
  RESEND_FROM_EMAIL_7?: string;
  RESEND_API_KEY_8?: string;
  RESEND_FROM_EMAIL_8?: string;
  MAILTRAP_API_TOKEN?: string;
  MAILGUN_API_KEY?: string;
  MAILGUN_DOMAIN?: string;
  MAILGUN_REGION?: string;
  MAILEROO_API_KEY?: string;
  ELASTIC_EMAIL_API_KEY?: string;
  EMAIL_FROM_ADDRESS?: string;
  EMAIL_FROM_NAME?: string;
  EMAIL_API_SECRET?: string;
  SITE_URL?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  EMAIL_SITE_URL?: string;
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
  resend2: boolean;
  resend3: boolean;
  resend4: boolean;
  resend5: boolean;
  resend6: boolean;
  resend7: boolean;
  resend8: boolean;
  mailtrap: boolean;
  mailgun: boolean;
  maileroo: boolean;
  elasticemail: boolean;
  limits: Record<EmailProviderId, EmailProviderStatus> & {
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
  sendLogs?: EmailSendLogStore | null;
  sendMode?: EmailSendMode;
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
    RESEND_API_KEY_2: trimmed(env.RESEND_API_KEY_2),
    RESEND_FROM_EMAIL_2: trimmed(env.RESEND_FROM_EMAIL_2),
    RESEND_API_KEY_3: trimmed(env.RESEND_API_KEY_3),
    RESEND_FROM_EMAIL_3: trimmed(env.RESEND_FROM_EMAIL_3),
    RESEND_API_KEY_4: trimmed(env.RESEND_API_KEY_4),
    RESEND_FROM_EMAIL_4: trimmed(env.RESEND_FROM_EMAIL_4),
    RESEND_API_KEY_5: trimmed(env.RESEND_API_KEY_5),
    RESEND_FROM_EMAIL_5: trimmed(env.RESEND_FROM_EMAIL_5),
    RESEND_API_KEY_6: trimmed(env.RESEND_API_KEY_6),
    RESEND_FROM_EMAIL_6: trimmed(env.RESEND_FROM_EMAIL_6),
    RESEND_API_KEY_7: trimmed(env.RESEND_API_KEY_7),
    RESEND_FROM_EMAIL_7: trimmed(env.RESEND_FROM_EMAIL_7),
    RESEND_API_KEY_8: trimmed(env.RESEND_API_KEY_8),
    RESEND_FROM_EMAIL_8: trimmed(env.RESEND_FROM_EMAIL_8),
    MAILTRAP_API_TOKEN: trimmed(env.MAILTRAP_API_TOKEN),
    MAILGUN_API_KEY: trimmed(env.MAILGUN_API_KEY),
    MAILGUN_DOMAIN: trimmed(env.MAILGUN_DOMAIN) || MAILGUN_DEFAULT_DOMAIN,
    MAILGUN_REGION: trimmed(env.MAILGUN_REGION) || "us",
    MAILEROO_API_KEY: trimmed(env.MAILEROO_API_KEY),
    ELASTIC_EMAIL_API_KEY: trimmed(env.ELASTIC_EMAIL_API_KEY),
    EMAIL_FROM_ADDRESS: trimmed(env.EMAIL_FROM_ADDRESS),
    EMAIL_FROM_NAME: trimmed(env.EMAIL_FROM_NAME),
    EMAIL_API_SECRET: trimmed(env.EMAIL_API_SECRET),
    SITE_URL: trimmed(env.SITE_URL),
    NEXT_PUBLIC_SITE_URL: trimmed(env.NEXT_PUBLIC_SITE_URL),
    EMAIL_SITE_URL: trimmed(env.EMAIL_SITE_URL),
  };
}

function emailSecrets(env: Required<EmailEnv>): string[] {
  return [
    env.BREVO_API_KEY,
    env.MAILJET_API_KEY,
    env.MAILJET_SECRET_KEY,
    env.RESEND_API_KEY,
    env.RESEND_API_KEY_2,
    env.RESEND_API_KEY_3,
    env.RESEND_API_KEY_4,
    env.RESEND_API_KEY_5,
    env.RESEND_API_KEY_6,
    env.RESEND_API_KEY_7,
    env.RESEND_API_KEY_8,
    env.MAILTRAP_API_TOKEN,
    env.MAILGUN_API_KEY,
    env.MAILEROO_API_KEY,
    env.ELASTIC_EMAIL_API_KEY,
    env.EMAIL_API_SECRET,
  ];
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

export function resendSlotConfigured(slot: EmailResendSlotId, env: EmailEnv = process.env): boolean {
  return Boolean(trimmed(readEnv(env)[RESEND_SLOT_ENV[slot].key]));
}

export function mailtrapConfigured(env: EmailEnv = process.env): boolean {
  return Boolean(readEnv(env).MAILTRAP_API_TOKEN);
}

export function mailgunConfigured(env: EmailEnv = process.env): boolean {
  return Boolean(readEnv(env).MAILGUN_API_KEY);
}

export function mailerooConfigured(env: EmailEnv = process.env): boolean {
  return Boolean(readEnv(env).MAILEROO_API_KEY);
}

export function elasticEmailConfigured(env: EmailEnv = process.env): boolean {
  return Boolean(readEnv(env).ELASTIC_EMAIL_API_KEY);
}

export function emailAuthRequired(env: EmailEnv = process.env): boolean {
  return Boolean(readEnv(env).EMAIL_API_SECRET);
}

function resendSlotFrom(slot: EmailResendSlotId, env: Required<EmailEnv>): string {
  const slotFrom = trimmed(env[RESEND_SLOT_ENV[slot].from]);
  if (slot === "resend") {
    return slotFrom || env.EMAIL_FROM_ADDRESS || RESEND_FALLBACK_FROM;
  }
  return slotFrom || env.RESEND_FROM_EMAIL || env.EMAIL_FROM_ADDRESS || RESEND_FALLBACK_FROM;
}

function defaultFromAddress(env: Required<EmailEnv>, provider?: EmailProviderId): string {
  if (provider === "brevo") return env.BREVO_FROM_EMAIL || env.EMAIL_FROM_ADDRESS;
  if (provider === "mailjet") return env.MAILJET_FROM_EMAIL || env.EMAIL_FROM_ADDRESS;
  if (provider && isEmailResendSlot(provider)) return resendSlotFrom(provider, env);
  return (
    env.EMAIL_FROM_ADDRESS ||
    env.BREVO_FROM_EMAIL ||
    env.MAILJET_FROM_EMAIL ||
    env.RESEND_FROM_EMAIL ||
    (env.RESEND_API_KEY ||
    env.RESEND_API_KEY_2 ||
    env.RESEND_API_KEY_3 ||
    env.RESEND_API_KEY_4 ||
    env.RESEND_API_KEY_5 ||
    env.RESEND_API_KEY_6 ||
    env.RESEND_API_KEY_7 ||
    env.RESEND_API_KEY_8
      ? RESEND_FALLBACK_FROM
      : "")
  );
}

function defaultFromName(env: Required<EmailEnv>): string {
  return env.EMAIL_FROM_NAME || "MoneyFund";
}

function configuredFromAddresses(env: Required<EmailEnv>): string[] {
  return [
    env.BREVO_FROM_EMAIL,
    env.MAILJET_FROM_EMAIL,
    env.RESEND_FROM_EMAIL,
    env.RESEND_FROM_EMAIL_2,
    env.RESEND_FROM_EMAIL_3,
    env.RESEND_FROM_EMAIL_4,
    env.RESEND_FROM_EMAIL_5,
    env.RESEND_FROM_EMAIL_6,
    env.RESEND_FROM_EMAIL_7,
    env.RESEND_FROM_EMAIL_8,
    env.EMAIL_FROM_ADDRESS,
    RESEND_FALLBACK_FROM,
    defaultFromAddress(env),
  ].filter(Boolean);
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
  if (value === "auto" || isEmailProviderId(value)) return value;
  return {
    error:
      'provider must be "auto", "brevo", "mailjet", "resend", "resend2", "resend3", "resend4", "resend5", "resend6", "resend7", "resend8", "mailtrap", "mailgun", "maileroo", or "elasticemail".',
  };
}

export function parseEmailSendRequest(
  input: unknown,
  env: EmailEnv = process.env,
): ParsedSend | { error: string } {
  if (!input || typeof input !== "object") return { error: "The message could not be read." };
  const body = input as Record<string, unknown>;
  const recipients = parseRecipientList(body.to);
  if ("error" in recipients) return recipients;

  const providedText = typeof body.text === "string" ? body.text : "";
  const providedMessage = typeof body.message === "string" ? body.message : "";
  const html = typeof body.html === "string" ? body.html : "";
  const text = providedText.trim()
    ? providedText
    : providedMessage.trim()
      ? providedMessage
      : html.trim()
        ? ""
        : EMAIL_HARDCODED_BODY;
  if (text.length > EMAIL_MAX_BODY || html.length > EMAIL_MAX_BODY) {
    return { error: "The message body is too long." };
  }

  const subject = asOptionalString(body.subject) || EMAIL_HARDCODED_SUBJECT;
  if (subject.length > EMAIL_MAX_SUBJECT) return { error: "The subject is too long." };

  const provider = parseProvider(body.provider);
  if (typeof provider !== "string") return provider;

  const resolved = readEnv(env);
  const from = asOptionalString(body.from) || defaultFromAddress(resolved, provider === "auto" ? undefined : provider);
  if (!from) {
    return {
      error:
        "No sender address is configured. Set EMAIL_FROM_ADDRESS or a provider from-address, or pass from.",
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

function requestRefererIsSameOrigin(request: Request): boolean {
  const referer = request.headers.get("referer");
  if (!referer) return false;
  try {
    return new URL(referer).host === new URL(request.url).host;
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

/** GET lookups from /email may omit Origin; accept a same-host Referer as well. */
export function authorizeEmailDeskRequest(request: Request, env: EmailEnv = process.env): boolean {
  if (authorizeEmailRequest(request, env)) return true;
  if (!emailAuthRequired(env)) return true;
  return requestRefererIsSameOrigin(request);
}

/** Same-origin /email sends always use the hardcoded subject and body. */
export function applyDeskEmailCopy(input: unknown, request: Request): unknown {
  if (!requestIsSameOrigin(request)) return input;
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  return {
    ...(input as Record<string, unknown>),
    subject: EMAIL_HARDCODED_SUBJECT,
    text: EMAIL_HARDCODED_BODY,
    message: EMAIL_HARDCODED_BODY,
    html: "",
  };
}

function redactSecrets(message: string, env: Required<EmailEnv>): string {
  let next = message;
  for (const secret of emailSecrets(env)) {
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

function jsonErrorMessage(status: number, text: string, fallback: string): string {
  const parsed = parseJson(text);
  if (parsed && typeof parsed === "object") {
    const row = parsed as Record<string, unknown>;
    for (const key of ["message", "Error", "error", "ErrorMessage"]) {
      const value = row[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
    if (Array.isArray(row.errors) && typeof row.errors[0] === "string" && row.errors[0].trim()) {
      return row.errors[0].trim();
    }
  }
  return text.trim() || fallback || `HTTP ${status}.`;
}

function brevoErrorMessage(status: number, text: string): string {
  return jsonErrorMessage(status, text, `Brevo returned HTTP ${status}.`);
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
  return jsonErrorMessage(status, text, `Resend returned HTTP ${status}.`);
}

function namedFrom(parsed: ParsedSend): string {
  return parsed.fromName ? `${parsed.fromName} <${parsed.from}>` : parsed.from;
}

function failedAttempt(
  error: string,
  status: number,
  body: string,
  env: Required<EmailEnv>,
  extraTransient = false,
): ProviderAttempt {
  const quota = looksLikeQuota(status, body);
  const transient = extraTransient || looksLikeTransient(status);
  return {
    ok: false,
    error: redactSecrets(error, env),
    failover: quota || transient,
    quota,
    uncertain: transient,
  };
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

  return failedAttempt(brevoErrorMessage(response.status, text), response.status, text, env);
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

  return failedAttempt(
    mailjetErrorMessage(response.status, text),
    response.status,
    text,
    env,
    response.ok && !parsedBody,
  );
}

async function sendResend(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
  apiKey: string,
): Promise<ProviderAttempt> {
  const payload: Record<string, unknown> = {
    from: namedFrom(parsed),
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
        authorization: `Bearer ${apiKey}`,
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

  return failedAttempt(resendErrorMessage(response.status, text), response.status, text, env);
}

async function sendMailtrap(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
): Promise<ProviderAttempt> {
  const payload: Record<string, unknown> = {
    from: { email: parsed.from, name: parsed.fromName },
    to: [{ email: to }],
    subject: parsed.subject,
  };
  if (parsed.text.trim()) payload.text = parsed.text;
  if (parsed.html.trim()) payload.html = parsed.html;
  if (parsed.replyTo) payload.reply_to = { email: parsed.replyTo };

  let response: Response;
  try {
    response = await fetchImpl(MAILTRAP_SEND_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${env.MAILTRAP_API_TOKEN}`,
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Mailtrap did not answer.";
    return { ok: false, error: redactSecrets(message, env), failover: true, quota: false, uncertain: true };
  }

  const text = await readBodyText(response);
  const parsedBody = parseJson(text);
  if (response.ok && parsedBody && typeof parsedBody === "object") {
    const success = (parsedBody as { success?: unknown }).success;
    const ids = (parsedBody as { message_ids?: unknown }).message_ids;
    if (success !== false) {
      const messageId = Array.isArray(ids) && typeof ids[0] === "string" ? ids[0] : null;
      return { ok: true, messageId };
    }
  }
  if (response.ok && !parsedBody) {
    return { ok: true, messageId: null };
  }

  return failedAttempt(
    jsonErrorMessage(response.status, text, `Mailtrap returned HTTP ${response.status}.`),
    response.status,
    text,
    env,
    response.ok,
  );
}

function mailgunSendUrl(env: Required<EmailEnv>): string {
  const host = env.MAILGUN_REGION.toLowerCase() === "eu" ? "https://api.eu.mailgun.net" : "https://api.mailgun.net";
  return `${host}/v3/${encodeURIComponent(env.MAILGUN_DOMAIN)}/messages`;
}

async function sendMailgun(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
): Promise<ProviderAttempt> {
  const form = new URLSearchParams();
  form.set("from", namedFrom(parsed));
  form.set("to", to);
  form.set("subject", parsed.subject);
  if (parsed.text.trim()) form.set("text", parsed.text);
  if (parsed.html.trim()) form.set("html", parsed.html);
  if (parsed.replyTo) form.set("h:Reply-To", parsed.replyTo);

  const token = Buffer.from(`api:${env.MAILGUN_API_KEY}`).toString("base64");

  let response: Response;
  try {
    response = await fetchImpl(mailgunSendUrl(env), {
      method: "POST",
      headers: {
        accept: "application/json",
        authorization: `Basic ${token}`,
      },
      body: form,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Mailgun did not answer.";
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

  return failedAttempt(
    jsonErrorMessage(response.status, text, `Mailgun returned HTTP ${response.status}.`),
    response.status,
    text,
    env,
  );
}

async function sendMaileroo(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
): Promise<ProviderAttempt> {
  const payload: Record<string, unknown> = {
    from: { address: parsed.from, display_name: parsed.fromName },
    to: [{ address: to }],
    subject: parsed.subject,
  };
  if (parsed.text.trim()) payload.plain = parsed.text;
  if (parsed.html.trim()) payload.html = parsed.html;
  if (parsed.replyTo) payload.reply_to = { address: parsed.replyTo };

  let response: Response;
  try {
    response = await fetchImpl(MAILEROO_SEND_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "X-Api-Key": env.MAILEROO_API_KEY,
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Maileroo did not answer.";
    return { ok: false, error: redactSecrets(message, env), failover: true, quota: false, uncertain: true };
  }

  const text = await readBodyText(response);
  const parsedBody = parseJson(text);
  if (response.ok && parsedBody && typeof parsedBody === "object") {
    const success = (parsedBody as { success?: unknown }).success;
    if (success !== false) {
      const data = (parsedBody as { data?: unknown }).data;
      const reference =
        data && typeof data === "object" && typeof (data as { reference_id?: unknown }).reference_id === "string"
          ? (data as { reference_id: string }).reference_id
          : null;
      return { ok: true, messageId: reference };
    }
  }

  return failedAttempt(
    jsonErrorMessage(response.status, text, `Maileroo returned HTTP ${response.status}.`),
    response.status,
    text,
    env,
    response.ok,
  );
}

async function sendElasticEmail(
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
): Promise<ProviderAttempt> {
  const bodyParts: Array<{ ContentType: "HTML" | "PlainText"; Content: string }> = [];
  if (parsed.html.trim()) bodyParts.push({ ContentType: "HTML", Content: parsed.html });
  if (parsed.text.trim()) bodyParts.push({ ContentType: "PlainText", Content: parsed.text });

  const payload: Record<string, unknown> = {
    Recipients: { To: [to] },
    Content: {
      From: namedFrom(parsed),
      Subject: parsed.subject,
      Body: bodyParts,
    },
  };
  if (parsed.replyTo) {
    (payload.Content as Record<string, unknown>).ReplyTo = parsed.replyTo;
  }

  let response: Response;
  try {
    response = await fetchImpl(ELASTIC_EMAIL_SEND_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "X-ElasticEmail-ApiKey": env.ELASTIC_EMAIL_API_KEY,
      },
      body: JSON.stringify(payload),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Elastic Email did not answer.";
    return { ok: false, error: redactSecrets(message, env), failover: true, quota: false, uncertain: true };
  }

  const text = await readBodyText(response);
  if (response.ok) {
    const parsedBody = parseJson(text);
    const messageId =
      parsedBody && typeof parsedBody === "object"
        ? typeof (parsedBody as { MessageID?: unknown }).MessageID === "string"
          ? (parsedBody as { MessageID: string }).MessageID
          : typeof (parsedBody as { TransactionID?: unknown }).TransactionID === "string"
            ? (parsedBody as { TransactionID: string }).TransactionID
            : null
        : null;
    return { ok: true, messageId };
  }

  return failedAttempt(
    jsonErrorMessage(response.status, text, `Elastic Email returned HTTP ${response.status}.`),
    response.status,
    text,
    env,
  );
}

function providerReady(provider: EmailProviderId, env: Required<EmailEnv>): boolean {
  if (provider === "brevo") return Boolean(env.BREVO_API_KEY);
  if (provider === "mailjet") return Boolean(env.MAILJET_API_KEY && env.MAILJET_SECRET_KEY);
  if (isEmailResendSlot(provider)) return Boolean(trimmed(env[RESEND_SLOT_ENV[provider].key]));
  if (provider === "mailtrap") return Boolean(env.MAILTRAP_API_TOKEN);
  if (provider === "mailgun") return Boolean(env.MAILGUN_API_KEY);
  if (provider === "maileroo") return Boolean(env.MAILEROO_API_KEY);
  return Boolean(env.ELASTIC_EMAIL_API_KEY);
}

function senderFor(parsed: ParsedSend, provider: EmailProviderId, env: Required<EmailEnv>): ParsedSend {
  let next = parsed;
  if (parsed.from) {
    const overrideFrom = configuredFromAddresses(env).includes(parsed.from)
      ? defaultFromAddress(env, provider) || parsed.from
      : parsed.from;
    next = { ...parsed, from: overrideFrom };
  }
  if (
    isEmailResendSlot(provider) &&
    !parsed.replyTo &&
    env.EMAIL_FROM_ADDRESS &&
    next.from !== env.EMAIL_FROM_ADDRESS
  ) {
    next = { ...next, replyTo: env.EMAIL_FROM_ADDRESS };
  }
  return next;
}

function quotaCapMessage(snapshot: EmailQuotaSnapshot): string {
  const parts = EMAIL_PROVIDERS.map((provider) => {
    const cap = EMAIL_SAFE_CAP[provider];
    return `${EMAIL_PROVIDER_LABEL[provider]} is at ${Math.min(snapshot[provider], cap)}/${cap}`;
  });
  return (
    `Daily safe sending cap reached for the ${snapshot.day} ${snapshot.dayTimezone} day. ` +
    `${parts.join(", ")}. Combined safe cap is ${EMAIL_COMBINED_SAFE_CAP}/day.`
  );
}

function orderProviders(choice: EmailProviderChoice, env: Required<EmailEnv>): EmailProviderId[] {
  if (choice !== "auto") {
    return providerReady(choice, env) ? [choice] : [];
  }
  return EMAIL_PROVIDERS.filter((provider) => providerReady(provider, env));
}

async function sendWithProvider(
  provider: EmailProviderId,
  parsed: ParsedSend,
  to: string,
  env: Required<EmailEnv>,
  fetchImpl: typeof fetch,
): Promise<ProviderAttempt> {
  if (provider === "brevo") return sendBrevo(parsed, to, env, fetchImpl);
  if (provider === "mailjet") return sendMailjet(parsed, to, env, fetchImpl);
  if (isEmailResendSlot(provider)) {
    return sendResend(parsed, to, env, fetchImpl, trimmed(env[RESEND_SLOT_ENV[provider].key]));
  }
  if (provider === "mailtrap") return sendMailtrap(parsed, to, env, fetchImpl);
  if (provider === "mailgun") return sendMailgun(parsed, to, env, fetchImpl);
  if (provider === "maileroo") return sendMaileroo(parsed, to, env, fetchImpl);
  return sendElasticEmail(parsed, to, env, fetchImpl);
}

function providerLimit(
  provider: EmailProviderId,
  configured: boolean,
  snapshot: EmailQuotaSnapshot,
): EmailProviderStatus {
  return {
    configured,
    freeDaily: EMAIL_FREE_DAILY[provider],
    safeCap: EMAIL_SAFE_CAP[provider],
    sentToday: snapshot[provider],
    remaining: configured ? remainingFor(provider, snapshot[provider]) : 0,
  };
}

export async function readEmailStatus(deps: EmailDeps = {}): Promise<EmailStatus> {
  const env = readEnv(deps.env);
  const quota = deps.quota ?? getEmailQuotaStore(deps.env as NodeJS.ProcessEnv | undefined);
  const day = utcDay(deps.now);
  const snapshot = await quota.snapshot(day);
  const configured = {
    brevo: brevoConfigured(env),
    mailjet: mailjetConfigured(env),
    resend: resendConfigured(env),
    resend2: resendSlotConfigured("resend2", env),
    resend3: resendSlotConfigured("resend3", env),
    resend4: resendSlotConfigured("resend4", env),
    resend5: resendSlotConfigured("resend5", env),
    resend6: resendSlotConfigured("resend6", env),
    resend7: resendSlotConfigured("resend7", env),
    resend8: resendSlotConfigured("resend8", env),
    mailtrap: mailtrapConfigured(env),
    mailgun: mailgunConfigured(env),
    maileroo: mailerooConfigured(env),
    elasticemail: elasticEmailConfigured(env),
  };
  const limits = {
    brevo: providerLimit("brevo", configured.brevo, snapshot),
    mailjet: providerLimit("mailjet", configured.mailjet, snapshot),
    resend: providerLimit("resend", configured.resend, snapshot),
    resend2: providerLimit("resend2", configured.resend2, snapshot),
    resend3: providerLimit("resend3", configured.resend3, snapshot),
    resend4: providerLimit("resend4", configured.resend4, snapshot),
    resend5: providerLimit("resend5", configured.resend5, snapshot),
    resend6: providerLimit("resend6", configured.resend6, snapshot),
    resend7: providerLimit("resend7", configured.resend7, snapshot),
    resend8: providerLimit("resend8", configured.resend8, snapshot),
    mailtrap: providerLimit("mailtrap", configured.mailtrap, snapshot),
    mailgun: providerLimit("mailgun", configured.mailgun, snapshot),
    maileroo: providerLimit("maileroo", configured.maileroo, snapshot),
    elasticemail: providerLimit("elasticemail", configured.elasticemail, snapshot),
    combined: {
      freeDaily: EMAIL_COMBINED_FREE_DAILY,
      safeCap: EMAIL_COMBINED_SAFE_CAP,
      sentToday: EMAIL_PROVIDERS.reduce((sum, provider) => sum + snapshot[provider], 0),
      remaining: EMAIL_PROVIDERS.reduce((sum, provider) => sum + (configured[provider] ? remainingFor(provider, snapshot[provider]) : 0), 0),
    },
  };
  const fromAddress = defaultFromAddress(env) || null;

  return {
    ok: true,
    ...configured,
    limits,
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
  const order = orderProviders(parsed.provider, env);
  if (order.length === 0) {
    const missing =
      parsed.provider === "auto"
        ? "No email provider is configured. Set BREVO_API_KEY, MAILJET_API_KEY and MAILJET_SECRET_KEY, RESEND_API_KEY, RESEND_API_KEY_2, RESEND_API_KEY_3, RESEND_API_KEY_4, RESEND_API_KEY_5, RESEND_API_KEY_6, RESEND_API_KEY_7, RESEND_API_KEY_8, MAILTRAP_API_TOKEN, MAILGUN_API_KEY, MAILEROO_API_KEY, or ELASTIC_EMAIL_API_KEY."
        : PROVIDER_MISSING[parsed.provider];
    return { to, sent: false, failed: true, provider: null, messageId: null, error: missing };
  }

  const errors: string[] = [];
  let lastProvider: EmailProviderId | null = null;

  for (const provider of order) {
    lastProvider = provider;
    const reserved = await quota.reserve(provider, day, EMAIL_SAFE_CAP[provider]);
    if (!reserved) {
      errors.push(`${EMAIL_PROVIDER_LABEL[provider]} is at its safe daily cap of ${EMAIL_SAFE_CAP[provider]}.`);
      continue;
    }

    const attemptParsed = senderFor(parsed, provider, env);
    const attempt = await sendWithProvider(provider, attemptParsed, to, env, fetchImpl);

    if (attempt.ok) {
      return { to, sent: true, failed: false, provider, messageId: attempt.messageId, error: null };
    }

    if (attempt.quota) {
      await quota.exhaust(provider, day, EMAIL_SAFE_CAP[provider]);
    } else if (!attempt.uncertain) {
      await quota.release(provider, day);
    }

    errors.push(`${EMAIL_PROVIDER_LABEL[provider]}: ${attempt.error}`);
    if (!attempt.failover || parsed.provider !== "auto") break;
  }

  const latest = await quota.snapshot(day);
  const autoCapped =
    parsed.provider === "auto" && order.every((provider) => remainingFor(provider, latest[provider]) === 0);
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

  const branded = applyBrandedEmail(parsed, env);
  const outgoing = { ...parsed, text: branded.text, html: branded.html };

  const fetchImpl = deps.fetchImpl ?? fetch;
  const quota = deps.quota ?? getEmailQuotaStore(deps.env as NodeJS.ProcessEnv | undefined);
  const day = utcDay(deps.now);
  const results: EmailRecipientResult[] = [];

  for (const to of outgoing.recipients) {
    results.push(await sendOne(outgoing, to, env, fetchImpl, quota, day));
  }

  const sent = results.filter((result) => result.sent).length;
  const failed = results.length - sent;
  const sentAt = (deps.now ?? new Date()).toISOString();
  const body = outgoing.text.trim() ? outgoing.text : outgoing.html;
  const logStore = deps.sendLogs === undefined ? getEmailSendLogStore() : deps.sendLogs;
  await recordEmailSendLogs(
    results.map((result) => ({
      recipientEmail: result.to,
      subject: outgoing.subject,
      body,
      mode: deps.sendMode ?? "single",
      status: result.sent ? "sent" : "failed",
      resendId: result.sent ? result.messageId : null,
      errorMessage: result.failed ? result.error : null,
      sentAt,
    })),
    logStore,
  );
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
  return emailSecrets(readEnv(env))
    .filter(Boolean)
    .some((secret) => blob.includes(secret));
}
