import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GET as getEmailStatus } from "../app/api/email/status/route";
import { POST as postEmailSend } from "../app/api/email/send/route";
import {
  applyDeskEmailCopy,
  authorizeEmailRequest,
  emailStatusContainsSecret,
  parseEmailSendRequest,
  parseRecipientList,
  readEmailStatus,
  sendEmail,
} from "./email";
import { EMAIL_HARDCODED_BODY, EMAIL_HARDCODED_SUBJECT } from "./email-copy";
import { EMAIL_SAFE_CAP, createMemoryEmailQuotaStore, utcDay } from "./email-quota";

const env = {
  BREVO_API_KEY: "brevo-test-key",
  BREVO_FROM_EMAIL: "brevo@example.com",
  MAILJET_API_KEY: "mailjet-test-key",
  MAILJET_SECRET_KEY: "mailjet-test-secret",
  MAILJET_FROM_EMAIL: "mailjet@example.com",
  RESEND_API_KEY: "re_test_key",
  RESEND_FROM_EMAIL: "resend@example.com",
  MAILTRAP_API_TOKEN: "mailtrap-test-token",
  MAILGUN_API_KEY: "mailgun-test-key",
  MAILGUN_DOMAIN: "beigefield.com",
  MAILEROO_API_KEY: "maileroo-test-key",
  ELASTIC_EMAIL_API_KEY: "elastic-test-key",
  EMAIL_FROM_ADDRESS: "desk@example.com",
  EMAIL_FROM_NAME: "Beigefield Desk",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function formBody(init?: RequestInit): URLSearchParams {
  const body = init?.body;
  if (body instanceof URLSearchParams) return body;
  return new URLSearchParams(String(body ?? ""));
}

describe("email recipients", () => {
  it("accepts a string or array and drops duplicates", () => {
    assert.deepEqual(parseRecipientList("Ada@example.com, ada@example.com\nalan@example.com"), [
      "Ada@example.com",
      "alan@example.com",
    ]);
    assert.deepEqual(parseRecipientList(["ada@example.com", "alan@example.com"]), [
      "ada@example.com",
      "alan@example.com",
    ]);
    assert.deepEqual(parseRecipientList("ada@example.com; alan@example.com bob@example.com"), [
      "ada@example.com",
      "alan@example.com",
      "bob@example.com",
    ]);
  });
});

describe("hardcoded email copy", () => {
  it("keeps the exact subject and four-paragraph body", () => {
    assert.equal(EMAIL_HARDCODED_SUBJECT, "Urgent Alert");
    assert.equal(
      EMAIL_HARDCODED_BODY,
      [
        "My name is Shane, founder of MoneyFund.",
        "",
        "Im emailing you today to tell you that the permanent underclass is coming.",
        "",
        "Investing in my vision for the future is one of very few ways left to free yourself from Ai enslavement.",
        "",
        "Visit MoneyFund .com to secure generational wealth for your bloodline today.",
      ].join("\n"),
    );
    assert.equal(EMAIL_HARDCODED_BODY.split(/\n{2,}/).length, 4);
  });

  it("defaults omitted subject, text, and message to the hardcoded copy", () => {
    const omitted = parseEmailSendRequest({ to: "ada@example.com" }, env);
    assert.equal("error" in omitted, false);
    if ("error" in omitted) return;
    assert.equal(omitted.subject, EMAIL_HARDCODED_SUBJECT);
    assert.equal(omitted.text, EMAIL_HARDCODED_BODY);
    assert.equal(omitted.html, "");

    const blank = parseEmailSendRequest(
      { to: "ada@example.com", subject: "  ", text: "  ", message: "  " },
      env,
    );
    assert.equal("error" in blank, false);
    if ("error" in blank) return;
    assert.equal(blank.subject, EMAIL_HARDCODED_SUBJECT);
    assert.equal(blank.text, EMAIL_HARDCODED_BODY);
  });

  it("accepts message as the body when text is omitted", () => {
    const parsed = parseEmailSendRequest(
      { to: "ada@example.com", message: "Custom note from a script" },
      env,
    );
    assert.equal("error" in parsed, false);
    if ("error" in parsed) return;
    assert.equal(parsed.subject, EMAIL_HARDCODED_SUBJECT);
    assert.equal(parsed.text, "Custom note from a script");
  });

  it("forces the hardcoded copy on same-origin /email requests", () => {
    const request = new Request("https://www.beigefield.com/api/email/send", {
      method: "POST",
      headers: { origin: "https://www.beigefield.com" },
    });
    const rewritten = applyDeskEmailCopy(
      { to: "ada@example.com", subject: "Hello", text: "Hi", html: "<p>Hi</p>" },
      request,
    ) as { subject: string; text: string; html: string; to: string };
    assert.equal(rewritten.to, "ada@example.com");
    assert.equal(rewritten.subject, EMAIL_HARDCODED_SUBJECT);
    assert.equal(rewritten.text, EMAIL_HARDCODED_BODY);
    assert.equal(rewritten.html, "");

    const scripted = applyDeskEmailCopy(
      { to: "ada@example.com", subject: "Hello", text: "Hi" },
      new Request("https://www.beigefield.com/api/email/send", { method: "POST" }),
    ) as { subject: string; text: string };
    assert.equal(scripted.subject, "Hello");
    assert.equal(scripted.text, "Hi");
  });
});

describe("email status", () => {
  it("reports configuration, free tiers, and safe caps without secrets", async () => {
    const quota = createMemoryEmailQuotaStore();
    const status = await readEmailStatus({ env, quota, now: new Date("2026-12-20T15:00:00Z") });
    assert.equal(status.brevo, true);
    assert.equal(status.mailjet, true);
    assert.equal(status.resend, true);
    assert.equal(status.mailtrap, true);
    assert.equal(status.mailgun, true);
    assert.equal(status.maileroo, true);
    assert.equal(status.elasticemail, true);
    assert.equal(status.limits.brevo.freeDaily, 300);
    assert.equal(status.limits.mailjet.freeDaily, 200);
    assert.equal(status.limits.resend.freeDaily, 100);
    assert.equal(status.limits.mailtrap.freeDaily, 150);
    assert.equal(status.limits.mailgun.freeDaily, 100);
    assert.equal(status.limits.maileroo.freeDaily, 100);
    assert.equal(status.limits.elasticemail.freeDaily, 100);
    assert.equal(status.limits.brevo.safeCap, 299);
    assert.equal(status.limits.mailjet.safeCap, 199);
    assert.equal(status.limits.resend.safeCap, 99);
    assert.equal(status.limits.mailtrap.safeCap, 149);
    assert.equal(status.limits.mailgun.safeCap, 99);
    assert.equal(status.limits.maileroo.safeCap, 99);
    assert.equal(status.limits.elasticemail.safeCap, 99);
    assert.equal(status.resend2, false);
    assert.equal(status.resend3, false);
    assert.equal(status.resend4, false);
    assert.equal(status.resend5, false);
    assert.equal(status.resend6, false);
    assert.equal(status.resend7, false);
    assert.equal(status.resend8, false);
    assert.equal(status.limits.resend2.freeDaily, 100);
    assert.equal(status.limits.resend2.safeCap, 99);
    assert.equal(status.limits.resend5.safeCap, 99);
    assert.equal(status.limits.resend6.freeDaily, 100);
    assert.equal(status.limits.resend6.safeCap, 99);
    assert.equal(status.limits.resend8.safeCap, 99);
    assert.equal(status.limits.combined.safeCap, 1736);
    assert.equal(status.limits.combined.freeDaily, 1750);
    assert.equal(status.day, "2026-12-20");
    assert.equal(status.dayTimezone, "UTC");
    assert.equal(status.fromAddress, "desk@example.com");
    assert.equal(status.authRequired, false);
    assert.equal(emailStatusContainsSecret(status, env), false);
    const blob = JSON.stringify(status);
    assert.equal(blob.includes("brevo-test-key"), false);
    assert.equal(blob.includes("mailjet-test-secret"), false);
    assert.equal(blob.includes("re_test_key"), false);
    assert.equal(blob.includes("mailtrap-test-token"), false);
    assert.equal(blob.includes("mailgun-test-key"), false);
    assert.equal(blob.includes("maileroo-test-key"), false);
    assert.equal(blob.includes("elastic-test-key"), false);
  });
});

describe("email send", () => {
  it("sends the hardcoded copy when only recipients are provided", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", provider: "brevo" },
      {
        env,
        quota,
        fetchImpl: async (_url, init) => {
          const payload = JSON.parse(String(init?.body)) as {
            subject?: string;
            textContent?: string;
            htmlContent?: string;
          };
          assert.equal(payload.subject, EMAIL_HARDCODED_SUBJECT);
          assert.equal(payload.textContent, EMAIL_HARDCODED_BODY);
          assert.match(payload.htmlContent ?? "", /moneyfund-email-layout/);
          assert.match(payload.htmlContent ?? "", /alt="MoneyFund.com"/);
          assert.match(payload.htmlContent ?? "", /My name is Shane, founder of MoneyFund\./);
          assert.match(
            payload.htmlContent ?? "",
            /Visit MoneyFund \.com to secure generational wealth for your bloodline today\./,
          );
          return jsonResponse({ messageId: "<hardcoded>" }, 201);
        },
      },
    );
    assert.equal(result.ok, true);
  });

  it("sends each recipient separately through Brevo", async () => {
    const quota = createMemoryEmailQuotaStore();
    const seen: string[] = [];
    const result = await sendEmail(
      {
        to: ["ada@example.com", "alan@example.com"],
        subject: "Hello",
        text: "Hi",
        provider: "brevo",
      },
      {
        env,
        quota,
        now: new Date("2026-12-20T15:00:00Z"),
        fetchImpl: async (url, init) => {
          assert.equal(String(url), "https://api.brevo.com/v3/smtp/email");
          const headers = new Headers(init?.headers);
          assert.equal(headers.get("api-key"), "brevo-test-key");
          const payload = JSON.parse(String(init?.body)) as {
            to: Array<{ email: string }>;
            textContent?: string;
            htmlContent?: string;
          };
          assert.equal(payload.to.length, 1);
          assert.equal(payload.textContent, "Hi");
          assert.match(payload.htmlContent ?? "", /moneyfund-email-layout/);
          assert.match(payload.htmlContent ?? "", /alt="MoneyFund.com"/);
          seen.push(payload.to[0]?.email ?? "");
          return jsonResponse({ messageId: `<${payload.to[0]?.email}>` }, 201);
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(seen, ["ada@example.com", "alan@example.com"]);
    assert.equal(result.results[0]?.provider, "brevo");
    assert.equal(result.results[0]?.sent, true);
    assert.equal(result.results[1]?.to, "alan@example.com");
    const snapshot = await quota.snapshot("2026-12-20");
    assert.equal(snapshot.brevo, 2);
  });

  it("sends through Mailjet with basic auth", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", html: "<p>Hi</p>", provider: "mailjet" },
      {
        env,
        quota,
        fetchImpl: async (url, init) => {
          assert.equal(String(url), "https://api.mailjet.com/v3.1/send");
          const headers = new Headers(init?.headers);
          assert.equal(
            headers.get("authorization"),
            `Basic ${Buffer.from("mailjet-test-key:mailjet-test-secret").toString("base64")}`,
          );
          const payload = JSON.parse(String(init?.body)) as {
            Messages: Array<{ To: Array<{ Email: string }> }>;
          };
          assert.equal(payload.Messages.length, 1);
          assert.equal(payload.Messages[0]?.To.length, 1);
          return jsonResponse({
            Messages: [{ Status: "success", To: [{ Email: "ada@example.com", MessageID: 42 }] }],
          });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "mailjet");
    assert.equal(result.results[0]?.messageId, "42");
  });

  it("wraps every provider payload in the MoneyFund HTML layout and keeps text", async () => {
    const cases: Array<{
      provider: "brevo" | "mailjet" | "resend" | "resend8" | "mailtrap" | "mailgun" | "maileroo" | "elasticemail";
      env: Record<string, string>;
      read: (init?: RequestInit) => { text: string; html: string };
    }> = [
      {
        provider: "brevo",
        env,
        read: (init) => {
          const payload = JSON.parse(String(init?.body)) as { textContent: string; htmlContent: string };
          return { text: payload.textContent, html: payload.htmlContent };
        },
      },
      {
        provider: "mailjet",
        env,
        read: (init) => {
          const payload = JSON.parse(String(init?.body)) as {
            Messages: Array<{ TextPart: string; HTMLPart: string }>;
          };
          return { text: payload.Messages[0]?.TextPart ?? "", html: payload.Messages[0]?.HTMLPart ?? "" };
        },
      },
      {
        provider: "resend",
        env,
        read: (init) => {
          const payload = JSON.parse(String(init?.body)) as { text: string; html: string };
          return { text: payload.text, html: payload.html };
        },
      },
      {
        provider: "resend8",
        env: { ...env, RESEND_API_KEY_8: "re_slot_8", RESEND_FROM_EMAIL_8: "resend8@example.com" },
        read: (init) => {
          const payload = JSON.parse(String(init?.body)) as { text: string; html: string };
          return { text: payload.text, html: payload.html };
        },
      },
      {
        provider: "mailtrap",
        env,
        read: (init) => {
          const payload = JSON.parse(String(init?.body)) as { text: string; html: string };
          return { text: payload.text, html: payload.html };
        },
      },
      {
        provider: "mailgun",
        env,
        read: (init) => {
          const form = formBody(init);
          return { text: form.get("text") ?? "", html: form.get("html") ?? "" };
        },
      },
      {
        provider: "maileroo",
        env,
        read: (init) => {
          const payload = JSON.parse(String(init?.body)) as { plain: string; html: string };
          return { text: payload.plain, html: payload.html };
        },
      },
      {
        provider: "elasticemail",
        env,
        read: (init) => {
          const payload = JSON.parse(String(init?.body)) as {
            Content: { Body: Array<{ ContentType: string; Content: string }> };
          };
          const html = payload.Content.Body.find((part) => part.ContentType === "HTML")?.Content ?? "";
          const text = payload.Content.Body.find((part) => part.ContentType === "PlainText")?.Content ?? "";
          return { text, html };
        },
      },
    ];

    for (const row of cases) {
      const quota = createMemoryEmailQuotaStore();
      const result = await sendEmail(
        { to: "ada@example.com", subject: "Hello", text: "Plain note", provider: row.provider },
        {
          env: row.env,
          quota,
          fetchImpl: async (_url, init) => {
            const bodies = row.read(init);
            assert.equal(bodies.text, "Plain note");
            assert.match(bodies.html, /moneyfund-email-layout/);
            assert.match(bodies.html, /alt="MoneyFund.com"/);
            assert.match(bodies.html, /Plain note/);
            if (row.provider === "mailjet") {
              return jsonResponse({
                Messages: [{ Status: "success", To: [{ Email: "ada@example.com", MessageID: 1 }] }],
              });
            }
            if (row.provider === "mailtrap") return jsonResponse({ success: true, message_ids: ["m"] });
            if (row.provider === "maileroo") return jsonResponse({ success: true, data: { reference_id: "m" } });
            if (row.provider === "elasticemail") return jsonResponse({ MessageID: "m" });
            if (row.provider === "brevo") return jsonResponse({ messageId: "m" }, 201);
            return jsonResponse({ id: "m" });
          },
        },
      );
      assert.equal(result.ok, true, row.provider);
    }
  });

  it("sends through Resend with a bearer token", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      {
        to: "ada@example.com",
        subject: "Hello",
        text: "Hi",
        html: "<p>Hi</p>",
        replyTo: "reply@example.com",
        provider: "resend",
      },
      {
        env,
        quota,
        fetchImpl: async (url, init) => {
          assert.equal(String(url), "https://api.resend.com/emails");
          const headers = new Headers(init?.headers);
          assert.equal(headers.get("authorization"), "Bearer re_test_key");
          const payload = JSON.parse(String(init?.body)) as {
            from: string;
            to: string;
            subject: string;
            text: string;
            html: string;
            reply_to: string;
          };
          assert.equal(payload.to, "ada@example.com");
          assert.equal(payload.from, "Beigefield Desk <resend@example.com>");
          assert.equal(payload.reply_to, "reply@example.com");
          assert.equal(payload.text, "Hi");
          assert.match(payload.html, /moneyfund-email-layout/);
          assert.match(payload.html, /alt="MoneyFund.com"/);
          assert.match(payload.html, /https:\/\/www\.beigefield\.com\/moneyfund-email-header\.jpg/);
          assert.match(payload.html, /<p>Hi<\/p>/);
          return jsonResponse({ id: "resend-msg-1" });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "resend");
    assert.equal(result.results[0]?.messageId, "resend-msg-1");
  });

  it("sends through Mailtrap with a bearer token", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      {
        to: "ada@example.com",
        text: "Hi",
        html: "<p>Hi</p>",
        replyTo: "reply@example.com",
        provider: "mailtrap",
      },
      {
        env,
        quota,
        fetchImpl: async (url, init) => {
          assert.equal(String(url), "https://send.api.mailtrap.io/api/send");
          const headers = new Headers(init?.headers);
          assert.equal(headers.get("authorization"), "Bearer mailtrap-test-token");
          const payload = JSON.parse(String(init?.body)) as {
            from: { email: string; name: string };
            to: Array<{ email: string }>;
            subject: string;
            text: string;
            html: string;
            reply_to: { email: string };
          };
          assert.equal(payload.from.email, "desk@example.com");
          assert.equal(payload.to[0]?.email, "ada@example.com");
          assert.equal(payload.subject, EMAIL_HARDCODED_SUBJECT);
          assert.equal(payload.reply_to.email, "reply@example.com");
          return jsonResponse({ success: true, message_ids: ["mailtrap-msg-1"] });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "mailtrap");
    assert.equal(result.results[0]?.messageId, "mailtrap-msg-1");
  });

  it("sends through Mailgun with form encoding and basic auth", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      {
        to: "ada@example.com",
        subject: "Hello",
        text: "Hi",
        html: "<p>Hi</p>",
        replyTo: "reply@example.com",
        provider: "mailgun",
      },
      {
        env,
        quota,
        fetchImpl: async (url, init) => {
          assert.equal(String(url), "https://api.mailgun.net/v3/beigefield.com/messages");
          const headers = new Headers(init?.headers);
          assert.equal(
            headers.get("authorization"),
            `Basic ${Buffer.from("api:mailgun-test-key").toString("base64")}`,
          );
          const form = formBody(init);
          assert.equal(form.get("from"), "Beigefield Desk <desk@example.com>");
          assert.equal(form.get("to"), "ada@example.com");
          assert.equal(form.get("subject"), "Hello");
          assert.equal(form.get("text"), "Hi");
          const html = form.get("html") ?? "";
          assert.match(html, /moneyfund-email-layout/);
          assert.match(html, /alt="MoneyFund.com"/);
          assert.match(html, /<p>Hi<\/p>/);
          assert.equal(form.get("h:Reply-To"), "reply@example.com");
          return jsonResponse({ id: "<mailgun-msg-1>", message: "Queued. Thank you." });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "mailgun");
    assert.equal(result.results[0]?.messageId, "<mailgun-msg-1>");
  });

  it("uses the Mailgun EU host when MAILGUN_REGION=eu", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "mailgun" },
      {
        env: { ...env, MAILGUN_REGION: "eu" },
        quota,
        fetchImpl: async (url) => {
          assert.equal(String(url), "https://api.eu.mailgun.net/v3/beigefield.com/messages");
          return jsonResponse({ id: "<mailgun-eu>" });
        },
      },
    );
    assert.equal(result.ok, true);
  });

  it("sends through Maileroo with X-Api-Key", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      {
        to: "ada@example.com",
        subject: "Hello",
        text: "Hi",
        html: "<p>Hi</p>",
        replyTo: "reply@example.com",
        provider: "maileroo",
      },
      {
        env,
        quota,
        fetchImpl: async (url, init) => {
          assert.equal(String(url), "https://smtp.maileroo.com/api/v2/emails");
          const headers = new Headers(init?.headers);
          assert.equal(headers.get("x-api-key"), "maileroo-test-key");
          const payload = JSON.parse(String(init?.body)) as {
            from: { address: string; display_name: string };
            to: Array<{ address: string }>;
            subject: string;
            plain: string;
            html: string;
            reply_to: { address: string };
          };
          assert.equal(payload.from.address, "desk@example.com");
          assert.equal(payload.from.display_name, "Beigefield Desk");
          assert.equal(payload.to[0]?.address, "ada@example.com");
          assert.equal(payload.plain, "Hi");
          assert.equal(payload.reply_to.address, "reply@example.com");
          return jsonResponse({
            success: true,
            message: "The email has been scheduled for delivery.",
            data: { reference_id: "maileroo-ref-1" },
          });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "maileroo");
    assert.equal(result.results[0]?.messageId, "maileroo-ref-1");
  });

  it("sends through Elastic Email with the v4 transactional payload", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      {
        to: "ada@example.com",
        subject: "Hello",
        text: "Hi",
        html: "<p>Hi</p>",
        replyTo: "reply@example.com",
        provider: "elasticemail",
      },
      {
        env,
        quota,
        fetchImpl: async (url, init) => {
          assert.equal(String(url), "https://api.elasticemail.com/v4/emails/transactional");
          const headers = new Headers(init?.headers);
          assert.equal(headers.get("x-elasticemail-apikey"), "elastic-test-key");
          const payload = JSON.parse(String(init?.body)) as {
            Recipients: { To: string[] };
            Content: {
              From: string;
              Subject: string;
              ReplyTo: string;
              Body: Array<{ ContentType: string; Content: string }>;
            };
          };
          assert.deepEqual(payload.Recipients.To, ["ada@example.com"]);
          assert.equal(payload.Content.From, "Beigefield Desk <desk@example.com>");
          assert.equal(payload.Content.ReplyTo, "reply@example.com");
          assert.equal(payload.Content.Body[0]?.ContentType, "HTML");
          assert.equal(payload.Content.Body[1]?.ContentType, "PlainText");
          assert.match(payload.Content.Body[0]?.Content ?? "", /moneyfund-email-layout/);
          assert.equal(payload.Content.Body[1]?.Content, "Hi");
          return jsonResponse({ TransactionID: "txn-1", MessageID: "elastic-msg-1" });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "elasticemail");
    assert.equal(result.results[0]?.messageId, "elastic-msg-1");
  });

  it("uses onboarding@resend.dev when Resend has no configured from address", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "resend" },
      {
        env: { RESEND_API_KEY: "re_test_key" },
        quota,
        fetchImpl: async (_url, init) => {
          const payload = JSON.parse(String(init?.body)) as { from: string };
          assert.equal(payload.from, "MoneyFund <onboarding@resend.dev>");
          return jsonResponse({ id: "resend-msg-2" });
        },
      },
    );
    assert.equal(result.ok, true);
  });

  it("fails over from Brevo to Mailjet on a rate limit", async () => {
    const quota = createMemoryEmailQuotaStore();
    const hosts: string[] = [];
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "auto" },
      {
        env: {
          BREVO_API_KEY: env.BREVO_API_KEY,
          MAILJET_API_KEY: env.MAILJET_API_KEY,
          MAILJET_SECRET_KEY: env.MAILJET_SECRET_KEY,
          EMAIL_FROM_ADDRESS: env.EMAIL_FROM_ADDRESS,
        },
        quota,
        fetchImpl: async (url) => {
          hosts.push(String(url));
          if (String(url).includes("brevo.com")) {
            return jsonResponse({ message: "rate limit" }, 429);
          }
          return jsonResponse({
            Messages: [{ Status: "success", To: [{ MessageID: 7 }] }],
          });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "mailjet");
    assert.equal(hosts.some((host) => host.includes("brevo.com")), true);
    assert.equal(hosts.some((host) => host.includes("mailjet.com")), true);
  });

  it("fails over from Brevo to Resend when Mailjet is not configured", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "auto" },
      {
        env: {
          BREVO_API_KEY: env.BREVO_API_KEY,
          RESEND_API_KEY: env.RESEND_API_KEY,
          EMAIL_FROM_ADDRESS: env.EMAIL_FROM_ADDRESS,
        },
        quota,
        fetchImpl: async (url) => {
          if (String(url).includes("brevo.com")) {
            return jsonResponse({ message: "temporary outage" }, 503);
          }
          assert.equal(String(url), "https://api.resend.com/emails");
          return jsonResponse({ id: "resend-failover" });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "resend");
  });

  it("fails over from Mailtrap to Mailgun on a transient error", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", text: "Hi", provider: "auto" },
      {
        env: {
          MAILTRAP_API_TOKEN: env.MAILTRAP_API_TOKEN,
          MAILGUN_API_KEY: env.MAILGUN_API_KEY,
          EMAIL_FROM_ADDRESS: env.EMAIL_FROM_ADDRESS,
        },
        quota,
        fetchImpl: async (url) => {
          if (String(url).includes("mailtrap.io")) {
            return jsonResponse({ errors: ["temporary outage"] }, 503);
          }
          assert.equal(String(url).includes("api.mailgun.net"), true);
          return jsonResponse({ id: "<mailgun-failover>" });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "mailgun");
  });

  it("stops a provider at the safe daily cap and fails over", async () => {
    const quota = createMemoryEmailQuotaStore();
    const day = utcDay(new Date("2026-12-20T01:00:00Z"));
    await quota.exhaust("brevo", day, EMAIL_SAFE_CAP.brevo);
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "auto" },
      {
        env: {
          BREVO_API_KEY: env.BREVO_API_KEY,
          MAILJET_API_KEY: env.MAILJET_API_KEY,
          MAILJET_SECRET_KEY: env.MAILJET_SECRET_KEY,
          EMAIL_FROM_ADDRESS: env.EMAIL_FROM_ADDRESS,
        },
        quota,
        now: new Date("2026-12-20T01:00:00Z"),
        fetchImpl: async (url) => {
          assert.equal(String(url).includes("mailjet.com"), true);
          return jsonResponse({
            Messages: [{ Status: "success", To: [{ MessageID: 9 }] }],
          });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "mailjet");
  });

  it("stops Mailtrap at 149/day and fails over to Maileroo", async () => {
    const quota = createMemoryEmailQuotaStore();
    const day = "2026-12-20";
    await quota.exhaust("mailtrap", day, EMAIL_SAFE_CAP.mailtrap);
    const result = await sendEmail(
      { to: "ada@example.com", text: "Hi", provider: "auto" },
      {
        env: {
          MAILTRAP_API_TOKEN: env.MAILTRAP_API_TOKEN,
          MAILEROO_API_KEY: env.MAILEROO_API_KEY,
          EMAIL_FROM_ADDRESS: env.EMAIL_FROM_ADDRESS,
        },
        quota,
        now: new Date("2026-12-20T12:00:00Z"),
        fetchImpl: async (url) => {
          assert.equal(String(url), "https://smtp.maileroo.com/api/v2/emails");
          return jsonResponse({ success: true, data: { reference_id: "maileroo-cap" } });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "maileroo");
  });

  it("returns a quota-cap message when configured providers are at the safe cap", async () => {
    const quota = createMemoryEmailQuotaStore();
    const day = "2026-12-20";
    await quota.exhaust("brevo", day, EMAIL_SAFE_CAP.brevo);
    await quota.exhaust("mailjet", day, EMAIL_SAFE_CAP.mailjet);
    await quota.exhaust("resend", day, EMAIL_SAFE_CAP.resend);
    await quota.exhaust("mailtrap", day, EMAIL_SAFE_CAP.mailtrap);
    await quota.exhaust("mailgun", day, EMAIL_SAFE_CAP.mailgun);
    await quota.exhaust("maileroo", day, EMAIL_SAFE_CAP.maileroo);
    await quota.exhaust("elasticemail", day, EMAIL_SAFE_CAP.elasticemail);
    const result = await sendEmail(
      { to: "ada@example.com", text: "Hi" },
      {
        env,
        quota,
        now: new Date("2026-12-20T12:00:00Z"),
        fetchImpl: async () => {
          throw new Error("should not send");
        },
      },
    );
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /Daily safe sending cap reached/);
    assert.match(result.error, /299\/299/);
    assert.match(result.error, /199\/199/);
    assert.match(result.error, /149\/149/);
    assert.match(result.error, /99\/99/);
    assert.match(result.error, /1736\/day/);
  });

  it("redacts provider secrets from send errors", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", text: "Hi", provider: "mailtrap" },
      {
        env,
        quota,
        fetchImpl: async () => jsonResponse({ errors: [`bad token ${env.MAILTRAP_API_TOKEN}`] }, 401),
      },
    );
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.includes(env.MAILTRAP_API_TOKEN), false);
    assert.match(result.error, /\[redacted\]/);
  });
});

