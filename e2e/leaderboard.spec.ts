import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./session";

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

test("the ranking has no accessibility violations and fits every screen", async ({
  page,
  context,
}) => {
  await signIn(context, "paired");
  await page.goto("/buddy/leaderboard");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("4");
  // What is streamed in is hidden for a moment.
  await expect(
    page.getByRole("heading", { name: "ความคืบหน้าของคู่คุณ" }),
  ).toBeVisible();
  await expect(page.getByText("สัปดาห์ที่ 10 กำลังเปิดอยู่")).toBeAttached();
  await check(page);
  // An alias of 20 characters without a space stays inside its paper.
  await page.setViewportSize({ width: 360, height: 800 });
  const wide = await page
    .getByRole("listitem")
    .evaluateAll(
      (all) => all.filter((li) => li.scrollWidth > li.clientWidth).length,
    );
  expect(wide).toBe(0);
});

test("the admin sees a preview before the ranking changes", async ({
  page,
  context,
}) => {
  await signIn(context, "admin");
  await page.goto("/buddy/admin/missions");
  await page.getByRole("button", { name: "อัปเดตอันดับ" }).click();
  await expect(page.getByRole("dialog")).toContainText("เทปหน้า B");
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});
