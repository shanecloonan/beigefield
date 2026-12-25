import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET as getRecipients, POST as postRecipients } from "../app/api/email/recipients/route";
import {
  EMAIL_RECIPIENT_JSON_MAX,
  EMAIL_RECIPIENT_UPLOAD_CHUNK,
  chunkEmails,
  formatRecipientUploadProgress,
  formatRecipientUploadTotals,
  normalizeRecipientEmails,
  recipientUploadErrorMessage,
  uploadRecipientEmailChunks,
} from "./email-recipient-upload";
import {
  createMemoryEmailRecipientStore,
  setEmailRecipientStoreForTests,
} from "./email-recipients";
import * as XLSX from "xlsx";

function addresses(count: number, prefix = "user"): string[] {
  return Array.from({ length: count }, (_, index) => `${prefix}${index + 1}@example.com`);
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("recipient email chunks", () => {
  it("splits a large list into 1,500-address requests", () => {
    const emails = addresses(3200);
    const chunks = chunkEmails(emails);
    assert.equal(EMAIL_RECIPIENT_UPLOAD_CHUNK, 1500);
    assert.equal(chunks.length, 3);
    assert.equal(chunks[0]?.length, 1500);
    assert.equal(chunks[1]?.length, 1500);
    assert.equal(chunks[2]?.length, 200);
    assert.deepEqual(chunks.flat(), emails);
  });

  it("normalizes, lowercases, and rejects oversized JSON batches", () => {
    const parsed = normalizeRecipientEmails([
      " Ada@Example.com ",
      "ada@example.com",
      "not-an-email",
      "alan@example.com",
    ]);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.deepEqual(parsed.emails, ["ada@example.com", "alan@example.com"]);
    assert.equal(parsed.skipped, 2);

    const tooMany = normalizeRecipientEmails(addresses(EMAIL_RECIPIENT_JSON_MAX + 1));
    assert.equal(tooMany.ok, false);
    if (tooMany.ok) return;
    assert.match(tooMany.error, /at most 2000/);
  });

  it("reads JSON errors and non-JSON 413 bodies", () => {
    assert.equal(
      recipientUploadErrorMessage(400, { error: "No valid email addresses were provided." }, ""),
      "No valid email addresses were provided.",
    );
    assert.match(recipientUploadErrorMessage(413, null, "Request Entity Too Large"), /413/);
    assert.match(
      recipientUploadErrorMessage(502, null, "<html>Bad gateway</html>"),
      /Bad gateway/,
    );
  });
});

describe("chunked recipient upload", () => {
  it("posts JSON chunks, reports progress, and combines totals", async () => {
    const emails = addresses(3200);
    const bodies: string[][] = [];
    const progress: string[] = [];
    let stored = 0;

    const result = await uploadRecipientEmailChunks(emails, {
      skipped: 4,
      onProgress: ({ saved, total }) => {
        progress.push(formatRecipientUploadProgress(saved, total));
      },
      fetchImpl: async (_url, init) => {
        const payload = JSON.parse(String(init?.body)) as { emails: string[] };
        bodies.push(payload.emails);
        stored += payload.emails.length;
        return jsonResponse({
          ok: true,
          parsed: payload.emails.length,
          added: payload.emails.length,
          alreadyExisting: 0,
          skipped: 0,
          total: stored,
          minSendCount: 0,
          currentRound: 1,
          sentInCurrentRound: 0,
        });
      },
    });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(bodies.length, 3);
    assert.equal(bodies[0]?.length, 1500);
    assert.equal(result.totals.parsed, 3200);
    assert.equal(result.totals.added, 3200);
    assert.equal(result.totals.alreadyExisting, 0);
    assert.equal(result.totals.skipped, 4);
    assert.equal(result.totals.total, 3200);
    assert.equal(result.totals.currentRound, 1);
    assert.match(progress[0] ?? "", /Saving 0 \/ 3,200 emails/);
    assert.match(progress.at(-1) ?? "", /Saving 3,200 \/ 3,200 emails/);
    assert.match(formatRecipientUploadTotals(result.totals), /Parsed 3200 from column B/);
  });

  it("surfaces a non-JSON 413 instead of hanging", async () => {
    const result = await uploadRecipientEmailChunks(addresses(10), {
      fetchImpl: async () =>
        new Response("Request Entity Too Large", {
          status: 413,
          headers: { "content-type": "text/plain" },
        }),
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.match(result.error, /413/);
    assert.equal(result.saved, 0);
  });

  it("keeps already saved counts when a later chunk fails", async () => {
    let calls = 0;
    const result = await uploadRecipientEmailChunks(addresses(1600), {
      fetchImpl: async (_url, init) => {
        calls += 1;
        const payload = JSON.parse(String(init?.body)) as { emails: string[] };
        if (calls === 1) {
          return jsonResponse({
            ok: true,
            parsed: payload.emails.length,
            added: payload.emails.length,
            alreadyExisting: 0,
            skipped: 0,
            total: payload.emails.length,
            minSendCount: 0,
            currentRound: 1,
            sentInCurrentRound: 0,
          });
        }
        throw new Error("Failed to fetch");
      },
    });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.saved, 1500);
    assert.equal(result.totals?.added, 1500);
    assert.match(result.error, /Failed to fetch/);
  });
});

describe("POST /api/email/recipients", () => {
  it("accepts JSON email chunks and leaves existing send counts unchanged", async () => {
    const store = createMemoryEmailRecipientStore([
      { email: "ada@example.com", sendCount: 3, lastSentAt: "2026-12-20T00:00:00.000Z" },
    ]);
    setEmailRecipientStoreForTests(store);
    try {
      const response = await postRecipients(
        new Request("https://www.beigefield.com/api/email/recipients", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://www.beigefield.com",
          },
          body: JSON.stringify({
            emails: ["Ada@Example.com", "alan@example.com", "ada@example.com"],
          }),
        }),
      );
      const payload = (await response.json()) as {
        ok: boolean;
        parsed: number;
        added: number;
        alreadyExisting: number;
        skipped: number;
        total: number;
        minSendCount: number;
      };
      assert.equal(response.status, 200);
      assert.equal(payload.ok, true);
      assert.equal(payload.parsed, 2);
      assert.equal(payload.added, 1);
      assert.equal(payload.alreadyExisting, 1);
      assert.equal(payload.skipped, 1);
      assert.equal(payload.total, 2);
      assert.equal(payload.minSendCount, 0);

      const again = await store.upsert(["ada@example.com"]);
      assert.equal(again.alreadyExisting, 1);
      const stats = await store.stats();
      assert.equal(stats.minSendCount, 0);
      assert.equal(stats.sentInCurrentRound, 1);
    } finally {
      setEmailRecipientStoreForTests(null);
    }
  });

  it("still accepts a multipart spreadsheet upload", async () => {
    const store = createMemoryEmailRecipientStore();
    setEmailRecipientStoreForTests(store);
    try {
      const sheet = XLSX.utils.aoa_to_sheet([
        ["Name", "Email"],
        ["Ada", "ADA@example.com"],
        ["Alan", "alan@example.com"],
      ]);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, "Sheet1");
      const bytes = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer;
      const form = new FormData();
      form.set("file", new File([Uint8Array.from(bytes)], "list.xlsx"));

      const response = await postRecipients(
        new Request("https://www.beigefield.com/api/email/recipients", {
          method: "POST",
          headers: { origin: "https://www.beigefield.com" },
          body: form,
        }),
      );
      const payload = (await response.json()) as { ok: boolean; added: number; parsed: number };
      assert.equal(response.status, 200);
      assert.equal(payload.ok, true);
      assert.equal(payload.parsed, 2);
      assert.equal(payload.added, 2);
    } finally {
      setEmailRecipientStoreForTests(null);
    }
  });

  it("rejects an oversized JSON batch", async () => {
    const store = createMemoryEmailRecipientStore();
    setEmailRecipientStoreForTests(store);
    try {
      const response = await postRecipients(
        new Request("https://www.beigefield.com/api/email/recipients", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://www.beigefield.com",
          },
          body: JSON.stringify({ emails: addresses(EMAIL_RECIPIENT_JSON_MAX + 1) }),
        }),
      );
      const payload = (await response.json()) as { ok: boolean; error: string };
      assert.equal(response.status, 400);
      assert.equal(payload.ok, false);
      assert.match(payload.error, /at most 2000/);
    } finally {
      setEmailRecipientStoreForTests(null);
    }
  });

  it("returns JSON stats from GET", async () => {
    const store = createMemoryEmailRecipientStore([{ email: "ada@example.com" }]);
    setEmailRecipientStoreForTests(store);
    try {
      const response = await getRecipients();
      const payload = (await response.json()) as { ok: boolean; total: number };
      assert.equal(payload.ok, true);
      assert.equal(payload.total, 1);
    } finally {
      setEmailRecipientStoreForTests(null);
    }
  });
});