describe("resend slot pool", () => {
  const pooled = {
    RESEND_API_KEY: "re_slot_1",
    RESEND_FROM_EMAIL: "moneyfund@mail.beigefield.com",
    RESEND_API_KEY_2: "re_slot_2",
    RESEND_FROM_EMAIL_2: "moneyfund@mail2.beigefield.com",
    RESEND_API_KEY_3: "re_slot_3",
    RESEND_API_KEY_4: "re_slot_4",
    RESEND_API_KEY_5: "re_slot_5",
    RESEND_FROM_EMAIL_5: "moneyfund@mail5.beigefield.com",
    RESEND_API_KEY_6: "re_slot_6",
    RESEND_API_KEY_7: "re_slot_7",
    RESEND_API_KEY_8: "re_slot_8",
    RESEND_FROM_EMAIL_8: "moneyfund@mail8.beigefield.com",
    EMAIL_FROM_ADDRESS: "moneyfund@beigefield.com",
    EMAIL_FROM_NAME: "MoneyFund",
  };

  it("reports each configured Resend slot in status limits and combined remaining", async () => {
    const quota = createMemoryEmailQuotaStore();
    const status = await readEmailStatus({
      env: pooled,
      quota,
      now: new Date("2026-12-21T15:00:00Z"),
    });
    assert.equal(status.resend, true);
    assert.equal(status.resend2, true);
    assert.equal(status.resend3, true);
    assert.equal(status.resend4, true);
    assert.equal(status.resend5, true);
    assert.equal(status.resend6, true);
    assert.equal(status.resend7, true);
    assert.equal(status.resend8, true);
    assert.equal(status.limits.resend.safeCap, 99);
    assert.equal(status.limits.resend2.safeCap, 99);
    assert.equal(status.limits.resend3.remaining, 99);
    assert.equal(status.limits.resend4.freeDaily, 100);
    assert.equal(status.limits.resend5.configured, true);
    assert.equal(status.limits.resend6.safeCap, 99);
    assert.equal(status.limits.resend7.remaining, 99);
    assert.equal(status.limits.resend8.configured, true);
    assert.equal(status.limits.combined.remaining, 99 * 8);
    assert.equal(status.limits.combined.safeCap, 1736);
    assert.equal(status.limits.combined.sentToday, 0);
    assert.equal(emailStatusContainsSecret(status, pooled), false);
    const blob = JSON.stringify(status);
    assert.equal(blob.includes("re_slot_1"), false);
    assert.equal(blob.includes("re_slot_2"), false);
    assert.equal(blob.includes("re_slot_5"), false);
    assert.equal(blob.includes("re_slot_8"), false);
  });

  it("sends slot 2 with its own key, from address, and reply_to fallback", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "resend2" },
      {
        env: pooled,
        quota,
        fetchImpl: async (_url, init) => {
          const headers = new Headers(init?.headers);
          assert.equal(headers.get("authorization"), "Bearer re_slot_2");
          const payload = JSON.parse(String(init?.body)) as {
            from: string;
            reply_to?: string;
            text?: string;
            html?: string;
          };
          assert.equal(payload.from, "MoneyFund <moneyfund@mail2.beigefield.com>");
          assert.equal(payload.reply_to, "moneyfund@beigefield.com");
          assert.equal(payload.text, "Hi");
          assert.match(payload.html ?? "", /moneyfund-email-layout/);
          assert.match(payload.html ?? "", /https:\/\/www\.beigefield\.com\/moneyfund-email-header\.jpg/);
          return jsonResponse({ id: "resend2-msg-1" });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "resend2");
  });

  it("keeps an explicit replyTo on a slot that uses a different from address", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      {
        to: "ada@example.com",
        subject: "Hello",
        text: "Hi",
        provider: "resend2",
        replyTo: "desk@example.com",
      },
      {
        env: pooled,
        quota,
        fetchImpl: async (_url, init) => {
          const payload = JSON.parse(String(init?.body)) as { reply_to?: string };
          assert.equal(payload.reply_to, "desk@example.com");
          return jsonResponse({ id: "resend2-msg-2" });
        },
      },
    );
    assert.equal(result.ok, true);
  });

  it("falls slot 3 from-address back to RESEND_FROM_EMAIL", async () => {
    const quota = createMemoryEmailQuotaStore();
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "resend3" },
      {
        env: pooled,
        quota,
        fetchImpl: async (_url, init) => {
          const headers = new Headers(init?.headers);
          assert.equal(headers.get("authorization"), "Bearer re_slot_3");
          const payload = JSON.parse(String(init?.body)) as { from: string; reply_to?: string };
          assert.equal(payload.from, "MoneyFund <moneyfund@mail.beigefield.com>");
          assert.equal(payload.reply_to, "moneyfund@beigefield.com");
          return jsonResponse({ id: "resend3-msg-1" });
        },
      },
    );
    assert.equal(result.ok, true);
  });

  it("caps each Resend slot at 99/day and never sends a 100th on that slot", async () => {
    const quota = createMemoryEmailQuotaStore();
    const day = "2026-12-21";
    await quota.exhaust("resend2", day, EMAIL_SAFE_CAP.resend2);
    let sends = 0;
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "resend2" },
      {
        env: pooled,
        quota,
        now: new Date("2026-12-21T12:00:00Z"),
        fetchImpl: async () => {
          sends += 1;
          return jsonResponse({ id: "should-not-send" });
        },
      },
    );
    assert.equal(result.ok, false);
    assert.equal(sends, 0);
    const snapshot = await quota.snapshot(day);
    assert.equal(snapshot.resend2, 99);
  });

  it("fills resend to 99/day then spills to resend2 through resend8", async () => {
    const quota = createMemoryEmailQuotaStore();
    const day = "2026-12-21";
    const keys: string[] = [];
    const envOnlyResend = {
      RESEND_API_KEY: pooled.RESEND_API_KEY,
      RESEND_FROM_EMAIL: pooled.RESEND_FROM_EMAIL,
      RESEND_API_KEY_2: pooled.RESEND_API_KEY_2,
      RESEND_FROM_EMAIL_2: pooled.RESEND_FROM_EMAIL_2,
      RESEND_API_KEY_3: pooled.RESEND_API_KEY_3,
      RESEND_API_KEY_4: pooled.RESEND_API_KEY_4,
      RESEND_API_KEY_5: pooled.RESEND_API_KEY_5,
      RESEND_FROM_EMAIL_5: pooled.RESEND_FROM_EMAIL_5,
      RESEND_API_KEY_6: pooled.RESEND_API_KEY_6,
      RESEND_API_KEY_7: pooled.RESEND_API_KEY_7,
      RESEND_API_KEY_8: pooled.RESEND_API_KEY_8,
      RESEND_FROM_EMAIL_8: pooled.RESEND_FROM_EMAIL_8,
      EMAIL_FROM_ADDRESS: pooled.EMAIL_FROM_ADDRESS,
      EMAIL_FROM_NAME: pooled.EMAIL_FROM_NAME,
    };

    async function sendOnce() {
      return sendEmail(
        { to: "ada@example.com", subject: "Hello", text: "Hi", provider: "auto" },
        {
          env: envOnlyResend,
          quota,
          now: new Date("2026-12-21T12:00:00Z"),
          fetchImpl: async (_url, init) => {
            const headers = new Headers(init?.headers);
            keys.push(headers.get("authorization") ?? "");
            return jsonResponse({ id: `msg-${keys.length}` });
          },
        },
      );
    }

    for (let i = 0; i < 99; i += 1) {
      const result = await sendOnce();
      assert.equal(result.ok, true);
      if (!result.ok) return;
      assert.equal(result.results[0]?.provider, "resend");
    }
    const afterFirst = await quota.snapshot(day);
    assert.equal(afterFirst.resend, 99);
    assert.equal(afterFirst.resend2, 0);

    const spill = await sendOnce();
    assert.equal(spill.ok, true);
    if (!spill.ok) return;
    assert.equal(spill.results[0]?.provider, "resend2");
    assert.equal(keys[99], "Bearer re_slot_2");

    await quota.exhaust("resend2", day, EMAIL_SAFE_CAP.resend2);
    await quota.exhaust("resend3", day, EMAIL_SAFE_CAP.resend3);
    await quota.exhaust("resend4", day, EMAIL_SAFE_CAP.resend4);
    await quota.exhaust("resend5", day, EMAIL_SAFE_CAP.resend5);
    await quota.exhaust("resend6", day, EMAIL_SAFE_CAP.resend6);
    await quota.exhaust("resend7", day, EMAIL_SAFE_CAP.resend7);
    const last = await sendOnce();
    assert.equal(last.ok, true);
    if (!last.ok) return;
    assert.equal(last.results[0]?.provider, "resend8");

    await quota.exhaust("resend8", day, EMAIL_SAFE_CAP.resend8);
    const capped = await sendOnce();
    assert.equal(capped.ok, false);
    const snapshot = await quota.snapshot(day);
    assert.equal(snapshot.resend, 99);
    assert.equal(snapshot.resend2, 99);
    assert.equal(snapshot.resend3, 99);
    assert.equal(snapshot.resend4, 99);
    assert.equal(snapshot.resend5, 99);
    assert.equal(snapshot.resend6, 99);
    assert.equal(snapshot.resend7, 99);
    assert.equal(snapshot.resend8, 99);
  });
});

