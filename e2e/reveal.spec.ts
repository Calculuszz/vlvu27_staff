import { expect, test } from "@playwright/test";
import { findViolations } from "./accessibility";
import { signIn } from "./session";

test("a ticket tears when it is pulled far enough, and stays open", async ({
  page,
  context,
}) => {
  await signIn(context, "revealed");
  await page.goto("/buddy");
  await page.getByRole("link", { name: /ฉีกตั๋วได้แล้ว/ }).click();
  await expect(page).toHaveURL("/buddy/reveal");

  const strip = page.getByRole("button", { name: "ลากเพื่อฉีก" });
  const name = page.getByRole("heading", { name: "Tonkhao" });
  // Once the page has stopped moving in.
  await strip.click({ trial: true });
  const { x, y, width } = (await strip.boundingBox())!;
  const pull = async (part: number) => {
    await page.mouse.move(x + 60, y + 40);
    await page.mouse.down();
    await page.mouse.move(x + 60 + width * part, y + 40, { steps: 8 });
    await page.mouse.up();
  };
  await pull(0.2);
  await expect(name).toHaveCount(0);
  await expect(strip).toHaveCSS("rotate", "0deg");
  await pull(0.7);
  await expect(name).toBeVisible();
  await expect(name).toBeFocused();
  expect(await findViolations(page)).toEqual([]);

  // The other one with the keyboard.
  await page.getByRole("button", { name: "ฉีกใบ Budder" }).click();
  await strip.press("Enter");
  await expect(page.getByRole("heading", { name: "Phupha" })).toBeVisible();
  await expect(page.getByRole("link", { name: "เขียนจดหมาย" })).toBeVisible();
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(extra, `at ${width}`).toBeLessThanOrEqual(0);
  }

  await page.reload();
  await expect(name).toBeVisible();
  await expect(strip).toHaveCount(0);
  await page.goto("/buddy");
  await expect(page.getByRole("link", { name: /เจอตัวจริงแล้ว/ })).toBeVisible();
});
