import { expect, test } from "vitest";
import { cell, participationCsv } from "./csv";
import type { ExportedPair } from "./schema";

const pair: ExportedPair = {
  buddy: "มะปราง",
  buddy_department: "Workshop",
  budder: '=HYPERLINK("https://example.com")',
  budder_department: null,
  signed_in: 1,
  missions_done: 2,
  missions_total: 3,
  score: 25,
  last_week: null,
  has_talked: true,
};

test("starts with the mark that makes Excel read Thai", () => {
  expect(participationCsv([]).startsWith('\uFEFF"Buddy",')).toBe(true);
});

test("writes a row for each pair, with every cell in quotes", () => {
  const rows = participationCsv([pair]).split("\r\n");
  expect(rows).toHaveLength(3);
  expect(rows[1]).toBe(
    `"มะปราง","Workshop","'=HYPERLINK(""https://example.com"")","","1","2","3","25","","เคย"`,
  );
});

test.each(["=1+1", "+66", "-1", "@me", " =1+1", "\t=1+1"])(
  "%j does not run as a formula",
  (text) => expect(cell(text)).toBe(`"'${text}"`),
);

test("leaves an ordinary name as it is", () => {
  expect(cell("A-B = C")).toBe('"A-B = C"');
});
