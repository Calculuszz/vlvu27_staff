import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./session";

/** Answers in place of TikTok: the first clip plays, the others are gone. */
async function standInForTikTok(page: Page) {
  const asked: string[] = [];
  await page.route("https://www.tiktok.com/**", (route) => {
    const url = route.request().url();
    asked.push(url);
    const message = url.includes("7000000000000000001")
      ? { type: "onPlayerReady" }
      : { type: "onPlayerError", value: { errorCode: 1001 } };
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html lang="en"><title>Player</title><p>Player</p><script>
        parent.postMessage(${JSON.stringify({ ...message, "x-tiktok-player": true })}, "*")
      </script></html>`,
    });
  });
  return asked;
}

async function check(page: Page) {
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(extra, `at ${width}`).toBeLessThanOrEqual(0);
  }
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
}

test("Staff watch one clip at a time and go past a broken one", async ({
  page,
  context,
}) => {
  const asked = await standInForTikTok(page);
  await signIn(context, "paired");
  await page.goto("/buddy/tok");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "ชื่อคลิปจากทีม",
  );
  await expect(page.locator("iframe")).toHaveCount(1);
  await check(page);
  expect(asked).toHaveLength(1);

  await page.getByRole("button", { name: "คลิปถัดไป", exact: true }).click();
  await expect(page.getByText("ระบบแจ้งทีมให้เปลี่ยนคลิปแล้ว")).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  await check(page);
  await page.getByRole("button", { name: "ดูคลิปถัดไป" }).click();
  await expect(page.getByText("คลิปที่ 1 จาก 2")).toBeVisible();
});

test("a clip goes into the chat, where it is a card", async ({
  page,
  context,
}) => {
  await standInForTikTok(page);
  await signIn(context, "paired");
  await page.goto("/buddy/tok");
  await page.getByRole("button", { name: "ส่งเข้าแชทของเรา" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await check(page);
  await page.getByRole("button", { name: "ส่งคลิปนี้" }).click();
  await page.waitForURL("**/buddy/messages?chat=*");
  await expect(page.getByText("คลิปนี้ดูไม่ได้แล้ว")).toBeVisible();
  await expect(page.locator("iframe:visible")).toHaveCount(0);
  await check(page);
  await page.getByRole("link", { name: /^Vid Love Tok/ }).click();
  await expect(page.getByText("คลิปที่ 2 จาก 2")).toBeVisible();
});

test("the admin sees a clip before adding it", async ({ page, context }) => {
  await standInForTikTok(page);
  await signIn(context, "admin");
  await page.goto("/buddy/admin/clips");
  await page
    .getByLabel("ลิงก์คลิปจาก TikTok")
    .fill("https://www.tiktok.com/@a/video/7000000000000000009");
  await expect(page.getByText(/TikTok ไม่พบคลิปนี้ อาจถูกลบ/)).toBeVisible();
  await check(page);
});
