import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./session";

const sizes = [
  { width: 320, height: 568 },
  { width: 820, height: 1180 },
  { width: 1180, height: 820 },
];

/** Presses the middle of something that may still be moving, as a finger does. */
async function press(page: Page, name: string, hasTouch?: boolean) {
  const box = await page.evaluate((name) => {
    const all = [...document.querySelectorAll<HTMLElement>("header a, button")];
    const one = all.find(
      (element) =>
        element.getClientRects().length > 0 &&
        (element.ariaLabel ?? element.textContent).includes(name),
    );
    const { x, y, width, height } = one!.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  }, name);
  if (hasTouch) await page.touchscreen.tap(box.x, box.y);
  else await page.mouse.click(box.x, box.y);
}

/** Opens a page and comes back out of the click while it is still moving in. */
async function open(page: Page, from: string, to: string) {
  await page.goto(from);
  await page.waitForLoadState("networkidle");
  await page.locator(`main a[href^="${to}"]:visible`).first().click();
  await page.waitForFunction((to) => location.pathname === to, to, {
    polling: "raf",
  });
}

for (const viewport of sizes) {
  test(`the bar can be pressed while a page moves in at ${viewport.width}px`, async ({
    context,
    page,
    hasTouch,
  }) => {
    await page.setViewportSize(viewport);
    await signIn(context, "paired");

    await open(page, "/buddy", "/buddy/missions");
    await press(page, "กลับไป", hasTouch);
    await expect(page).toHaveURL(/\/buddy$/);

    await open(page, "/", "/buddy");
    await press(page, "เมนูของฉัน", hasTouch);
    const profile = page.getByRole("link", { name: "โปรไฟล์ของฉัน" });
    await expect(profile).toBeVisible();
    // Still open once the real page has taken the place of the one that loaded.
    await page.waitForLoadState("networkidle");
    await profile.click();
    await expect(page).toHaveURL(/\/profile$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/buddy$/);
    await expect(profile).toBeHidden();
  });
}
