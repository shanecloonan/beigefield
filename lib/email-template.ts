/**
 * Branded HTML layout for /email and /api/email/send.
 * Table-based and inline-styled so Gmail, Apple Mail, and Outlook render it.
 */

export const EMAIL_SITE_URL_FALLBACK = "https://www.beigefield.com";
export const EMAIL_HERO_PATH = "/moneyfund-email-header.jpg";
export const EMAIL_HERO_WIDTH = 600;
export const EMAIL_HERO_HEIGHT = 600;
/** Average edge color sampled from the MoneyFund.com banner. */
export const EMAIL_HERO_BG = "#0d1b16";
/** Gold sampled from the crest ring. */
export const EMAIL_GOLD = "#b8984a";
export const EMAIL_CREAM = "#f3eee6";
export const EMAIL_MUTED = "#c5cfc8";
export const EMAIL_TEMPLATE_MARK = "moneyfund-email-layout";

const BODY_FONT =
  "Georgia, 'Times New Roman', Times, serif";
const UI_FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";

export type EmailTemplateEnv = {
  SITE_URL?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  EMAIL_SITE_URL?: string;
} & Record<string, string | undefined>;

export type EmailTemplateInput = {
  subject: string;
  text: string;
  html: string;
};

export type BrandedEmailBodies = {
  text: string;
  html: string;
};

function trimmed(value: string | undefined): string {
  return value?.trim() ?? "";
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function emailSiteUrl(env: EmailTemplateEnv = process.env): string {
  const raw =
    trimmed(env.SITE_URL) ||
    trimmed(env.NEXT_PUBLIC_SITE_URL) ||
    trimmed(env.EMAIL_SITE_URL) ||
    EMAIL_SITE_URL_FALLBACK;
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return EMAIL_SITE_URL_FALLBACK;
    return url.origin;
  } catch {
    return EMAIL_SITE_URL_FALLBACK;
  }
}

export function emailHeroUrl(env: EmailTemplateEnv = process.env): string {
  return `${emailSiteUrl(env)}${EMAIL_HERO_PATH}`;
}

function stripHtml(value: string): string {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function innerHtml(html: string): string {
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  return (body?.[1] ?? html).trim();
}

function alreadyBranded(html: string): boolean {
  return html.includes(EMAIL_TEMPLATE_MARK);
}

function linkifyEscaped(escaped: string): string {
  return escaped.replace(
    /\b((?:https?:\/\/|www\.)[^\s<]+)/gi,
    (match) => {
      const trimmedMatch = match.replace(/[),.;:!?]+$/g, "");
      const trail = match.slice(trimmedMatch.length);
      const href = trimmedMatch.toLowerCase().startsWith("www.")
        ? `https://${trimmedMatch}`
        : trimmedMatch;
      return `<a href="${href}" style="color:${EMAIL_GOLD};text-decoration:underline;">${trimmedMatch}</a>${trail}`;
    },
  );
}

export function textToEmailHtml(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (!normalized) return "";
  return normalized
    .split(/\n{2,}/)
    .map((paragraph) => {
      const escaped = escapeHtml(paragraph);
      const withBreaks = escaped.replace(/\n/g, "<br>\n");
      return `<p style="margin:0 0 18px;padding:0;font-family:${BODY_FONT};font-size:17px;line-height:1.7;color:${EMAIL_CREAM};">${linkifyEscaped(withBreaks)}</p>`;
    })
    .join("");
}

function htmlBodyContent(html: string): string {
  const inner = innerHtml(html);
  if (!inner) return "";
  return `<div style="margin:0;padding:0;font-family:${BODY_FONT};font-size:17px;line-height:1.7;color:${EMAIL_CREAM};">${inner}</div>`;
}

function preheaderText(text: string, html: string): string {
  const source = text.trim() ? text : stripHtml(html);
  const line = source
    .split(/\n/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .find(Boolean);
  return line ? line.slice(0, 140) : "MoneyFund.com";
}

export function renderBrandedEmailHtml(
  input: EmailTemplateInput,
  env: EmailTemplateEnv = process.env,
): string {
  const heroUrl = emailHeroUrl(env);
  const siteUrl = emailSiteUrl(env);
  const subject = escapeHtml(input.subject.trim() || "MoneyFund.com");
  const preheader = escapeHtml(preheaderText(input.text, input.html));
  const body = input.html.trim() ? htmlBodyContent(input.html) : textToEmailHtml(input.text);

  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>${subject}</title>
  <!-- ${EMAIL_TEMPLATE_MARK} -->
</head>
<body style="margin:0;padding:0;background-color:${EMAIL_HERO_BG};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background-color:${EMAIL_HERO_BG};border-collapse:collapse;">
    <tr>
      <td align="center" style="padding:0;background-color:${EMAIL_HERO_BG};">
        <table role="presentation" width="${EMAIL_HERO_WIDTH}" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:${EMAIL_HERO_WIDTH}px;background-color:${EMAIL_HERO_BG};border-collapse:collapse;">
          <tr>
            <td align="center" style="padding:0;background-color:${EMAIL_HERO_BG};line-height:0;font-size:0;">
              <img src="${escapeHtml(heroUrl)}" alt="MoneyFund.com" width="${EMAIL_HERO_WIDTH}" height="${EMAIL_HERO_HEIGHT}" style="display:block;width:100%;max-width:${EMAIL_HERO_WIDTH}px;height:auto;border:0;outline:none;text-decoration:none;background-color:${EMAIL_HERO_BG};">
            </td>
          </tr>
          <tr>
            <td style="padding:0 36px;background-color:${EMAIL_HERO_BG};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">
                <tr>
                  <td style="height:1px;line-height:1px;font-size:1px;background-color:${EMAIL_GOLD};">&nbsp;</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:36px 36px 20px;background-color:${EMAIL_HERO_BG};">
              ${body}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:8px 36px 40px;background-color:${EMAIL_HERO_BG};">
              <p style="margin:0;font-family:${UI_FONT};font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:${EMAIL_GOLD};">MoneyFund.com</p>
              <p style="margin:10px 0 0;font-family:${UI_FONT};font-size:12px;line-height:1.5;color:${EMAIL_MUTED};"><a href="${escapeHtml(siteUrl)}" style="color:${EMAIL_MUTED};text-decoration:none;">The World’s Biggest Hedge Fun</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function applyBrandedEmail(
  input: EmailTemplateInput,
  env: EmailTemplateEnv = process.env,
): BrandedEmailBodies {
  const text = input.text.trim() ? input.text : stripHtml(input.html);
  if (alreadyBranded(input.html)) {
    return { text, html: input.html };
  }
  return {
    text,
    html: renderBrandedEmailHtml({ ...input, text }, env),
  };
}
