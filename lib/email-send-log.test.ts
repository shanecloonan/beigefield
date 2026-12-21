import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { GET as getEmailLogs } from "../app/api/email/logs/route";
import { POST as postEmailSend } from "../app/api/email/send/route";
import { sendEmailBurst } from "./email-burst";
import { sendEmail } from "./email";
import { EMAIL_HARDCODED_BODY, EMAIL_HARDCODED_SUBJECT } from "./email-copy";
import { createMemoryEmailQuotaStore } from "./email-quota";
import {
  EMAIL_BURST_SIZE,
  createMemoryEmailRecipientStore,
} from "./email-recipients";
import {
  createMemoryEmailSendLogStore,
  parseEmailSendLogQuery,
  recordEmailSendLogs,
  setEmailSendLogStoreForTests,
} from "./email-send-log";

const env = {
  BREVO_API_KEY: "brevo-test-key",
  BREVO_FROM_EMAIL: "brevo@example.com",
  EMAIL_FROM_ADDRESS: "desk@example.com",
  EMAIL_FROM_NAME: "Beigefield Desk",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function addresses(count: number, prefix = "user"): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}${index + 1}@example.com`);
}

describe("email send log query", () => {
  it("parses filters, dates, and pagination", () => {
    const query = parseEmailSendLogQuery(
      new URLSearchParams({
        email: "Ada@Example.com",
        q: "underclass",
        status: "failed",
        mode: "burst",
        from: "2026-12-20",
        to: "2026-12-21",
        page: "2",
        pageSize: "10",
      }),
    );
    assert.equal(query.email, "ada@example.com");
    assert.equal(query.query, "underclass");
    assert.equal(query.status, "failed");
    assert.equal(query.mode, "burst");
    assert.equal(query.delivery, "all");
    assert.equal(query.from, "2026-12-20T00:00:00.000Z");
    assert.equal(query.to, "2026-12-21T23:59:59.999Z");
    assert.equal(query.page, 2);
    assert.equal(query.pageSize, 10);
  });
});

describe("email send log store", () => {
  it("filters by recipient substring, content, status, mode, and date", async () => {
    const store = createMemoryEmailSendLogStore([
      {
        recipientEmail: "Ada@Example.com",
        subject: "Urgent Alert",
        body: "My name is Shane, founder of MoneyFund.",
        mode: "single",
        status: "sent",
        resendId: "re_ada",
        sentAt: "2026-12-20T15:00:00.000Z",
      },
      {
        recipientEmail: "alan@example.com",
        subject: "Urgent Alert",
        body: "Visit MoneyFund .com to secure generational wealth for your bloodline today.",
        mode: "burst",
        status: "failed",
        errorMessage: "rejected",
        sentAt: "2026-12-21T09:00:00.000Z",
      },
      {
        recipientEmail: "grace@example.com",
        subject: "Hello",
        body: "Custom note",
        mode: "single",
        status: "sent",
        sentAt: "2026-12-19T09:00:00.000Z",
      },
    ]);

    const byEmail = await store.search(parseEmailSendLogQuery({ email: "ADA@" }));
    assert.equal(byEmail.total, 1);
    assert.equal(byEmail.rows[0]?.recipientEmail, "ada@example.com");
    assert.equal(byEmail.rows[0]?.resendId, "re_ada");

    const byContent = await store.search(parseEmailSendLogQuery({ q: "generational wealth" }));
    assert.equal(byContent.total, 1);
    assert.equal(byContent.rows[0]?.recipientEmail, "alan@example.com");

    const failedBurst = await store.search(parseEmailSendLogQuery({ status: "failed", mode: "burst" }));
    assert.equal(failedBurst.total, 1);
    assert.equal(failedBurst.rows[0]?.errorMessage, "rejected");

    const dated = await store.search(parseEmailSendLogQuery({ from: "2026-12-20", to: "2026-12-20" }));
    assert.equal(dated.total, 1);
    assert.equal(dated.rows[0]?.recipientEmail, "ada@example.com");
  });

  it("paginates newest sends first", async () => {
    const store = createMemoryEmailSendLogStore(
      Array.from({ length: 5 }, (_, index) => ({
        recipientEmail: `user${index + 1}@example.com`,
        subject: "Urgent Alert",
        body: "Body",
        mode: "single" as const,
        status: "sent" as const,
        sentAt: `2026-12-2${index}T12:00:00.000Z`,
      })),
    );
    const page1 = await store.search(parseEmailSendLogQuery({ page: "1", pageSize: "2" }));
    assert.equal(page1.total, 5);
    assert.equal(page1.pageCount, 3);
    assert.deepEqual(
      page1.rows.map((row) => row.recipientEmail),
      ["user5@example.com", "user4@example.com"],
    );
    const page3 = await store.search(parseEmailSendLogQuery({ page: "3", pageSize: "2" }));
    assert.equal(page3.rows.length, 1);
    assert.equal(page3.rows[0]?.recipientEmail, "user1@example.com");
  });

  it("swallows insert failures so callers can keep sending", async () => {
    await recordEmailSendLogs(
      [
        {
          recipientEmail: "ada@example.com",
          subject: "Urgent Alert",
          body: "Body",
          mode: "single",
          status: "sent",
        },
      ],
      {
        async insert() {
          throw new Error("disk full");
        },
        async search() {
          return {
            rows: [],
            total: 0,
            page: 1,
            pageSize: 20,
            pageCount: 1,
            summary: {
              total: 0,
              sent: 0,
              failed: 0,
              delivered: 0,
              bounced: 0,
              complained: 0,
              delivery_delayed: 0,
              opened: 0,
              clicked: 0,
              pending: 0,
            },
          };
        },
        async upsertDelivery() {
          return 0;
        },
      },
    );
  });
});

describe("email send logging", () => {
  it("records a successful single send with the exact body and message id", async () => {
    const logs = createMemoryEmailSendLogStore();
    const result = await sendEmail(
      { to: "Ada@example.com", provider: "brevo" },
      {
        env,
        quota: createMemoryEmailQuotaStore(),
        sendLogs: logs,
        now: new Date("2026-12-21T16:00:00.000Z"),
        fetchImpl: async () => jsonResponse({ messageId: "re_single_1" }, 201),
      },
    );
    assert.equal(result.ok, true);
    const page = await logs.search(parseEmailSendLogQuery({ email: "ada@example.com" }));
    assert.equal(page.total, 1);
    assert.equal(page.rows[0]?.recipientEmail, "ada@example.com");
    assert.equal(page.rows[0]?.subject, EMAIL_HARDCODED_SUBJECT);
    assert.equal(page.rows[0]?.body, EMAIL_HARDCODED_BODY);
    assert.equal(page.rows[0]?.mode, "single");
    assert.equal(page.rows[0]?.status, "sent");
    assert.equal(page.rows[0]?.resendId, "re_single_1");
    assert.equal(page.rows[0]?.sentAt, "2026-12-21T16:00:00.000Z");
  });

  it("records a failed single send without dropping the error", async () => {
    const logs = createMemoryEmailSendLogStore();
    const result = await sendEmail(
      { to: "ada@example.com", text: "Hi", provider: "brevo" },
      {
        env,
        quota: createMemoryEmailQuotaStore(),
        sendLogs: logs,
        fetchImpl: async () => jsonResponse({ message: "rejected" }, 400),
      },
    );
    assert.equal(result.ok, false);
    const page = await logs.search(parseEmailSendLogQuery({ status: "failed" }));
    assert.equal(page.total, 1);
    assert.equal(page.rows[0]?.status, "failed");
    assert.equal(page.rows[0]?.body, "Hi");
    assert.match(page.rows[0]?.errorMessage ?? "", /rejected/);
  });

  it("still returns send results when log recording throws", async () => {
    const result = await sendEmail(
      { to: "ada@example.com", text: "Hi", provider: "brevo" },
      {
        env,
        quota: createMemoryEmailQuotaStore(),
        sendLogs: {
          async insert() {
            throw new Error("log unavailable");
          },
          async search() {
            return {
              rows: [],
              total: 0,
              page: 1,
              pageSize: 20,
              pageCount: 1,
              summary: {
                total: 0,
                sent: 0,
                failed: 0,
                delivered: 0,
                bounced: 0,
                complained: 0,
                delivery_delayed: 0,
                opened: 0,
                clicked: 0,
                pending: 0,
              },
            };
          },
          async upsertDelivery() {
            return 0;
          },
        },
        fetchImpl: async () => jsonResponse({ messageId: "ok" }, 201),
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.sent, 1);
  });

  it("records burst sends as burst and still updates recipient counts if logging fails", async () => {
    const recipients = createMemoryEmailRecipientStore(addresses(EMAIL_BURST_SIZE).map((email) => ({ email })));
    const result = await sendEmailBurst(
      { subject: "Hello", text: "Hi", provider: "brevo" },
      {
        env,
        recipients,
        quota: createMemoryEmailQuotaStore(),
        sendLogs: {
          async insert() {
            throw new Error("log unavailable");
          },
          async search() {
            return {
              rows: [],
              total: 0,
              page: 1,
              pageSize: 20,
              pageCount: 1,
              summary: {
                total: 0,
                sent: 0,
                failed: 0,
                delivered: 0,
                bounced: 0,
                complained: 0,
                delivery_delayed: 0,
                opened: 0,
                clicked: 0,
                pending: 0,
              },
            };
          },
          async upsertDelivery() {
            return 0;
          },
        },
        fetchImpl: async (_url, init) => {
          const payload = JSON.parse(String(init?.body)) as { to: Array<{ email: string }> };
          return jsonResponse({ messageId: `<${payload.to[0]?.email}>` }, 201);
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.sent, EMAIL_BURST_SIZE);
    const stats = await recipients.stats();
    assert.equal(stats.minSendCount, 1);
    assert.equal(stats.sentInCurrentRound, 0);
  });

  it("records each burst recipient with mode burst", async () => {
    const logs = createMemoryEmailSendLogStore();
    const recipients = createMemoryEmailRecipientStore(addresses(EMAIL_BURST_SIZE).map((email) => ({ email })));
    const result = await sendEmailBurst(
      { subject: "Hello", text: "Burst body", provider: "brevo" },
      {
        env,
        recipients,
        quota: createMemoryEmailQuotaStore(),
        sendLogs: logs,
        now: new Date("2026-12-21T18:00:00.000Z"),
        fetchImpl: async (_url, init) => {
          const payload = JSON.parse(String(init?.body)) as { to: Array<{ email: string }> };
          const to = payload.to[0]?.email ?? "";
          if (to === "user1@example.com") return jsonResponse({ message: "rejected" }, 400);
          return jsonResponse({ messageId: `<${to}>` }, 201);
        },
      },
    );
    assert.equal(result.ok, true);
    const page = await logs.search(parseEmailSendLogQuery({ mode: "burst", pageSize: "50" }));
    assert.equal(page.total, EMAIL_BURST_SIZE);
    assert.equal(page.rows.every((row) => row.mode === "burst"), true);
    assert.equal(page.rows.every((row) => row.body === "Burst body"), true);
    const failed = page.rows.find((row) => row.recipientEmail === "user1@example.com");
    assert.equal(failed?.status, "failed");
    const sent = page.rows.find((row) => row.recipientEmail === "user2@example.com");
    assert.equal(sent?.status, "sent");
    assert.equal(sent?.resendId, "<user2@example.com>");
  });
});

describe("email logs route", () => {
  it("returns filtered send history", async () => {
    const logs = createMemoryEmailSendLogStore([
      {
        recipientEmail: "ada@example.com",
        subject: "Urgent Alert",
        body: EMAIL_HARDCODED_BODY,
        mode: "single",
        status: "sent",
        resendId: "re_route",
        sentAt: "2026-12-21T12:00:00.000Z",
      },
      {
        recipientEmail: "alan@example.com",
        subject: "Urgent Alert",
        body: EMAIL_HARDCODED_BODY,
        mode: "burst",
        status: "failed",
        errorMessage: "rejected",
        sentAt: "2026-12-21T13:00:00.000Z",
      },
    ]);
    setEmailSendLogStoreForTests(logs);
    try {
      const response = await getEmailLogs(
        new Request("https://www.beigefield.com/api/email/logs?email=ada&status=sent"),
      );
      assert.equal(response.status, 200);
      const payload = (await response.json()) as {
        ok: boolean;
        total: number;
        rows: Array<{ recipientEmail: string; resendId: string | null }>;
      };
      assert.equal(payload.ok, true);
      assert.equal(payload.total, 1);
      assert.equal(payload.rows[0]?.recipientEmail, "ada@example.com");
      assert.equal(payload.rows[0]?.resendId, "re_route");
    } finally {
      setEmailSendLogStoreForTests(null);
    }
  });

  it("rejects a script lookup without the secret when one is set", async () => {
    const previous = process.env.EMAIL_API_SECRET;
    process.env.EMAIL_API_SECRET = "route-secret";
    try {
      const response = await getEmailLogs(new Request("https://www.beigefield.com/api/email/logs"));
      assert.equal(response.status, 401);
    } finally {
      if (previous === undefined) delete process.env.EMAIL_API_SECRET;
      else process.env.EMAIL_API_SECRET = previous;
    }
  });
});

describe("email send route logging", () => {
  it("logs a desk send through POST /api/email/send", async () => {
    const logs = createMemoryEmailSendLogStore();
    setEmailSendLogStoreForTests(logs);
    const previous = {
      BREVO_API_KEY: process.env.BREVO_API_KEY,
      MAILJET_API_KEY: process.env.MAILJET_API_KEY,
      MAILJET_SECRET_KEY: process.env.MAILJET_SECRET_KEY,
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EMAIL_FROM_ADDRESS: process.env.EMAIL_FROM_ADDRESS,
      EMAIL_API_SECRET: process.env.EMAIL_API_SECRET,
    };
    process.env.BREVO_API_KEY = "brevo-live-secret";
    delete process.env.MAILJET_API_KEY;
    delete process.env.MAILJET_SECRET_KEY;
    delete process.env.RESEND_API_KEY;
    process.env.EMAIL_FROM_ADDRESS = "desk@example.com";
    delete process.env.EMAIL_API_SECRET;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => jsonResponse({ messageId: "route-send-1" }, 201)) as typeof fetch;
    try {
      const response = await postEmailSend(
        new Request("https://www.beigefield.com/api/email/send", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://www.beigefield.com",
          },
          body: JSON.stringify({ to: "ada@example.com" }),
        }),
      );
      assert.equal(response.status, 200);
      const page = await logs.search(parseEmailSendLogQuery({ email: "ada@example.com" }));
      assert.equal(page.total, 1);
      assert.equal(page.rows[0]?.mode, "single");
      assert.equal(page.rows[0]?.status, "sent");
      assert.equal(page.rows[0]?.resendId, "route-send-1");
    } finally {
      globalThis.fetch = originalFetch;
      setEmailSendLogStoreForTests(null);
      restoreEnv("BREVO_API_KEY", previous.BREVO_API_KEY);
      restoreEnv("MAILJET_API_KEY", previous.MAILJET_API_KEY);
      restoreEnv("MAILJET_SECRET_KEY", previous.MAILJET_SECRET_KEY);
      restoreEnv("RESEND_API_KEY", previous.RESEND_API_KEY);
      restoreEnv("EMAIL_FROM_ADDRESS", previous.EMAIL_FROM_ADDRESS);
      restoreEnv("EMAIL_API_SECRET", previous.EMAIL_API_SECRET);
    }
  });
});

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

describe("email send log migration", () => {
  it("creates a service-role send log with RLS and lookup indexes", () => {
    const sql = readFileSync(
      new URL("../supabase/migrations/20261221053000_email_send_logs.sql", import.meta.url),
      "utf8",
    );
    assert.match(sql, /create table if not exists public\.email_send_logs/);
    assert.match(sql, /enable row level security/);
    assert.match(sql, /grant select, insert on public\.email_send_logs to service_role/);
    assert.match(sql, /email_send_logs_recipient_trgm_idx/);
    assert.match(sql, /email_search_send_logs/);
    assert.match(sql, /recipient_email/);
    assert.match(sql, /resend_id/);
  });
});

describe("email delivery tracking migration", () => {
  it("adds delivery columns, unique resend_id, search summary, and upsert", () => {
    const sql = readFileSync(
      new URL("../supabase/migrations/20261221060000_email_delivery_tracking.sql", import.meta.url),
      "utf8",
    );
    assert.match(sql, /delivery_status text/);
    assert.match(sql, /delivery_updated_at timestamptz/);
    assert.match(sql, /delivery_metadata jsonb/);
    assert.match(sql, /email_send_logs_delivery_status_idx/);
    assert.match(sql, /email_send_logs_resend_id_uidx/);
    assert.match(sql, /p_delivery_status text default null/);
    assert.match(sql, /email_upsert_delivery_events/);
    assert.match(sql, /grant execute on function public\.email_upsert_delivery_events\(jsonb\) to service_role/);
    assert.match(sql, /grant select, insert, update on public\.email_send_logs to service_role/);
  });
});
