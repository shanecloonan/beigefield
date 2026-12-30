import assert from "node:assert/strict";
import test from "node:test";
import { parseBountySpreadsheet } from "./bounty-spreadsheet";

const ADDR_A = "0x1111111111111111111111111111111111111111";
const ADDR_B = "0x2222222222222222222222222222222222222222";

function csv(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer;
}

test("a one-column contract address sheet keeps unique valid addresses", () => {
  const parsed = parseBountySpreadsheet(
    csv(`contract address\n${ADDR_A}\n${ADDR_B.toUpperCase()}\n${ADDR_A}\nnot-an-address\n`),
    "bounty.csv",
  );
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(parsed.addresses, [ADDR_A, ADDR_B]);
  assert.equal(parsed.skipped, 2);
});

test("a sheet with a second column is rejected", () => {
  const parsed = parseBountySpreadsheet(
    csv(`contract address,notes\n${ADDR_A},urgent\n`),
    "bounty.csv",
  );
  assert.equal(parsed.ok, false);
  if (parsed.ok) return;
  assert.match(parsed.error, /only one column/);
});

test("a missing contract address header is rejected", () => {
  const parsed = parseBountySpreadsheet(csv(`wallet\n${ADDR_A}\n`), "bounty.csv");
  assert.equal(parsed.ok, false);
});
