import { expect, test } from "@playwright/test";
import { signIn } from "./session";

type Box = { x: number; y: number; width: number };

const phones = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
];
const tablets = [
  { width: 744, height: 1133 },
  { width: 1180, height: 820 },
];

for (const viewport of [...phones, ...tablets]) {
  test(`nothing is wider than a screen of ${viewport.width}px`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize(viewport);
    const fits = async (path: string) => {
      await page.goto(path);
      await expect(page.getByRole("heading").first()).toBeVisible();
      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width, path).toBeLessThanOrEqual(viewport.width);
    };
    await fits("/login");
    await signIn(context, "paired");
    for (const path of ["/", "/buddy", "/buddy/missions", "/profile"])
      await fits(path);
    await signIn(context, "admin");
    await fits("/buddy/admin/clips");
  });
}

test("the home of Buddy&Budder has two columns on a tablet on its side", async ({
  context,
  page,
}) => {
  await signIn(context, "paired");
  const [upright, side] = tablets;
  const mission = page.getByRole("region", { name: "ภารกิจ" });
  const menu = page.getByRole("navigation", { name: "ทำอะไรกับคู่ได้บ้าง" });
  // Again when the page that loads makes way for the real one in between.
  const placed = (check: (mission: Box, menu: Box) => void) =>
    expect(async () => {
      const boxes = [await mission.boundingBox(), await menu.boundingBox()];
      check(boxes[0]!, boxes[1]!);
    }).toPass({ timeout: 5000 });

  await page.setViewportSize(upright!);
  await page.goto("/buddy");
  await placed((mission, menu) => {
    expect(mission.width).toBeGreaterThan(560);
    expect(menu.y).toBeGreaterThan(mission.y);
  });

  await page.setViewportSize(side!);
  await placed((mission, menu) => {
    expect(menu.x).toBeGreaterThan(mission.x + mission.width);
  });
});

test("the button to sign in is on the screen of a tablet on its side", async ({
  page,
}) => {
  // What Safari leaves of 820px.
  await page.setViewportSize({ width: 1180, height: 750 });
  await page.goto("/login");
  await expect(
    page
      .getByRole("link", { name: "Google" })
      .or(page.getByRole("button", { name: "Google" })),
  ).toBeInViewport({ ratio: 1 });
});

test("the chat keeps room for messages on a phone on its side", async ({
  context,
  page,
}) => {
  await signIn(context, "paired");
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/buddy/messages");
  const box = page.getByRole("textbox", { name: "ข้อความถึงคู่ของคุณ" });
  await expect(box).toBeVisible();
  const parts = page.getByRole("navigation", { name: "ข้อความ" });
  const top = (await parts.boundingBox())!;
  const room = (await box.boundingBox())!.y - top.y - top.height;
  expect(room).toBeGreaterThan(100);
});

test("the menu stays at the bottom of the page with the letters", async ({
  context,
  page,
}) => {
  await signIn(context, "paired");
  await page.setViewportSize(tablets[0]!);
  await page.goto("/buddy/messages/letters");
  const menu = page.getByRole("link", { name: "หน้าแรก", exact: true });
  await expect(menu).toBeInViewport();
  expect((await menu.boundingBox())!.y).toBeGreaterThan(1000);
});
