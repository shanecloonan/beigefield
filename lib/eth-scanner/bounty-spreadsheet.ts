/**
 * Parse a bug-bounty spreadsheet with one column: contract address.
 * Accepts .xlsx, .xls, and .csv. Safe to run in the browser.
 */

import * as XLSX from "xlsx";

const ADDRESS_RE = /^0x[0-9a-f]{40}$/;

function normalizeAddress(raw: unknown): string {
  const text = String(raw ?? "").trim().toLowerCase();
  return ADDRESS_RE.test(text) ? text : "";
}

export const BOUNTY_SPREADSHEET_EXTENSIONS = [".xlsx", ".xls", ".csv"] as const;
export const BOUNTY_SPREADSHEET_MAX_BYTES = 4 * 1024 * 1024;
export const BOUNTY_SPREADSHEET_MAX_ADDRESSES = 5_000;

const HEADER_RE = /^contract[\s_-]*address$/i;

export type BountySpreadsheetOk = {
  ok: true;
  addresses: string[];
  skipped: number;
};

export type BountySpreadsheetErr = {
  ok: false;
  error: string;
};

export type BountySpreadsheetResult = BountySpreadsheetOk | BountySpreadsheetErr;

function extensionOf(filename: string): string {
  const trimmed = filename.trim().toLowerCase();
  const dot = trimmed.lastIndexOf(".");
  return dot >= 0 ? trimmed.slice(dot) : "";
}

export function isBountySpreadsheetFilename(filename: string): boolean {
  return (BOUNTY_SPREADSHEET_EXTENSIONS as readonly string[]).includes(extensionOf(filename));
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

function nonemptyCells(row: unknown[]): string[] {
  return row.map(cellText).map((cell) => cell.trim()).filter(Boolean);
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
  return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" }) as unknown[][];
}

function rowsFromBytes(bytes: Uint8Array, filename: string): unknown[][] {
  if (extensionOf(filename) === ".csv") {
    return parseCsvRows(new TextDecoder("utf-8").decode(bytes));
  }
  return workbookRows(bytes);
}

export function parseBountySpreadsheet(
  bytes: ArrayBuffer | ArrayBufferView,
  filename: string,
): BountySpreadsheetResult {
  if (!isBountySpreadsheetFilename(filename)) {
    return { ok: false, error: "Upload a .xlsx, .xls, or .csv spreadsheet." };
  }
  const view = bytes instanceof Uint8Array
    ? bytes
    : ArrayBuffer.isView(bytes)
      ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength)
      : new Uint8Array(bytes);
  if (view.byteLength === 0) return { ok: false, error: "The spreadsheet is empty." };
  if (view.byteLength > BOUNTY_SPREADSHEET_MAX_BYTES) {
    return { ok: false, error: "The spreadsheet is larger than 4 MB." };
  }

  let rows: unknown[][];
  try {
    rows = rowsFromBytes(view, filename);
  } catch {
    return { ok: false, error: "The spreadsheet could not be read." };
  }

  const dataRows = rows.filter((row) => nonemptyCells(Array.isArray(row) ? row : []).length > 0);
  if (!dataRows.length) return { ok: false, error: "The spreadsheet has no contract addresses." };

  for (const row of dataRows) {
    const cells = nonemptyCells(Array.isArray(row) ? row : []);
    if (cells.length > 1) {
      return { ok: false, error: "The spreadsheet must have only one column: contract address." };
    }
  }

  const first = nonemptyCells(Array.isArray(dataRows[0]) ? dataRows[0] : [])[0] || "";
  const hasHeader = HEADER_RE.test(first);
  if (!hasHeader && !normalizeAddress(first)) {
    return { ok: false, error: "The spreadsheet must have one column headed contract address." };
  }

  const seen = new Set<string>();
  const addresses: string[] = [];
  let skipped = 0;
  for (const row of dataRows.slice(hasHeader ? 1 : 0)) {
    const raw = nonemptyCells(Array.isArray(row) ? row : [])[0] || "";
    const address = normalizeAddress(raw);
    if (!address) {
      if (raw) skipped += 1;
      continue;
    }
    if (seen.has(address)) {
      skipped += 1;
      continue;
    }
    seen.add(address);
    addresses.push(address);
    if (addresses.length > BOUNTY_SPREADSHEET_MAX_ADDRESSES) {
      return { ok: false, error: "The spreadsheet has more than 5,000 contract addresses." };
    }
  }
  if (!addresses.length) return { ok: false, error: "No valid contract addresses were found." };
  return { ok: true, addresses, skipped };
}
