/**
 * Browser helper: show parse work off the UI thread when a Worker is available.
 */

import {
  parseSpreadsheetColumnB,
  type SpreadsheetParseResult,
} from "@/lib/email-spreadsheet";

function parseOnMainThread(bytes: ArrayBuffer, filename: string): SpreadsheetParseResult {
  return parseSpreadsheetColumnB(bytes, filename);
}

export async function parseSpreadsheetFileInBrowser(
  file: File,
): Promise<SpreadsheetParseResult> {
  const bytes = await file.arrayBuffer();
  if (typeof Worker === "undefined") {
    return parseOnMainThread(bytes, file.name);
  }

  try {
    const worker = new Worker(new URL("./email-spreadsheet.worker.ts", import.meta.url), {
      type: "module",
    });
    try {
      const result = await new Promise<SpreadsheetParseResult>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          reject(new Error("The spreadsheet parser timed out."));
        }, 120_000);
        worker.onmessage = (event: MessageEvent<SpreadsheetParseResult>) => {
          window.clearTimeout(timer);
          resolve(event.data);
        };
        worker.onerror = () => {
          window.clearTimeout(timer);
          reject(new Error("The spreadsheet parser failed."));
        };
        worker.postMessage({ bytes, filename: file.name });
      });
      return result;
    } finally {
      worker.terminate();
    }
  } catch (error) {
    if (error instanceof Error && error.message === "The spreadsheet parser timed out.") {
      return { ok: false, error: error.message };
    }
    return parseOnMainThread(bytes, file.name);
  }
}
