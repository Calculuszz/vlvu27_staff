import { expect, test } from "@playwright/test";
import { findViolations } from "./accessibility";
import { signIn } from "./session";

test.beforeEach(({ context }) => signIn(context, "staff"));

/** The stub has an event at a new time, news and a cancelled event. */
const news = (n: number) => `/news/00000000-0000-4000-8000-00000000000${n}`;

const pages = [
  { path: "/", heading: "สวัสดี" },
  { path: "/profile", heading: "Test" },
  { path: "/profile/foods", heading: "ใส่แล้ว" },
  { path: "/profile/data", heading: "ข้อมูลของฉัน" },
  { path: "/news", heading: "ประกาศ" },
  { path: "/notifications", heading: "ยังไม่มีแจ้งเตือน" },
  { path: news(1), heading: "ประชุมสามัญ" },
  { path: news(2), heading: "Mood Check รอบใหม่เปิดแล้ว" },
  { path: news(3), heading: "นัดนี้ไม่มีแล้ว" },
  { path: "/buddy/setup", heading: "คู่จะเรียกคุณว่าอะไร" },
  { path: "/no-such-page", heading: "ปั่นมาผิดทาง" },
];

for (const { path, heading } of pages) {
  test(`${path} loads without accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: heading }).first(),
    ).toBeVisible();

    const violations = await findViolations(page);
    expect(violations).toEqual([]);
  });
}

test("both systems are in sight without scrolling on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  for (const name of [/Buddy\s*&Budder/, /Mental\s*Health/]) {
    await expect(page.getByRole("link", { name })).toBeInViewport({ ratio: 1 });
  }
});

for (const { user, open } of [
  { user: "paired", open: true },
  { user: "left", open: false },
  { user: "alone", open: false },
] as const) {
  test(`the home page says whether ${user} has a chat`, async ({
    page,
    context,
  }) => {
    await signIn(context, user);
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("link", { name: /Buddy\s*&Budder/ }),
    ).toBeVisible();
    await expect(page.getByText("แชทกับคู่เปิดแล้ว")).toHaveCount(open ? 1 : 0);
  });
}

test("the photo of the visitor leads to their profile", async ({
  page,
  context,
}) => {
  await signIn(context, "paired");
  await page.goto("/");
  const menu = page.getByRole("button", { name: "เมนูของฉัน" });
  const photo = menu.locator('img[src^="data:"]');
  await expect(photo).toBeVisible();
  expect(
    await photo.evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0);
  await menu.click();
  await page.getByRole("link", { name: "โปรไฟล์ของฉัน" }).click();
  await expect(page.locator('img[src^="data:"]:visible')).toHaveCount(1);
});

test("the hand on the pager is gone once the event was opened", async ({
  page,
  context,
}, { project }) => {
  // The stub remembers it, so each project needs someone of its own.
  await signIn(context, project.name === "mobile" ? "alone" : "left");
  await page.goto("/");
  const pager = page.getByRole("link", { name: "ดูรายละเอียดประชุมสามัญ" });
  await expect(pager.locator("img")).toBeVisible();
  await pager.click();
  await expect(page.getByRole("heading", { name: "ประชุมสามัญ" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  // Back to the page that Next.js kept.
  await page.goBack();
  await expect(pager).toBeVisible();
  await expect(pager.locator("img")).toHaveCount(0);
});

test("a link to an announcement that is not there says so", async ({
  page,
}) => {
  await page.goto(news(9));
  await expect(page.getByRole("heading", { name: "ปั่นมาผิดทาง" })).toBeVisible();
});

test("the list can show only the events", async ({ page }) => {
  await page.goto("/news");
  await page.getByRole("button", { name: "กิจกรรม onsite" }).click();
  await expect(page.getByRole("link", { name: /ซ้อมใหญ่/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Mood Check/ })).toBeHidden();
});

test("no page scrolls sideways", async ({ page }) => {
  for (const width of [360, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of [
      "/",
      "/profile",
      "/profile/data",
      "/profile/foods",
      "/news",
      "/notifications",
      news(1),
      news(2),
      news(3),
      "/buddy/setup",
      "/care",
      "/admin",
      "/admin/deletion",
      "/admin/roles",
      "/buddy/admin/staff",
    ]) {
      await page.goto(path);
      // An empty page always fits.
      await expect(
        page.getByRole("heading", { level: 1 }).first(),
        path,
      ).toBeVisible();
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect(extra, `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test("a link opens by itself once the connection is back", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.locator("dialog")).toBeAttached();
  await page.waitForLoadState("networkidle");
  await context.setOffline(true);
  await page.getByRole("link", { name: /Mental\s*Health/ }).click();
  await expect(
    page.getByRole("heading", { name: "อินเทอร์เน็ตหลุด" }),
  ).toBeVisible();
  const violations = await findViolations(page);
  expect(violations).toEqual([]);

  await context.setOffline(false);
  await expect(page).toHaveURL(/\/care$/);
});

