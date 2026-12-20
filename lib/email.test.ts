import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET as getEmailStatus } from "../app/api/email/status/route";
import { POST as postEmailSend } from "../app/api/email/send/route";
import {
  authorizeEmailRequest,
  emailStatusContainsSecret,
  parseRecipientList,
  readEmailStatus,
  sendEmail,
} from "./email";
import { EMAIL_SAFE_CAP, createMemoryEmailQuotaStore, utcDay } from "./email-quota";

const env = {
  BREVO_API_KEY: "brevo-test-key",
  BREVO_FROM_EMAIL: "brevo@example.com",
  MAILJET_API_KEY: "mailjet-test-key",
  MAILJET_SECRET_KEY: "mailjet-test-secret",
  MAILJET_FROM_EMAIL: "mailjet@example.com",
  RESEND_API_KEY: "re_test_key",
  RESEND_FROM_EMAIL: "resend@example.com",
  EMAIL_FROM_ADDRESS: "desk@example.com",
  EMAIL_FROM_NAME: "Beigefield Desk",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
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
  });
});

describe("email status", () => {
  it("reports configuration, free tiers, and safe caps without secrets", async () => {
    const quota = createMemoryEmailQuotaStore();
    const status = await readEmailStatus({ env, quota, now: new Date("2026-12-20T15:00:00Z") });
    assert.equal(status.brevo, true);
    assert.equal(status.mailjet, true);
    assert.equal(status.resend, true);
    assert.equal(status.limits.brevo.freeDaily, 300);
    assert.equal(status.limits.mailjet.freeDaily, 200);
    assert.equal(status.limits.resend.freeDaily, 100);
    assert.equal(status.limits.brevo.safeCap, 299);
    assert.equal(status.limits.mailjet.safeCap, 199);
    assert.equal(status.limits.resend.safeCap, 99);
    assert.equal(status.limits.combined.safeCap, 597);
    assert.equal(status.limits.combined.freeDaily, 600);
    assert.equal(status.day, "2026-12-20");
    assert.equal(status.dayTimezone, "UTC");
    assert.equal(status.fromAddress, "desk@example.com");
    assert.equal(status.authRequired, false);
    assert.equal(emailStatusContainsSecret(status, env), false);
    const blob = JSON.stringify(status);
    assert.equal(blob.includes("brevo-test-key"), false);
    assert.equal(blob.includes("mailjet-test-secret"), false);
    assert.equal(blob.includes("re_test_key"), false);
  });
});

describe("email send", () => {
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
          const payload = JSON.parse(String(init?.body)) as { to: Array<{ email: string }> };
          assert.equal(payload.to.length, 1);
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
          assert.equal(payload.html, "<p>Hi</p>");
          return jsonResponse({ id: "resend-msg-1" });
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.results[0]?.provider, "resend");
    assert.equal(result.results[0]?.messageId, "resend-msg-1");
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
          assert.equal(payload.from, "Beigefield <onboarding@resend.dev>");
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

  it("returns a quota-cap message when both providers are at the safe cap", async () => {
    const quota = createMemoryEmailQuotaStore();
    const day = "2026-12-20";
    await quota.exhaust("brevo", day, EMAIL_SAFE_CAP.brevo);
    await quota.exhaust("mailjet", day, EMAIL_SAFE_CAP.mailjet);
    await quota.exhaust("resend", day, EMAIL_SAFE_CAP.resend);
    const result = await sendEmail(
      { to: "ada@example.com", subject: "Hello", text: "Hi" },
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
    assert.match(result.error, /99\/99/);
    assert.match(result.error, /597\/day/);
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

describe("email routes", () => {
  it("status never includes configured secret values", async () => {
    const previous = {
      BREVO_API_KEY: process.env.BREVO_API_KEY,
      MAILJET_SECRET_KEY: process.env.MAILJET_SECRET_KEY,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EMAIL_API_SECRET: process.env.EMAIL_API_SECRET,
    };
    process.env.BREVO_API_KEY = "brevo-live-secret";
    process.env.MAILJET_SECRET_KEY = "mailjet-live-secret";
    process.env.RESEND_API_KEY = "re_live_secret";
    process.env.EMAIL_API_SECRET = "route-secret";
    try {
      const response = await getEmailStatus();
      const payload = (await response.json()) as { brevo: boolean; resend: boolean; authRequired: boolean };
      const blob = JSON.stringify(payload);
      assert.equal(payload.brevo, true);
      assert.equal(payload.resend, true);
      assert.equal(payload.authRequired, true);
      assert.equal(blob.includes("brevo-live-secret"), false);
      assert.equal(blob.includes("mailjet-live-secret"), false);
      assert.equal(blob.includes("re_live_secret"), false);
      assert.equal(blob.includes("route-secret"), false);
    } finally {
      restoreEnv("BREVO_API_KEY", previous.BREVO_API_KEY);
      restoreEnv("MAILJET_SECRET_KEY", previous.MAILJET_SECRET_KEY);
      restoreEnv("RESEND_API_KEY", previous.RESEND_API_KEY);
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
