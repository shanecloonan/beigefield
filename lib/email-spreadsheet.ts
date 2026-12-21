/**
 * Parse opt-in addresses from column B of a spreadsheet.
 * Accepts .xlsx, .xls, and .csv. Header rows and invalid cells are skipped.
 * Safe to run in the browser: no Node Buffer or server-only imports.
 */

import * as XLSX from "xlsx";

export const EMAIL_SPREADSHEET_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;
/** Server multipart uploads stay under Vercel's 4.5 MB request body limit. */
export const EMAIL_SPREADSHEET_MAX_BYTES = 4 * 1024 * 1024;
/** Browser parsing can accept much larger workbooks because the raw file is never posted. */
export const EMAIL_SPREADSHEET_CLIENT_MAX_BYTES = 40 * 1024 * 1024;
export const EMAIL_SPREADSHEET_MAX_ADDRESSES = 50_000;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SpreadsheetBytes = ArrayBuffer | ArrayBufferView;

export type SpreadsheetParseOk = {
  ok: true;
  emails: string[];
  skipped: number;
};

export type SpreadsheetParseErr = {
  ok: false;
  error: string;
};

export type SpreadsheetParseResult = SpreadsheetParseOk | SpreadsheetParseErr;

function extensionOf(filename: string): string {
  const trimmed = filename.trim().toLowerCase();
  const dot = trimmed.lastIndexOf(".");
  return dot >= 0 ? trimmed.slice(dot) : "";
}

export function isSpreadsheetFilename(filename: string): boolean {
  return (EMAIL_SPREADSHEET_EXTENSIONS as readonly string[]).includes(extensionOf(filename));
}

function asUint8Array(bytes: SpreadsheetBytes): Uint8Array {
  if (bytes instanceof Uint8Array) return bytes;
  if (ArrayBuffer.isView(bytes)) {
    return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }
  return new Uint8Array(bytes);
}

function byteLengthOf(bytes: SpreadsheetBytes): number {
  return bytes instanceof ArrayBuffer ? bytes.byteLength : bytes.byteLength;
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

function isEmailAddress(value: string): boolean {
  return EMAIL_RE.test(value) && value.length <= 254;
}

function normalizeEmail(value: string): string | null {
  const address = value.trim().toLowerCase();
  if (!address) return null;
  if (!isEmailAddress(address)) return null;
  return address;
}

function collectColumnB(rows: unknown[][]): SpreadsheetParseOk {
  const seen = new Set<string>();
  const emails: string[] = [];
  let skipped = 0;

  for (const row of rows) {
    const raw = Array.isArray(row) ? cellText(row[1]) : "";
    const email = normalizeEmail(raw);
    if (!email) {
      if (raw.trim()) skipped += 1;
      continue;
    }
    if (seen.has(email)) {
      skipped += 1;
      continue;
    }
    seen.add(email);
    emails.push(email);
  }

  return { ok: true, emails, skipped };
}

function parseCsvRows(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i] ?? "";
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
      continue;
    }
    if (char === "," || char === "\t" || char === ";") {
      row.push(cell);
      cell = "";
      continue;
    }
    if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }
    if (char === "\r") continue;
    cell += char;
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function workbookRows(bytes: Uint8Array): unknown[][] {
  const workbook = XLSX.read(bytes, {
    type: "array",
    raw: false,
    cellDates: false,
    cellHTML: false,
    cellFormula: false,
    cellStyles: false,
    cellNF: false,
    dense: true,
    sheets: 0,
  });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, {
    header: 1,
    raw: false,
    defval: "",
    blankrows: false,
  });
}

export function parseSpreadsheetColumnB(
  bytes: SpreadsheetBytes,
  filename: string,
  options?: { maxBytes?: number },
): SpreadsheetParseResult {
  if (!isSpreadsheetFilename(filename)) {
    return { ok: false, error: "Upload a .xlsx, .xls, or .csv spreadsheet." };
  }
  const size = byteLengthOf(bytes);
  if (size === 0) {
    return { ok: false, error: "The spreadsheet is empty." };
  }
  const maxBytes = options?.maxBytes ?? EMAIL_SPREADSHEET_CLIENT_MAX_BYTES;
  if (size > maxBytes) {
    const limitMb = Math.max(1, Math.round(maxBytes / (1024 * 1024)));
    return { ok: false, error: `The spreadsheet is larger than ${limitMb} MB.` };
  }

  const view = asUint8Array(bytes);
  const ext = extensionOf(filename);

  try {
    const rows =
      ext === ".csv" ? parseCsvRows(new TextDecoder("utf-8").decode(view)) : workbookRows(view);
    const parsed = collectColumnB(rows);
    if (parsed.emails.length === 0) {
      return {
        ok: false,
        error: "No email addresses were found in column B.",
      };
    }
    if (parsed.emails.length > EMAIL_SPREADSHEET_MAX_ADDRESSES) {
      return {
        ok: false,
        error: `Upload at most ${EMAIL_SPREADSHEET_MAX_ADDRESSES} addresses in one spreadsheet.`,
      };
    }
    return parsed;
  } catch {
    return { ok: false, error: "The spreadsheet could not be read." };
  }
}
