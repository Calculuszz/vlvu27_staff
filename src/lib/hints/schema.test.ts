import { expect, test } from "vitest";
import { hintsInput, latestHint, opensWhen, type PartnerHint } from "./schema";

const hints = (...states: PartnerHint["state"][]) =>
  states.map((state, index) => ({
    number: index + 1,
    opens_on: "2027-01-11",
    state,
    body: null,
  }));

test.each([
  [["read", "new", "locked", "locked"], 2],
  // An older one that waits goes before a newer one that is not there.
  [["read", "new", "empty", "locked"], 2],
  [["read", "read", "empty", "locked"], 3],
  [["locked", "locked", "locked", "locked"], 1],
] as const)("of %s, number %i is shown first", (states, number) => {
  expect(latestHint(hints(...states)).number).toBe(number);
});

test.each([
  // A Wednesday, a Sunday that already is Monday in Bangkok, and a Sunday.
  ["2027-01-11", "2027-01-06T05:00:00Z", "จันทร์หน้า"],
  ["2027-01-18", "2027-01-10T18:00:00Z", "จันทร์หน้า"],
  ["2027-01-11", "2027-01-10T05:00:00Z", "พรุ่งนี้"],
  ["2027-01-18", "2027-01-06T05:00:00Z", "18 ม.ค."],
  // The first hint can come on any day.
  ["2027-01-08", "2027-01-06T05:00:00Z", "8 ม.ค."],
])("a hint of %s, seen at %s, comes %s", (day, now, when) => {
  expect(opensWhen(day, new Date(now))).toBe(when);
});

test("a hint may be empty but not too long", () => {
  expect(hintsInput.parse([" a ", "", "", ""])).toEqual(["a", "", "", ""]);
  expect(hintsInput.safeParse(["😀".repeat(200), "", "", ""]).success).toBe(
    true,
  );
  expect(hintsInput.safeParse(["a".repeat(201), "", "", ""]).success).toBe(
    false,
  );
});
