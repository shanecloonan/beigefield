import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sendEmailBurst } from "./email-burst";
import {
  EMAIL_BURST_SIZE,
  createMemoryEmailRecipientStore,
} from "./email-recipients";
import { createMemoryEmailQuotaStore } from "./email-quota";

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

describe("email recipient store", () => {
  it("inserts new addresses and leaves existing send counts unchanged", async () => {
    const store = createMemoryEmailRecipientStore([
      { email: "ada@example.com", sendCount: 3, lastSentAt: "2026-12-20T00:00:00.000Z" },
    ]);
    const saved = await store.upsert(["ada@example.com", "alan@example.com", "ada@example.com"]);
    assert.equal(saved.parsed, 2);
    assert.equal(saved.added, 1);
    assert.equal(saved.alreadyExisting, 1);
    assert.equal(saved.total, 2);
    const claimed = await store.claimBurst(2);
    assert.equal(claimed.length, 2);
    const ada = claimed.find((row) => row.email === "ada@example.com");
    assert.ok(ada);
    await store.releaseClaim("ada@example.com");
    await store.releaseClaim("alan@example.com");
    const again = await store.upsert(["ada@example.com"]);
    assert.equal(again.alreadyExisting, 1);
    assert.equal(again.added, 0);
    const stats = await store.stats();
    assert.equal(stats.minSendCount, 0);
    assert.equal(stats.sentInCurrentRound, 1);
  });

  it("claims lowest send_count first and refuses a burst under 40", async () => {
    const store = createMemoryEmailRecipientStore(
      addresses(EMAIL_BURST_SIZE).map((email, index) => ({
        email,
        sendCount: index < 5 ? 1 : 0,
        lastSentAt: index < 5 ? "2026-12-20T00:00:00.000Z" : null,
      })),
    );
    const tooSmall = createMemoryEmailRecipientStore(addresses(12).map((email) => ({ email })));
    assert.deepEqual(await tooSmall.claimBurst(), []);

    const claimed = await store.claimBurst();
    assert.equal(claimed.length, EMAIL_BURST_SIZE);
    assert.deepEqual(
      claimed.slice(0, 5).map((row) => row.email),
      addresses(EMAIL_BURST_SIZE).slice(5, 10),
    );
  });
});

describe("email burst", () => {
  it("refuses to send when fewer than 40 recipients are stored", async () => {
    const store = createMemoryEmailRecipientStore(addresses(12).map((email) => ({ email })));
    const result = await sendEmailBurst(
      { text: "Hello", provider: "brevo" },
      {
        env,
        recipients: store,
        quota: createMemoryEmailQuotaStore(),
        fetchImpl: async () => {
          throw new Error("should not send");
        },
      },
    );
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /exactly 40/);
    assert.match(result.error, /12 recipients/);
  });

  it("sends exactly 40 unique recipients and increments only successful sends", async () => {
    const store = createMemoryEmailRecipientStore(addresses(45).map((email) => ({ email })));
    const seen: string[] = [];
    const result = await sendEmailBurst(
      { subject: "Hello", text: "Hi", provider: "brevo" },
      {
        env,
        recipients: store,
        quota: createMemoryEmailQuotaStore(),
        now: new Date("2026-12-21T12:00:00Z"),
        fetchImpl: async (_url, init) => {
          const payload = JSON.parse(String(init?.body)) as { to: Array<{ email: string }> };
          const to = payload.to[0]?.email ?? "";
          seen.push(to);
          if (to === "user1@example.com") {
            return jsonResponse({ message: "rejected" }, 400);
          }
          return jsonResponse({ messageId: `<${to}>` }, 201);
        },
      },
    );
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(seen.length, EMAIL_BURST_SIZE);
    assert.equal(new Set(seen).size, EMAIL_BURST_SIZE);
    assert.equal(result.sent, 39);
    assert.equal(result.failed, 1);
    const stats = await store.stats();
    assert.equal(stats.total, 45);
    assert.equal(stats.minSendCount, 0);
    assert.equal(stats.sentInCurrentRound, 39);

    const second = await store.claimBurst();
    assert.equal(second[0]?.email, "user1@example.com");
    assert.equal(second.some((row) => row.email === "user41@example.com"), true);
  });
});
