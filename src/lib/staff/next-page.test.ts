import { expect, test } from "vitest";
import { nextPage } from "./next-page";

test.each([
  ["/", "/"],
  ["/care/thanks", "/care/thanks"],
  ["/care/admin/results?round=2#top", "/care/admin/results?round=2#top"],
])("%s is a page here", (address, page) => {
  expect(nextPage(address)).toBe(page);
});

test.each([
  "https://evil.example",
  "//evil.example",
  "/\\evil.example",
  "/\t/evil.example",
  "/.//evil.example",
  "\\\\evil.example",
  "javascript:alert(1)",
  "care",
  "",
  undefined,
  null,
  ["/care"],
])("%j leads to the overview", (address) => {
  expect(nextPage(address)).toBe("/");
});
