import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as XLSX from "xlsx";
import { parseSpreadsheetColumnB } from "./email-spreadsheet";

function csvBuffer(text: string): Buffer {
  return Buffer.from(text, "utf8");
}

function workbookBuffer(rows: unknown[][], bookType: "xlsx" | "xls" = "xlsx"): Buffer {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Sheet1");
  return Buffer.from(XLSX.write(workbook, { type: "buffer", bookType }));
}

describe("spreadsheet column B", () => {
  it("reads, trims, lowercases, and deduplicates CSV addresses", () => {
    const parsed = parseSpreadsheetColumnB(
      csvBuffer(
        [
          "name,email",
          "Ada, Ada@Example.com ",
          "Alan,alan@example.com",
          "Ada again,ada@example.com",
          "Skip,not-an-email",
          "Empty,",
          "Bea,bea@example.com",
        ].join("\n"),
      ),
      "list.csv",
    );
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    assert.deepEqual(parsed.emails, ["ada@example.com", "alan@example.com", "bea@example.com"]);
    assert.equal(parsed.skipped, 3);
  });

  it("reads column B from xlsx and xls, skipping the header", () => {
    const rows = [
      ["Name", "Email"],
      ["Ada", "ADA@example.com"],
      ["Alan", "alan@example.com"],
    ];
    for (const [filename, bookType] of [
      ["list.xlsx", "xlsx"],
      ["list.xls", "xls"],
    ] as const) {
      const parsed = parseSpreadsheetColumnB(workbookBuffer(rows, bookType), filename);
      assert.equal(parsed.ok, true, filename);
      if (!parsed.ok) return;
      assert.deepEqual(parsed.emails, ["ada@example.com", "alan@example.com"]);
    }
  });

  it("rejects the wrong file type and a sheet with no column B emails", () => {
    const badType = parseSpreadsheetColumnB(csvBuffer("a,b"), "list.txt");
    assert.equal(badType.ok, false);
    const empty = parseSpreadsheetColumnB(csvBuffer("name,email\nAda,not-an-email"), "list.csv");
    assert.equal(empty.ok, false);
    if (empty.ok) return;
    assert.match(empty.error, /column B/);
  });

  it("reads a large column B list from CSV and Uint8Array workbooks", () => {
    const rows = ["name,email"];
    for (let index = 1; index <= 3200; index += 1) {
      rows.push(`Person ${index}, User${index}@Example.com `);
    }
    rows.push("Dup,user1@example.com");
    rows.push("Bad,not-an-email");
    const csv = parseSpreadsheetColumnB(new TextEncoder().encode(rows.join("\n")), "huge.csv");
    assert.equal(csv.ok, true);
    if (!csv.ok) return;
    assert.equal(csv.emails.length, 3200);
    assert.equal(csv.emails[0], "user1@example.com");
    assert.equal(csv.emails[3199], "user3200@example.com");
    assert.equal(csv.skipped, 3);

    const sheetRows: unknown[][] = [["Name", "Email"]];
    for (let index = 1; index <= 2500; index += 1) {
      sheetRows.push([`Person ${index}`, `Lead${index}@Example.com`]);
    }
    const xlsx = parseSpreadsheetColumnB(
      new Uint8Array(workbookBuffer(sheetRows, "xlsx")),
      "huge.xlsx",
    );
    assert.equal(xlsx.ok, true);
    if (!xlsx.ok) return;
    assert.equal(xlsx.emails.length, 2500);
    assert.equal(xlsx.emails[0], "lead1@example.com");
    assert.equal(xlsx.emails[2499], "lead2500@example.com");
  });
});
