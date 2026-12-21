/**
 * Parse a spreadsheet off the UI thread so a large workbook cannot freeze /email.
 */

import { parseSpreadsheetColumnB, type SpreadsheetParseResult } from "./email-spreadsheet";

export type SpreadsheetWorkerRequest = {
  bytes: ArrayBuffer;
  filename: string;
};

self.onmessage = (event: MessageEvent<SpreadsheetWorkerRequest>) => {
  const { bytes, filename } = event.data;
  const result: SpreadsheetParseResult = parseSpreadsheetColumnB(bytes, filename);
  self.postMessage(result);
};
