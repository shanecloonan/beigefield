/**
 * Chunked recipient uploads for /email.
 * The desk parses spreadsheets in the browser, then POSTs email lists as JSON
 * so a multi-megabyte workbook never hits Vercel's request body limit.
 */

export const EMAIL_RECIPIENT_UPLOAD_CHUNK = 1500;
export const EMAIL_RECIPIENT_JSON_MAX = 2000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type RecipientUploadStats = {
  total: number;
  minSendCount: number;
  currentRound: number;
  sentInCurrentRound: number;
};

export type RecipientUploadTotals = RecipientUploadStats & {
  parsed: number;
  added: number;
  alreadyExisting: number;
  skipped: number;
};

export type RecipientChunkOk = RecipientUploadTotals & {
  ok: true;
};

export type RecipientChunkErr = {
  ok: false;
  error: string;
  status: number;
};

export type NormalizeEmailsOk = {
  ok: true;
  emails: string[];
  skipped: number;
};

export type NormalizeEmailsErr = {
  ok: false;
  error: string;
};

function isEmailAddress(value: string): boolean {
  return EMAIL_RE.test(value) && value.length <= 254;
}

export function chunkEmails(emails: string[], size = EMAIL_RECIPIENT_UPLOAD_CHUNK): string[][] {
  const chunkSize = Math.max(1, Math.floor(size));
  const chunks: string[][] = [];
  for (let index = 0; index < emails.length; index += chunkSize) {
    chunks.push(emails.slice(index, index + chunkSize));
  }
  return chunks;
}

export function normalizeRecipientEmails(
  value: unknown,
  options?: { max?: number },
): NormalizeEmailsOk | NormalizeEmailsErr {
  if (!Array.isArray(value)) {
    return { ok: false, error: "Provide emails as a list of addresses." };
  }
  const max = options?.max ?? EMAIL_RECIPIENT_JSON_MAX;
  if (value.length > max) {
    return {
      ok: false,
      error: `Send at most ${max} addresses in one request.`,
    };
  }

  const seen = new Set<string>();
  const emails: string[] = [];
  let skipped = 0;
  for (const item of value) {
    if (typeof item !== "string") {
      skipped += 1;
      continue;
    }
    const address = item.trim().toLowerCase();
    if (!address || !isEmailAddress(address)) {
      if (typeof item === "string" && item.trim()) skipped += 1;
      continue;
    }
    if (seen.has(address)) {
      skipped += 1;
      continue;
    }
    seen.add(address);
    emails.push(address);
  }

  if (emails.length === 0) {
    return { ok: false, error: "No valid email addresses were provided." };
  }
  return { ok: true, emails, skipped };
}

function asCount(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : null;
}

export function parseRecipientUploadPayload(value: unknown): RecipientChunkOk | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (row.ok !== true) return null;
  const total = asCount(row.total);
  const minSendCount = asCount(row.minSendCount);
  const currentRound = asCount(row.currentRound);
  const sentInCurrentRound = asCount(row.sentInCurrentRound);
  const parsed = asCount(row.parsed);
  const added = asCount(row.added);
  const alreadyExisting = asCount(row.alreadyExisting);
  if (
    total === null ||
    minSendCount === null ||
    currentRound === null ||
    sentInCurrentRound === null ||
    parsed === null ||
    added === null ||
    alreadyExisting === null
  ) {
    return null;
  }
  return {
    ok: true,
    parsed,
    added,
    alreadyExisting,
    skipped: asCount(row.skipped) ?? 0,
    total,
    minSendCount,
    currentRound,
    sentInCurrentRound,
  };
}

export function recipientUploadErrorMessage(
  status: number,
  payload: unknown,
  rawText: string,
): string {
  if (payload && typeof payload === "object") {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === "string" && error.trim()) return error.trim();
  }
  if (status === 413) {
    return "The server rejected the upload as too large (HTTP 413).";
  }
  const snippet = rawText.replace(/\s+/g, " ").trim().slice(0, 180);
  if (snippet) return `The recipient upload failed (HTTP ${status}): ${snippet}`;
  if (status > 0) return `The recipient upload failed (HTTP ${status}).`;
  return "The recipient upload did not answer.";
}

export async function readRecipientUploadResponse(
  response: Response,
): Promise<{ payload: unknown; text: string }> {
  const text = await response.text();
  if (!text) return { payload: null, text };
  try {
    return { payload: JSON.parse(text) as unknown, text };
  } catch {
    return { payload: null, text };
  }
}

export type RecipientUploadProgress = {
  saved: number;
  total: number;
};

export type RecipientUploadResult =
  | { ok: true; totals: RecipientUploadTotals }
  | { ok: false; error: string; totals: RecipientUploadTotals | null; saved: number };

export async function uploadRecipientEmailChunks(
  emails: string[],
  options?: {
    fetchImpl?: typeof fetch;
    chunkSize?: number;
    skipped?: number;
    onProgress?: (progress: RecipientUploadProgress) => void;
  },
): Promise<RecipientUploadResult> {
  const fetchImpl = options?.fetchImpl ?? fetch;
  const chunks = chunkEmails(emails, options?.chunkSize ?? EMAIL_RECIPIENT_UPLOAD_CHUNK);
  let added = 0;
  let alreadyExisting = 0;
  let skipped = options?.skipped ?? 0;
  let saved = 0;
  let lastStats: RecipientUploadStats | null = null;

  const snapshot = (): RecipientUploadTotals | null => {
    if (!lastStats) return null;
    return {
      parsed: emails.length,
      added,
      alreadyExisting,
      skipped,
      ...lastStats,
    };
  };

  for (const chunk of chunks) {
    options?.onProgress?.({ saved, total: emails.length });
    let response: Response;
    try {
      response = await fetchImpl("/api/email/recipients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: chunk }),
      });
    } catch (error) {
      const detail = error instanceof Error && error.message ? error.message : "network error";
      return {
        ok: false,
        error: `The recipient upload did not finish: ${detail}`,
        totals: snapshot(),
        saved,
      };
    }

    const { payload, text } = await readRecipientUploadResponse(response);
    const parsed = parseRecipientUploadPayload(payload);
    if (!response.ok || !parsed) {
      return {
        ok: false,
        error: recipientUploadErrorMessage(response.status, payload, text),
        totals: snapshot(),
        saved,
      };
    }

    added += parsed.added;
    alreadyExisting += parsed.alreadyExisting;
    skipped += parsed.skipped;
    saved += chunk.length;
    lastStats = {
      total: parsed.total,
      minSendCount: parsed.minSendCount,
      currentRound: parsed.currentRound,
      sentInCurrentRound: parsed.sentInCurrentRound,
    };
    options?.onProgress?.({ saved, total: emails.length });
  }

  const totals = snapshot();
  if (!totals) {
    return { ok: false, error: "No email addresses were provided.", totals: null, saved: 0 };
  }
  return { ok: true, totals };
}

export function formatRecipientUploadTotals(totals: RecipientUploadTotals): string {
  const skipped = totals.skipped > 0 ? ` Skipped ${totals.skipped}.` : "";
  return `Parsed ${totals.parsed} from column B. Added ${totals.added}, already on the list ${totals.alreadyExisting}.${skipped} Total recipients ${totals.total}. Sent in round ${totals.currentRound}: ${totals.sentInCurrentRound}.`;
}

export function formatRecipientUploadProgress(saved: number, total: number): string {
  return `Saving ${saved.toLocaleString("en-US")} / ${total.toLocaleString("en-US")} emails…`;
}
