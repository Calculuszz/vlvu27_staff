import { expect, test } from "vitest";
import { readClipLink } from "./link";

const video = "7106594312292453675";

test.each([
  `https://www.tiktok.com/@scout2015/video/${video}`,
  `https://www.tiktok.com/@scout2015/video/${video}?is_from_webapp=1&sender_device=pc&web_id=whoShared`,
  `  https://m.tiktok.com/@some.name_1/video/${video}/ `,
])("keeps only the number of %s", (link) => {
  expect(readClipLink(link)).toEqual({ video });
});

test.each([
  "https://vt.tiktok.com/ZSabcdefg/",
  "https://vm.tiktok.com/ZSabcdefg/",
  "https://www.tiktok.com/t/ZSabcdefg/",
])("%s is a short link", (link) => {
  expect(readClipLink(link)).toEqual({ problem: "short" });
});

test.each([
  "",
  "ตลกมาก ดูสิ",
  video,
  "javascript:alert(1)",
  `https://www.youtube.com/@scout2015/video/${video}`,
  `https://tiktok.com.example.com/@scout2015/video/${video}`,
  "https://www.tiktok.com/@scout2015",
  "https://www.tiktok.com/@scout2015/video/abc",
])("refuses %s", (text) => {
  expect(readClipLink(text)).toEqual({ problem: "unknown" });
});