test("Mental Health page loads without accessibility violations", async ({
  page,
}) => {
  await page.goto("/care");
  await expect(
    page.getByRole("heading", { name: "เล่าได้ทุกเรื่อง" }),
  ).toBeVisible();

  const violations = await findViolations(page);
  expect(violations).toEqual([]);
});

test("API docs are not served in production", async ({ request }) => {
  for (const path of ["/api/docs", "/api/openapi.json"]) {
    expect((await request.get(path)).status()).toBe(404);
  }
});

test("the chat asks for an alias first", async ({ page }) => {
  await page.goto("/buddy/messages");
  await expect(page).toHaveURL(/\/buddy\/setup\?next=%2Fbuddy%2Fmessages$/);
});

test("choosing an alias leads back to the overview, not into a circle", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Buddy\s*&Budder/ }).click();
  await expect(page).toHaveURL(/\/buddy\/setup\?next=%2Fbuddy$/);
  await page.getByRole("link", { name: "กลับไปหน้า Overview" }).click();
  await expect(page).toHaveURL("/");
});

test.describe("with a pair", () => {
  test.beforeEach(({ context }) => signIn(context, "paired"));

  test("a held message can be copied or reported, on every screen", async ({
    page,
  }) => {
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 600 });
      await page.goto("/buddy/messages");
      await page.getByText("Hello").first().click({ button: "right" });
      const menu = page.getByRole("dialog");
      const copy = menu.getByRole("button", { name: "คัดลอก" });
      await expect(copy).toBeInViewport({ ratio: 1 });
      expect(await findViolations(page)).toEqual([]);
      await page.mouse.click(4, 4);
      await expect(menu).toHaveCount(0);
    }
    await page
      .getByText(/^https:\/\/example/)
      .first()
      .click({ button: "right" });
    await page.getByRole("button", { name: "รายงานข้อความ" }).last().click();
    await expect(page.getByRole("dialog")).toContainText("รายงานข้อความนี้");
  });

  for (const path of [
    "/buddy/messages",
    "/buddy/messages/letters",
    "/buddy/messages/letters/kept",
    "/buddy/missions",
    "/buddy/missions?mission=20000000-0000-4000-8000-000000000003",
    "/buddy/leaderboard",
  ]) {
    test(`${path} fits and has no accessibility violations`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(
        page.getByRole("navigation", { name: "เมนู Buddy&Budder" }),
      ).toBeVisible();
      await page.waitForLoadState("networkidle");
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        expect(extra, `${path} at ${width}`).toBeLessThanOrEqual(0);
      }
      const violations = await findViolations(page);
      expect(violations).toEqual([]);
    });
  }

  const letter = (n: number) =>
    `/buddy/messages/letters/30000000-0000-4000-8000-00000000000${n}`;

  for (const { path, name } of [
    { path: "/buddy/messages/letters/new", name: /เขียนจดหมายลับถึง/ },
    { path: letter(1), name: /จาก Someone/ },
    { path: letter(2), name: /จดหมายจาก Test partner/ },
    { path: letter(3), name: /จดหมายที่คุณส่งถึง/ },
    { path: letter(4), name: "จดหมายลับ" },
  ]) {
    test(`${path} fits and has no accessibility violations`, async ({
      page,
    }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { name })).toBeAttached();
      await page.waitForLoadState("networkidle");
      for (const width of [320, 390, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const extra = await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        );
        expect(extra, `${path} at ${width}`).toBeLessThanOrEqual(0);
      }
      const violations = await findViolations(page);
      expect(violations).toEqual([]);
    });
  }

  test("a letter of someone else is not found", async ({ page }) => {
    await page.goto(letter(9));
    await expect(
      page.getByRole("heading", { name: "ปั่นมาผิดทาง" }),
    ).toBeVisible();
  });

  test("a letter survives closing the tab, but not signing out", async ({
    page,
    context,
  }) => {
    const text = "Written before the tab closed";
    await page.goto("/buddy/messages/letters/new");
    await page.getByRole("textbox").fill(text);
    await expect.poll(() => page.evaluate(() => localStorage.length)).toBe(1);
    await page.close();

    const again = await context.newPage();
    await again.goto("/buddy/messages/letters/new");
    await expect(again.getByRole("textbox")).toHaveValue(text);
    await expect(again.getByText(/มีร่างที่เขียนค้างไว้/)).toBeVisible();

    await again.getByRole("link", { name: "กลับไปที่จดหมายลับ" }).click();
    await expect(again.getByRole("dialog")).toBeVisible();
    const violations = await findViolations(again);
    expect(violations).toEqual([]);
    await again.getByRole("button", { name: "เก็บไว้เขียนต่อ" }).click();
    await expect(again).toHaveURL(/\/letters$/);

    // Back to the page that Next.js kept.
    await again.getByRole("link", { name: "เขียนจดหมายลับ" }).click();
    await expect(again.getByRole("textbox")).toHaveValue(text);

    await again.goto("/profile");
    await again.getByRole("button", { name: "ออกจากระบบ" }).click();
    await expect.poll(() => again.evaluate(() => localStorage.length)).toBe(0);
  });

  test("the chat starts at the last message and leads to the other chat", async ({
    page,
  }) => {
    await page.goto("/buddy/messages");
    await expect(page.getByText(/ข้อความนี้ถูกซ่อน/)).toBeInViewport();
    await page.getByRole("button", { name: /เลือกแชทอื่น/ }).click();
    await page.getByRole("link", { name: /Buddy ของคุณ/ }).click();
    await expect(page.getByText(/คู่นี้จบแล้ว/)).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(0);
  });
});

