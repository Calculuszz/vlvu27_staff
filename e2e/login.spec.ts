import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { signIn } from "./session";

test("the login page has no accessibility violations", async ({ page }) => {
  for (const path of ["/login", "/login?error=cancelled"]) {
    await page.goto(path);
    await expect(
      page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" }),
    ).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations).toEqual([]);
    await page.setViewportSize({ width: 360, height: 640 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  }
});

test("private pages send visitors to sign in and remember the page", async ({
  page,
}) => {
  for (const path of [
    "/",
    "/profile",
    "/care/thanks",
    "/care/admin/surveys",
    "/admin/roles",
    "/buddy/setup",
    "/buddy/partner",
    "/buddy/admin/announcements",
    "/buddy/admin/clips",
    "/buddy/admin/pairs",
    "/buddy/admin/reports",
    "/buddy/admin/staff",
    "/buddy/admin/missions",
    "/news",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(
      `/login?${new URLSearchParams({ next: path })}`,
    );
  }
});

test("the hotline does not need an account", async ({ page }) => {
  await page.goto("/care");
  await expect(page).toHaveURL("/care");
  await expect(page.getByRole("link", { name: /1323/ }).first()).toBeVisible();
});

test("someone who is not on the Staff list gets no further", async ({
  page,
  context,
}) => {
  await signIn(context, "guest");
  await page.goto("/profile");
  await expect(page).toHaveURL("/not-staff");
  await expect(page.getByText("guest@example.test")).toBeVisible();
  await page.setViewportSize({ width: 360, height: 640 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
  ).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

test("Staff without a role see no admin page", async ({ page, context }) => {
  await signIn(context, "staff");
  for (const path of [
    "/admin",
    "/admin/roles",
    "/buddy/admin/announcements",
    "/buddy/admin/clips",
    "/buddy/admin/reports",
    "/buddy/admin/staff",
    "/buddy/admin/missions",
    "/care/admin/surveys",
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: "หน้านี้สำหรับผู้ดูแล" }),
      path,
    ).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  }
});

test("admin pages have no accessibility violations and fit a phone", async ({
  page,
  context,
}) => {
  await signIn(context, "admin");
  for (const path of [
    "/admin/roles",
    "/buddy/admin/pairs",
    "/buddy/admin/staff",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("table")).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations, path).toEqual([]);
    await page
      .getByRole("button", { name: /^(แก้|ถอนสิทธิ์)/ })
      .first()
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const open = await new AxeBuilder({ page }).analyze();
    expect(open.violations, `${path} with a dialog`).toEqual([]);
    await page.keyboard.press("Escape");
  }
});

test("the page for announcements has no accessibility violations and fits", async ({
  page,
  context,
}) => {
  await signIn(context, "admin");
  await page.goto("/buddy/admin/announcements");
  await page.getByRole("button", { name: "ลงประกาศ" }).click();
  await expect(page.getByText("ยังลงประกาศไม่ได้")).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  await page.getByRole("button", { name: "ยกเลิกกิจกรรม" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const open = await new AxeBuilder({ page }).analyze();
  expect(open.violations).toEqual([]);
  await page.keyboard.press("Escape");

  for (const width of [360, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(extra, `at ${width}`).toBeLessThanOrEqual(0);
  }
});

test("reported messages have no accessibility violations and fit a phone", async ({
  page,
  context,
}) => {
  await signIn(context, "admin");
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/buddy/admin/reports");
    await page.getByRole("button", { name: /example\.com/ }).click();
    await expect(page.getByText("What the one who")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations, `at ${width}`).toEqual([]);
    for (const name of ["ซ่อนข้อความนี้", "ส่งต่อให้ HR"]) {
      await page.getByRole("button", { name }).click();
      await expect(page.getByRole("dialog")).toBeVisible();
      const open = await new AxeBuilder({ page }).analyze();
      expect(open.violations, `${name} at ${width}`).toEqual([]);
      await page.keyboard.press("Escape");
    }
  }
});

test.describe("inside LINE", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.20.0",
  });
  test("people are told to open a browser", async ({ page }) => {
    await page.goto("/login");
    await expect(
      page.getByRole("heading", { name: "เปิดในเบราว์เซอร์ก่อน" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
  });
});

test("the test users do not exist in production", async ({ request }) => {
  expect((await request.get("/dev/login")).status()).toBe(404);
});
