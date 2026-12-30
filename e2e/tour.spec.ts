import { expect, type Page, test } from "@playwright/test";
import { findViolations } from "./accessibility";
import { signIn } from "./session";

const TITLES = [
  "เพจเจอร์บอกนัดครั้งหน้า",
  "รูปนี้คือโปรไฟล์คุณ",
  "ไปหาคู่ของคุณกัน",
  "นี่คือคู่ลับของคุณ",
  "ลองทักคู่ดู",
  "ไม่รู้จะเริ่มยังไง",
  "คำถามอยู่ในช่องพิมพ์แล้ว",
  "ส่งแล้ว ง่ายแค่นี้เลย",
  "ทำเสร็จแล้วกดตรงนี้",
  "ครบสองคน ได้คะแนนเลย",
  "วันไหนเหนื่อย มาที่นี่",
  "เลือกแบบที่คุณสบายใจ",
];

const card = (page: Page) => page.getByRole("dialog");

/** The target of the step, or the button of a step that only tells something. */
const onward = (page: Page) =>
  card(page).getByRole("button", { name: /^(แตะ|ต่อไปแตะ|ต่อไป$|คู่ของคุณกดแล้ว)/ });

test("someone new is led to the tour once, and can leave it", async ({
  page,
  context,
}) => {
  await signIn(context, "staff");
  await context.clearCookies({ name: "vlvu27-tour" });
  await page.goto("/");
  await expect(page).toHaveURL("/tour");
  await page.getByRole("button", { name: "ไว้ทีหลัง" }).click();
  await expect(page).toHaveURL("/");
  await expect(page.getByText("ดูวิธีใช้อีกรอบได้ที่รูปนี้")).toBeVisible();

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page).toHaveURL("/");
});

for (const { user, label, address } of [
  { user: "staff", label: "ทำสมุดเฟรนด์ชิพ", address: /\/buddy\/setup/ },
  { user: "paired", label: "ไปหน้าแรก", address: "/" },
] as const) {
  test(`every step can be played by ${user}, and nothing is sent`, async ({
    page,
    context,
  }) => {
    await signIn(context, user);
    await page.goto("/profile");
    await page.getByRole("link", { name: /ดูวิธีใช้อีกรอบ/ }).click();
    await page.getByRole("button", { name: "เริ่มเลย" }).click();

    const sent: string[] = [];
    page.on("request", (request) => {
      if (request.method() !== "GET") sent.push(request.url());
    });
    for (const title of TITLES) {
      await expect(
        card(page).getByRole("heading", { name: title }),
      ).toBeVisible();
      await onward(page).click();
    }
    expect(sent).toEqual([]);
    await page.getByRole("button", { name: label }).click();
    await expect(page).toHaveURL(address);
  });
}

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1280, 720],
] as const) {
  test(`every step fits a screen of ${width} by ${height}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signIn(context, "staff");
    await page.goto("/tour");
    await page.getByRole("button", { name: "เริ่มเลย" }).click();
    for (const title of TITLES) {
      await expect(
        card(page).getByRole("heading", { name: title }),
      ).toBeInViewport({ ratio: 1 });
      await expect(onward(page)).toBeInViewport({ ratio: 0.9 });
      expect(await findViolations(page)).toEqual([]);
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect(extra, title).toBeLessThanOrEqual(0);
      await onward(page).click();
    }
    await expect(
      page.getByRole("heading", { name: "เล่นเป็นแล้ว" }),
    ).toBeVisible();
  });
}