for (const { user, path, heading } of [
  { user: "paired", path: "/buddy", heading: "A mission for this week" },
  { user: "paired", path: "/buddy?as=buddy", heading: /ยังไม่มา/ },
  { user: "left", path: "/buddy", heading: "กำลังหาคู่ใหม่ให้คุณ" },
  { user: "alone", path: "/buddy", heading: "ยังไม่มีคู่ของคุณ" },
  { user: "paired", path: "/buddy/partner", heading: /^A+$/ },
  { user: "paired", path: "/buddy/partner?as=buddy", heading: /ยังไม่มา/ },
  { user: "paired", path: "/buddy/partner/hints", heading: "ของที่ติดตัวเราตลอด" },
  { user: "paired", path: "/buddy/setup/hints", heading: "ใบ้ตัวเอง 4 ข้อ" },
  { user: "left", path: "/buddy/partner", heading: "กำลังหาคู่ใหม่ให้คุณ" },
  { user: "alone", path: "/buddy/partner", heading: "ยังไม่มีคู่ของคุณ" },
  { user: "paired", path: "/buddy/reveal", heading: /^A+ คือใคร$/ },
  { user: "left", path: "/buddy/reveal", heading: "กำลังหาคู่ใหม่ให้คุณ" },
  { user: "alone", path: "/buddy/reveal", heading: "ยังไม่มีคู่ของคุณ" },
  { user: "revealed", path: "/buddy/reveal", heading: /^A+$/ },
] as const) {
  test(`${path} fits and has no accessibility violations for ${user}`, async ({
    page,
    context,
  }) => {
    await signIn(context, user);
    await page.goto(path);
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const extra = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect(extra, `${path} at ${width}`).toBeLessThanOrEqual(0);
    }
    const violations = await findViolations(page);
    expect(violations).toEqual([]);
  });
}

test("a button that goes down is still pressed at its edge", async ({
  page,
}) => {
  await page.goto("/no-such-page");
  const button = page.getByRole("link", { name: /กลับ/ });
  const { x, y, height } = (await button.boundingBox())!;
  await page.mouse.move(x + 1, y + height / 2);
  await page.mouse.down();
  // Until it is as small as it gets.
  await expect
    .poll(() => button.evaluate((link) => getComputedStyle(link).scale))
    .toBe("0.93");
  await page.mouse.up();
  await expect(page).toHaveURL("/");
});

test("pulling the page down fetches it again", async ({
  page,
  context,
  hasTouch,
}) => {
  test.skip(!hasTouch, "Only a finger can pull.");
  await signIn(context, "paired");
  await page.goto("/buddy");
  const status = page.getByRole("status").filter({ hasText: "กำลังโหลดใหม่" });
  const finger = await context.newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) =>
    finger.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: y === undefined ? [] : [{ x: 200, y }],
    });
  // The page may still be waking up.
  await expect(async () => {
    await touch("touchStart", 200);
    for (let y = 220; y <= 400; y += 20) await touch("touchMove", y);
    // Links are fetched ahead with the same address, so that alone says nothing.
    const pulled = await page.locator("html").getAttribute("style");
    const asked = page.waitForRequest(/_rsc=/, { timeout: 2000 });
    await touch("touchEnd");
    await asked;
    expect(pulled).toMatch(/--pull/);
  }).toPass();
  await expect(status).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("style", /--pull: 0px/);
});
