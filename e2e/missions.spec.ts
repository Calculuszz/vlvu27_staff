import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signIn } from "./session";

test("the missions have no accessibility violations and fit every screen", async ({
  page,
  context,
}) => {
  await signIn(context, "admin");
  await page.goto("/buddy/admin/missions");
  // The value alone can be read before the page is shown.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByLabel("ชื่อภารกิจ")).toHaveValue(/A mission/);
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(extra, `at ${width}`).toBeLessThanOrEqual(0);
  }
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.getByRole("button", { name: "ปิดภารกิจ" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const open = await new AxeBuilder({ page }).analyze();
  expect(open.violations, "with a dialog").toEqual([]);
});
