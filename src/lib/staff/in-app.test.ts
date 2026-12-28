import { expect, test } from "vitest";
import { externalLink, inAppBrowser } from "./in-app";

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)";
const android = "Mozilla/5.0 (Linux; Android 16; Pixel 9; wv)";
const line = `${iphone} AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/15.20.0`;
const instagram = `${iphone} AppleWebKit/605.1.15 Mobile/23B85 Instagram 400.0.0.20.80`;

test.each([
  [line, "line"],
  [`${android} Chrome/143.0 Mobile Safari/537.36 Line/15.20.0/IAB`, "line"],
  [instagram, "other"],
  [`${iphone} Mobile/23B85 [FBAN/FBIOS;FBAV/530.0]`, "other"],
  [`${android} Chrome/143.0 [FB_IAB/FB4A;FBAV/530.0;]`, "other"],
])("%s is inside an app", (userAgent, app) => {
  expect(inAppBrowser(userAgent)).toBe(app);
});

test.each([
  `${iphone} AppleWebKit/605.1.15 Version/26.1 Mobile/15E148 Safari/604.1`,
  "Mozilla/5.0 (Linux; Android 10; K) Chrome/143.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0) Online/1.0",
  "",
  null,
])("%s is a normal browser", (userAgent) => {
  expect(inAppBrowser(userAgent)).toBeNull();
});

test("each app gets the link that it understands", () => {
  const page = "/login?next=%2Fcare";
  expect(externalLink(line, "vid.example", page)).toBe(
    "https://vid.example/login?next=%2Fcare&openExternalBrowser=1",
  );
  expect(externalLink(`${android} Instagram`, "vid.example", page)).toMatch(
    /^intent:\/\/vid\.example\/login\?next=%2Fcare#Intent;scheme=https;/,
  );
  // Instagram on an iPhone has no such link, so people copy it by hand.
  expect(externalLink(instagram, "vid.example", page)).toBeNull();
});
