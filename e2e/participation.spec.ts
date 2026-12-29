import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signIn } from "./session";

const path = "/buddy/admin/participation";

test("only the table scrolls sideways, and nothing is hard to reach", async ({
  page,
  context,
}) => {
  await signIn(context, "admin");
  await page.goto(path);
  const table = page.getByRole("region", { name: "การเข้าร่วมของแต่ละคู่" });
  await expect(table.getByRole("row")).toHaveCount(65);
  for (const width of [360, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(extra, `at ${width}`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await table.evaluate((all) => all.scrollWidth > all.clientWidth)).toBe(
    true,
  );
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.getByRole("button", { name: "ดูรายชื่อ" }).click();
  await expect(table.getByRole("row")).toHaveCount(10);
});

test("an admin can take the file", async ({ page, context }) => {
  await signIn(context, "admin");
  await page.goto(path);
  const waiting = page.waitForEvent("download");
  await page.getByRole("link", { name: "Export" }).click();
  const file = await waiting;
  expect(file.suggestedFilename()).toMatch(/^participation-.+\.csv$/);
  expect(await readFile(await file.path(), "utf8")).toContain('"มะปราง"');
});

test("the address of the file gives nothing to anyone else", async ({
  page,
  context,
}) => {
  const nobody = await page.request.get(`${path}/export`);
  expect(nobody.url()).toContain("/login");
  await signIn(context, "staff");
  const staff = await page.request.get(`${path}/export`);
  expect(staff.status()).toBe(403);
  expect(await staff.text()).not.toContain("มะปราง");
});
