import { expect, type Page, test } from "@playwright/test";
import { findViolations } from "./accessibility";
import { signIn } from "./session";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const common = {
  my_role: null,
  partner_alias: null,
  title: null,
  week_no: null,
  new_messages: null,
  is_open: null,
  is_unread: true,
  happened_at: new Date().toISOString(),
};
const chat = {
  ...common,
  kind: "chat",
  id: id(1),
  my_role: "buddy",
  partner_alias: "A".repeat(20),
  new_messages: 2,
};
const letter = { ...common, kind: "letter", id: id(2), is_open: false };

/** The browser asks by itself, and not the stub. */
async function answer(page: Page, ...items: object[]) {
  await page.route("**/rest/v1/rpc/my_notifications", (route) =>
    route.fulfill({ json: items }),
  );
  await page.route("**/rest/v1/rpc/read_notifications", (route) =>
    route.fulfill({ status: 204 }),
  );
}

async function fits(page: Page) {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(extra, `at ${width}`).toBeLessThanOrEqual(0);
  }
}

test.beforeEach(({ context }) => signIn(context, "paired"));

for (const path of ["/", "/buddy"]) {
  test(`the photo on ${path} says how much is new and opens the menu`, async ({
    page,
  }) => {
    await answer(page, chat, letter);
    await page.goto(path);
    const slip = page.getByRole("link", { name: /ทักมา/ });
    await expect(slip).toBeVisible();
    expect(await findViolations(page)).toEqual([]);
    await fits(page);
    await page.getByRole("button", { name: "ปิดแจ้งเตือนนี้" }).click();
    await expect(slip).toHaveCount(0);

    const menu = page.getByRole("button", { name: /มีแจ้งเตือนใหม่ 2 เรื่อง/ });
    await menu.click();
    const list = page.getByRole("link", { name: /^แจ้งเตือน/ });
    await expect(list).toBeVisible();
    expect(await findViolations(page)).toEqual([]);
    await fits(page);
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
    await expect(menu).toBeFocused();

    await menu.click();
    await list.click();
    await expect(
      page.getByRole("heading", { name: "แจ้งเตือน", exact: true }),
    ).toBeVisible();
  });
}

test("a slip comes once, also after loading the page again", async ({
  page,
}) => {
  await answer(page, letter);
  await page.goto("/");
  await expect(page.getByRole("link", { name: /แตะเพื่อเปิดซอง/ })).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("button", { name: /มีแจ้งเตือนใหม่ 1 เรื่อง/ }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /แตะเพื่อเปิดซอง/ })).toHaveCount(0);
});

test("a slip follows the finger, and goes away when it is thrown up", async ({
  page,
}) => {
  await answer(page, letter);
  await page.goto("/");
  const slip = page.getByRole("link", { name: /แตะเพื่อเปิดซอง/ });
  // Once it has stretched.
  await slip.click({ trial: true });
  const { x, y, height } = (await slip.boundingBox())!;
  const pull = async (up: number) => {
    await page.mouse.move(x + 90, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + 90, y + height / 2 - up, { steps: 6 });
    // It stands still before it is let go, so only how far counts.
    await page.waitForTimeout(150);
    await page.mouse.up();
  };
  await pull(12);
  await expect(slip).toBeVisible();
  await expect(page).toHaveURL("/");
  await pull(70);
  await expect(slip).toHaveCount(0);
  await expect(page).toHaveURL("/");
});

test("Mental Health never asks for notifications", async ({ page }) => {
  let asked = false;
  await page.route("**/rest/v1/rpc/my_notifications", (route) => {
    asked = true;
    return route.fulfill({ json: [chat] });
  });
  await page.goto("/care");
  await page.waitForLoadState("networkidle");
  expect(asked).toBe(false);
  await expect(page.getByRole("link", { name: /ทักมา/ })).toHaveCount(0);
});

test("the list fits, and all of it can be read at once", async ({ page }) => {
  // What the page was loaded with stays, because the browser gets no answer.
  await page.route("**/rest/v1/rpc/my_notifications", (route) => route.abort());
  await page.goto("/notifications");
  await expect(page.getByRole("heading", { name: "วันนี้" })).toBeVisible();
  await expect(page.getByRole("link", { name: /ใหม่.*A+ทักมา/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "ก่อนหน้านี้" })).toBeVisible();
  await fits(page);
  expect(await findViolations(page)).toEqual([]);

  await page.unroute("**/rest/v1/rpc/my_notifications");
  await answer(page, { ...chat, is_unread: false, new_messages: 0 });
  await page.getByRole("button", { name: "อ่านทั้งหมดแล้ว" }).click();
  await expect(page.getByText("อ่านแล้ว", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "อ่านทั้งหมดแล้ว" })).toHaveCount(
    0,
  );
});