describe("email auth", () => {
  it("allows requests when EMAIL_API_SECRET is unset", () => {
    const request = new Request("https://www.beigefield.com/api/email/send", { method: "POST" });
    assert.equal(authorizeEmailRequest(request, env), true);
  });

  it("requires a bearer token or x-api-key when the secret is set", () => {
    const locked = { ...env, EMAIL_API_SECRET: "desk-secret" };
    const bare = new Request("https://www.beigefield.com/api/email/send", { method: "POST" });
    assert.equal(authorizeEmailRequest(bare, locked), false);

    const bearer = new Request("https://www.beigefield.com/api/email/send", {
      method: "POST",
      headers: { authorization: "Bearer desk-secret" },
    });
    assert.equal(authorizeEmailRequest(bearer, locked), true);

    const apiKey = new Request("https://www.beigefield.com/api/email/send", {
      method: "POST",
      headers: { "x-api-key": "desk-secret" },
    });
    assert.equal(authorizeEmailRequest(apiKey, locked), true);

    const sameOrigin = new Request("https://www.beigefield.com/api/email/send", {
      method: "POST",
      headers: { origin: "https://www.beigefield.com" },
    });
    assert.equal(authorizeEmailRequest(sameOrigin, locked), true);
  });
});

describe("email desk UI", () => {
  it("shows recipients, send, remaining badge, and a read-only hardcoded preview", () => {
    const desk = readFileSync(new URL("../components/email/email-desk.tsx", import.meta.url), "utf8");
    const page = readFileSync(new URL("../app/email/page.tsx", import.meta.url), "utf8");
    assert.match(desk, /EMAIL_HARDCODED_SUBJECT/);
    assert.match(desk, /EMAIL_HARDCODED_BODY/);
    assert.match(desk, /left today/);
    assert.match(desk, /Send \$\{BURST_SIZE\}/);
    assert.match(desk, /name="to"/);
    assert.match(desk, /Drop a spreadsheet here/);
    assert.match(desk, /Send log/);
    assert.match(desk, /\/api\/email\/logs/);
    assert.equal(desk.includes('name="body"'), false);
    assert.equal(desk.includes("Write the message"), false);
    assert.equal(desk.includes('name="subject"'), false);
    assert.match(page, /paste the addresses and send/);
  });
});

