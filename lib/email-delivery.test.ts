import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { describe, it } from "node:test";
import { POST as postSyncDelivery } from "../app/api/email/sync-delivery/route";
import { POST as postWebhook } from "../app/api/email/webhook/route";
import {
  applyResendWebhookEvent,
  configuredResendSlots,
  eventFromResendListItem,
  eventFromResendWebhook,
  firstEmailAddress,
  syncResendDelivery,
  verifyResendWebhookSignature,
} from "./email-delivery";
import {
  createMemoryEmailSendLogStore,
  parseEmailSendLogQuery,
  setEmailSendLogStoreForTests,
} from "./email-send-log";

function jsonResponse(body: unknown, status = 200, headers?: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function signPayload(secret: string, payload: string, id: string, timestamp: string): string {
  const raw = secret.startsWith("whsec_") ? secret.slice("whsec_".length) : secret;
  const digest = createHmac("sha256", Buffer.from(raw, "base64"))
    .update(`${id}.${timestamp}.${payload}`)
    .digest("base64");
  return `v1,${digest}`;
}

describe("resend delivery helpers", () => {
  it("reads the first recipient from a string or array", () => {
    assert.equal(firstEmailAddress("Ada <ada@example.com>"), "ada@example.com");
    assert.equal(firstEmailAddress(["Alan <alan@example.com>", "grace@example.com"]), "alan@example.com");
  });

  it("maps list items and webhook payloads into delivery events", () => {
    const listed = eventFromResendListItem(
      {
        id: "re_list_1",
        to: ["ada@example.com"],
        from: "MoneyFund <desk@example.com>",
        subject: "Urgent Alert",
        created_at: "2026-12-21 12:00:00.000000+00",
        last_event: "delivered",
      },
      "resend",
      "2026-12-21T13:00:00.000Z",
    );
    assert.equal(listed?.resendId, "re_list_1");
    assert.equal(listed?.toEmail, "ada@example.com");
    assert.equal(listed?.deliveryStatus, "delivered");
    assert.equal(listed?.slotKey, "resend");

    const webhook = eventFromResendWebhook(
      {
        type: "email.bounced",
        created_at: "2026-12-21T13:05:00.000Z",
        data: {
          email_id: "re_hook_1",
          to: ["alan@example.com"],
          from: "desk@example.com",
          subject: "Urgent Alert",
        },
      },
      "2026-12-21T13:05:01.000Z",
    );
    assert.equal(webhook?.resendId, "re_hook_1");
    assert.equal(webhook?.deliveryStatus, "bounced");
    assert.equal(webhook?.toEmail, "alan@example.com");
  });

  it("lists only configured Resend slots", () => {
    const slots = configuredResendSlots({
      RESEND_API_KEY: "re_one",
      RESEND_API_KEY_3: "re_three",
      RESEND_API_KEY_8: "re_eight",
    });
    assert.deepEqual(
      slots.map((slot) => slot.slot),
      ["resend", "resend3", "resend8"],
    );
  });
});

describe("resend webhook signatures", () => {
  it("accepts a valid Svix signature and rejects a bad one", () => {
    const secret = "whsec_c2VjcmV0X3Rlc3Rfa2V5XzEyMzQ1Njc4";
    const payload = '{"type":"email.delivered"}';
    const id = "msg_test";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = signPayload(secret, payload, id, timestamp);
    assert.equal(
      verifyResendWebhookSignature({
        payload,
        secret,
        svixId: id,
        svixTimestamp: timestamp,
        svixSignature: signature,
      }),
      true,
    );
    assert.equal(
      verifyResendWebhookSignature({
        payload,
        secret,
        svixId: id,
        svixTimestamp: timestamp,
        svixSignature: "v1,not-a-real-signature",
      }),
      false,
    );
  });
});

describe("delivery sync and upsert", () => {
  it("updates an existing send and backfills a missing resend id", async () => {
    const store = createMemoryEmailSendLogStore([
      {
        recipientEmail: "ada@example.com",
        subject: "Urgent Alert",
        body: "Body",
        mode: "single",
        status: "sent",
        resendId: "re_existing",
        sentAt: "2026-12-21T12:00:00.000Z",
      },
    ]);

    const result = await syncResendDelivery({
      env: { RESEND_API_KEY: "re_test_key" },
      store,
      sleep: async () => undefined,
      now: new Date("2026-12-21T14:00:00.000Z"),
      fetchImpl: async (url) => {
        assert.match(String(url), /https:\/\/api\.resend\.com\/emails\?limit=100/);
        return jsonResponse({
          object: "list",
          has_more: false,
          data: [
            {
              id: "re_existing",
              to: ["ada@example.com"],
              from: "desk@example.com",
              subject: "Urgent Alert",
              created_at: "2026-12-21T12:00:00.000Z",
              last_event: "opened",
            },
            {
              id: "re_backfill",
              to: "grace@example.com",
              from: "desk@example.com",
              subject: "Urgent Alert",
              created_at: "2026-12-20T09:00:00.000Z",
              last_event: "bounced",
            },
          ],
        });
      },
    });

    assert.equal(result.ok, true);
    assert.equal(result.accountsChecked, 1);
    assert.equal(result.synced, 2);
    assert.equal(result.counts.opened, 1);
    assert.equal(result.counts.bounced, 1);

    const opened = await store.search(parseEmailSendLogQuery({ delivery: "opened" }));
    assert.equal(opened.total, 1);
    assert.equal(opened.rows[0]?.recipientEmail, "ada@example.com");
    assert.equal(opened.summary.opened, 1);
    assert.equal(opened.summary.bounced, 1);

    const bounced = await store.search(parseEmailSendLogQuery({ delivery: "bounced" }));
    assert.equal(bounced.rows[0]?.recipientEmail, "grace@example.com");
    assert.equal(bounced.rows[0]?.body, "(synced from Resend)");
  });

  it("paginates with after and stops at five pages", async () => {
    const store = createMemoryEmailSendLogStore();
    const seen: string[] = [];
    const result = await syncResendDelivery({
      env: { RESEND_API_KEY: "re_test_key" },
      store,
      sleep: async () => undefined,
      fetchImpl: async (url) => {
        const parsed = new URL(String(url));
        seen.push(parsed.searchParams.get("after") ?? "");
        const page = seen.length;
        return jsonResponse({
          object: "list",
          has_more: true,
          data: [
            {
              id: `re_page_${page}`,
              to: [`user${page}@example.com`],
              subject: "Urgent Alert",
              created_at: "2026-12-21T12:00:00.000Z",
              last_event: "delivered",
            },
          ],
        });
      },
    });
    assert.equal(result.synced, 5);
    assert.equal(seen.length, 5);
    assert.equal(seen[0], "");
    assert.equal(seen[1], "re_page_1");
  });

  it("does not downgrade a bounce to a later delivered event", async () => {
    const store = createMemoryEmailSendLogStore([
      {
        recipientEmail: "ada@example.com",
        subject: "Urgent Alert",
        body: "Body",
        mode: "single",
        status: "sent",
        resendId: "re_bounce",
      },
    ]);
    await store.upsertDelivery([
      {
        resendId: "re_bounce",
        toEmail: "ada@example.com",
        deliveryStatus: "bounced",
        deliveryUpdatedAt: "2026-12-21T12:00:00.000Z",
      },
    ]);
    await store.upsertDelivery([
      {
        resendId: "re_bounce",
        toEmail: "ada@example.com",
        deliveryStatus: "delivered",
        deliveryUpdatedAt: "2026-12-21T12:05:00.000Z",
      },
    ]);
    const page = await store.search(parseEmailSendLogQuery({ email: "ada@example.com" }));
    assert.equal(page.rows[0]?.deliveryStatus, "bounced");
  });
});

describe("email delivery routes", () => {
  it("syncs delivery for a same-origin desk request", async () => {
    const store = createMemoryEmailSendLogStore();
    setEmailSendLogStoreForTests(store);
    const previous = {
      RESEND_API_KEY: process.env.RESEND_API_KEY,
      EMAIL_API_SECRET: process.env.EMAIL_API_SECRET,
    };
    process.env.RESEND_API_KEY = "re_route_key";
    delete process.env.EMAIL_API_SECRET;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      jsonResponse({
        object: "list",
        has_more: false,
        data: [
          {
            id: "re_route_sync",
            to: ["ada@example.com"],
            subject: "Urgent Alert",
            created_at: "2026-12-21T12:00:00.000Z",
            last_event: "complained",
          },
        ],
      })) as typeof fetch;
    try {
      const response = await postSyncDelivery(
        new Request("https://www.beigefield.com/api/email/sync-delivery", {
          method: "POST",
          headers: { origin: "https://www.beigefield.com" },
        }),
      );
      assert.equal(response.status, 200);
      const payload = (await response.json()) as { ok: boolean; synced: number; counts: { complained: number } };
      assert.equal(payload.ok, true);
      assert.equal(payload.synced, 1);
      assert.equal(payload.counts.complained, 1);
    } finally {
      globalThis.fetch = originalFetch;
      setEmailSendLogStoreForTests(null);
      if (previous.RESEND_API_KEY === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = previous.RESEND_API_KEY;
      if (previous.EMAIL_API_SECRET === undefined) delete process.env.EMAIL_API_SECRET;
      else process.env.EMAIL_API_SECRET = previous.EMAIL_API_SECRET;
    }
  });

  it("rejects a script sync without the secret when one is set", async () => {
    const previous = process.env.EMAIL_API_SECRET;
    process.env.EMAIL_API_SECRET = "route-secret";
    try {
      const response = await postSyncDelivery(
        new Request("https://www.beigefield.com/api/email/sync-delivery", { method: "POST" }),
      );
      assert.equal(response.status, 401);
    } finally {
      if (previous === undefined) delete process.env.EMAIL_API_SECRET;
      else process.env.EMAIL_API_SECRET = previous;
    }
  });

  it("applies a webhook when no signing secret is set", async () => {
    const store = createMemoryEmailSendLogStore([
      {
        recipientEmail: "ada@example.com",
        subject: "Urgent Alert",
        body: "Body",
        mode: "single",
        status: "sent",
        resendId: "re_webhook",
      },
    ]);
    setEmailSendLogStoreForTests(store);
    const previous = process.env.RESEND_WEBHOOK_SECRET;
    delete process.env.RESEND_WEBHOOK_SECRET;
    try {
      const response = await postWebhook(
        new Request("https://www.beigefield.com/api/email/webhook", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            type: "email.delivered",
            created_at: "2026-12-21T15:00:00.000Z",
            data: { email_id: "re_webhook", to: ["ada@example.com"], subject: "Urgent Alert" },
          }),
        }),
      );
      assert.equal(response.status, 200);
      const page = await store.search(parseEmailSendLogQuery({ delivery: "delivered" }));
      assert.equal(page.total, 1);
      assert.equal(page.rows[0]?.deliveryStatus, "delivered");
    } finally {
      setEmailSendLogStoreForTests(null);
      if (previous === undefined) delete process.env.RESEND_WEBHOOK_SECRET;
      else process.env.RESEND_WEBHOOK_SECRET = previous;
    }
  });

  it("rejects a webhook with a bad signature when the secret is set", async () => {
    const previous = process.env.RESEND_WEBHOOK_SECRET;
    process.env.RESEND_WEBHOOK_SECRET = "whsec_c2VjcmV0X3Rlc3Rfa2V5XzEyMzQ1Njc4";
    try {
      const response = await postWebhook(
        new Request("https://www.beigefield.com/api/email/webhook", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "svix-id": "msg_bad",
            "svix-timestamp": String(Math.floor(Date.now() / 1000)),
            "svix-signature": "v1,aaaa",
          },
          body: JSON.stringify({ type: "email.delivered", data: { email_id: "re_x" } }),
        }),
      );
      assert.equal(response.status, 401);
    } finally {
      if (previous === undefined) delete process.env.RESEND_WEBHOOK_SECRET;
      else process.env.RESEND_WEBHOOK_SECRET = previous;
    }
  });

  it("ignores unrelated webhook event types", async () => {
    const store = createMemoryEmailSendLogStore();
    const result = await applyResendWebhookEvent({ type: "domain.created", data: {} }, store);
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.ignored, true);
  });
});
