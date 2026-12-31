import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./session";

const menu = 'nav[aria-label="เมนู Buddy&Budder"]';

/** Counts the pictures on which the menu of Buddy&Budder can be seen. */
async function watchMenu(page: Page) {
  await page.addInitScript((menu) => {
    const seen = { frames: 0 };
    Object.assign(window, { seen });
    (function look() {
      const shown = [...document.querySelectorAll(menu)].some((nav) =>
        nav.checkVisibility(),
      );
      if (shown) seen.frames++;
      requestAnimationFrame(look);
    })();
  }, menu);
}
const framesWithMenu = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { seen: { frames: number } }).seen.frames,
  );

/** The page itself comes late, so that what it shows until then is seen. */
async function slowPages(page: Page) {
  await page.route(/\/buddy(\/setup)?\?/, async (route) => {
    if (!route.request().headers()["next-router-prefetch"])
      await new Promise((done) => setTimeout(done, 900));
    await route.continue().catch(() => {});
  });
}

for (const width of [320, 820, 1180]) {
  test.describe(`at ${width}px`, () => {
    test.use({ viewport: { width, height: 820 } });

    test("without a pair the menu is never shown on the way in", async ({
      context,
      page,
    }) => {
      await signIn(context, "alone");
      await watchMenu(page);
      await slowPages(page);
      await page.goto("/");
      await page.getByRole("link", { name: /Buddy\s*&Budder/ }).click();
      await expect(
        page.getByRole("heading", { name: "ยังไม่มีคู่ของคุณ" }),
      ).toBeVisible();
      expect(await framesWithMenu(page)).toBe(0);

      await page.reload();
      await expect(
        page.getByRole("heading", { name: "ยังไม่มีคู่ของคุณ" }),
      ).toBeVisible();
      expect(await framesWithMenu(page)).toBe(0);
    });

    test("without an alias the friendship book opens, not the menu", async ({
      context,
      page,
    }) => {
      await signIn(context, "staff");
      await watchMenu(page);
      await slowPages(page);
      await page.goto("/");
      await page.getByRole("link", { name: /Buddy\s*&Budder/ }).click();
      await expect(page).toHaveURL(/\/buddy\/setup\?next=%2Fbuddy$/);
      expect(await framesWithMenu(page)).toBe(0);
    });

    test("with a pair the menu is there while the page still loads", async ({
      context,
      page,
    }) => {
      await signIn(context, "paired");
      await slowPages(page);
      await page.goto("/");
      await page.getByRole("link", { name: /Buddy\s*&Budder/ }).click();
      await expect(page.locator(menu).locator("visible=true")).toBeVisible();
    });
  });
}