describe("email routes", () => {
  it("status never includes configured secret values", async () => {
    const previous = {
      BREVO_API_KEY: process.env.BREVO_API_KEY,
      MAILJET_SECRET_KEY: process.env.MAILJET_SECRET_KEY,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      MAILTRAP_API_TOKEN: process.env.MAILTRAP_API_TOKEN,
      MAILGUN_API_KEY: process.env.MAILGUN_API_KEY,
      MAILEROO_API_KEY: process.env.MAILEROO_API_KEY,
      ELASTIC_EMAIL_API_KEY: process.env.ELASTIC_EMAIL_API_KEY,
      EMAIL_API_SECRET: process.env.EMAIL_API_SECRET,
    };
    process.env.BREVO_API_KEY = "brevo-live-secret";
    process.env.MAILJET_SECRET_KEY = "mailjet-live-secret";
    process.env.RESEND_API_KEY = "re_live_secret";
    process.env.MAILTRAP_API_TOKEN = "mailtrap-live-secret";
    process.env.MAILGUN_API_KEY = "mailgun-live-secret";
    process.env.MAILEROO_API_KEY = "maileroo-live-secret";
    process.env.ELASTIC_EMAIL_API_KEY = "elastic-live-secret";
    process.env.EMAIL_API_SECRET = "route-secret";
    try {
      const response = await getEmailStatus();
      const payload = (await response.json()) as {
        brevo: boolean;
        resend: boolean;
        mailtrap: boolean;
        elasticemail: boolean;
        authRequired: boolean;
      };
      const blob = JSON.stringify(payload);
      assert.equal(payload.brevo, true);
      assert.equal(payload.resend, true);
      assert.equal(payload.mailtrap, true);
      assert.equal(payload.elasticemail, true);
      assert.equal(payload.authRequired, true);
      assert.equal(blob.includes("brevo-live-secret"), false);
      assert.equal(blob.includes("mailjet-live-secret"), false);
      assert.equal(blob.includes("re_live_secret"), false);
      assert.equal(blob.includes("mailtrap-live-secret"), false);
      assert.equal(blob.includes("mailgun-live-secret"), false);
      assert.equal(blob.includes("maileroo-live-secret"), false);
      assert.equal(blob.includes("elastic-live-secret"), false);
      assert.equal(blob.includes("route-secret"), false);
    } finally {
      restoreEnv("BREVO_API_KEY", previous.BREVO_API_KEY);
      restoreEnv("MAILJET_SECRET_KEY", previous.MAILJET_SECRET_KEY);
      restoreEnv("RESEND_API_KEY", previous.RESEND_API_KEY);
      restoreEnv("MAILTRAP_API_TOKEN", previous.MAILTRAP_API_TOKEN);
      restoreEnv("MAILGUN_API_KEY", previous.MAILGUN_API_KEY);
      restoreEnv("MAILEROO_API_KEY", previous.MAILEROO_API_KEY);
      restoreEnv("ELASTIC_EMAIL_API_KEY", previous.ELASTIC_EMAIL_API_KEY);
      restoreEnv("EMAIL_API_SECRET", previous.EMAIL_API_SECRET);
    }
  });

  it("rejects a script send without the secret when one is set", async () => {
    const previous = process.env.EMAIL_API_SECRET;
    process.env.EMAIL_API_SECRET = "route-secret";
    try {
      const response = await postEmailSend(
        new Request("https://www.beigefield.com/api/email/send", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ to: "ada@example.com", subject: "Hello", text: "Hi" }),
        }),
      );
      assert.equal(response.status, 401);
    } finally {
      restoreEnv("EMAIL_API_SECRET", previous);
    }
  });
});

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
