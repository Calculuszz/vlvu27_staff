import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("home page loads without accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Vid Luv Vid U" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "เข้าสู่ระบบแอดมิน" })).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("Mental Health page loads without accessibility violations", async ({
  page,
}) => {
  await page.goto("/care");
  await expect(
    page.getByRole("heading", { name: "เล่าได้ทุกเรื่อง" }),
  ).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("API docs are not served in production", async ({ request }) => {
  for (const path of ["/api/docs", "/api/openapi.json"]) {
    expect((await request.get(path)).status()).toBe(404);
  }
});
