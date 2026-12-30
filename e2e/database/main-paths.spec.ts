import { expect, type Page, test as base } from "@playwright/test";
import {
  mission,
  openMission,
  openSurvey,
  type Person,
  people,
  removeMission,
  removeSurvey,
  sessionOf,
  startPair,
  survey,
} from "./database";

/** A page for each of the two, as if on their own phones. */
const test = base.extend<Record<Person, Page>>({
  one: async ({ browser }, provide) => {
    const context = await browser.newContext({
      storageState: sessionOf("one"),
    });
    await provide(await context.newPage());
    await context.close();
  },
  two: async ({ browser }, provide) => {
    const context = await browser.newContext({
      storageState: sessionOf("two"),
    });
    await provide(await context.newPage());
    await context.close();
  },
});

/** A button does nothing until React has started, which is after the load. */
async function open(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

const adminPages = [
  "/admin",
  "/admin/roles",
  "/admin/deletion",
  "/buddy/admin/announcements",
  "/buddy/admin/missions",
  "/buddy/admin/missions/new",
  "/buddy/admin/pairs",
  "/buddy/admin/participation",
  "/buddy/admin/reports",
  "/buddy/admin/staff",
  "/care/admin/changes",
  "/care/admin/data-questions",
  "/care/admin/feedback",
  "/care/admin/results",
  "/care/admin/support",
  "/care/admin/surveys",
  "/care/admin/surveys/new",
  "/care/admin/thanks",
];

test("someone who is not signed in is sent to the login page", async ({
  page,
}) => {
  for (const path of [
    "/",
    "/buddy",
    "/buddy/messages",
    "/buddy/missions",
    "/care/mood-check",
    ...adminPages,
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(
      `/login?${new URLSearchParams({ next: path })}`,
    );
    await expect(
      page.getByRole("button", { name: "เข้าสู่ระบบด้วย Google" }),
    ).toBeVisible();
  }
});

test("Staff without a role cannot open the admin pages", async ({ one }) => {
  for (const path of adminPages) {
    await one.goto(path);
    await expect(
      one.getByRole("heading", { name: /^หน้านี้สำหรับ/ }),
      path,
    ).toBeVisible();
  }
});

test("the two of a pair chat", async ({ one, two }) => {
  startPair();
  await open(one, "/buddy/messages");
  await open(two, "/buddy/messages");

  async function say(from: Page, to: Page, name: string, text: string) {
    await from.getByRole("textbox", { name: "ข้อความถึงคู่ของคุณ" }).fill(text);
    await from.getByRole("button", { name: "ส่ง", exact: true }).click();
    // Without loading the page again.
    await expect(
      to.getByRole("region", { name: `แชทกับ ${name}` }).getByText(text),
    ).toBeVisible({ timeout: 15_000 });
  }
  await say(one, two, people.one.alias, "Hello from one");
  await say(two, one, people.two.alias, "Hello back from two");

  // It was saved, and is not only on the screen.
  await one.reload();
  for (const text of ["Hello from one", "Hello back from two"]) {
    await expect(
      one.getByRole("listitem").filter({ hasText: text }),
    ).toHaveCount(1);
  }
});

test("someone hears of a message while another page is open", async ({
  one,
  two,
}) => {
  startPair();
  await open(two, "/");
  await open(one, "/buddy/messages");
  // Until the browser of the other one listens.
  await two.waitForTimeout(1_000);
  await one
    .getByRole("textbox", { name: "ข้อความถึงคู่ของคุณ" })
    .fill("Something nobody else reads");
  await one.getByRole("button", { name: "ส่ง", exact: true }).click();

  const slip = two.getByRole("link", {
    name: `${people.one.alias}ทักมา แตะเพื่ออ่านข้อความ`,
  });
  await expect(slip).toBeVisible({ timeout: 15_000 });
  await expect(two.getByText("Something nobody else reads")).toHaveCount(0);
  await expect(
    two.getByRole("button", { name: "เมนูของฉัน มีแจ้งเตือนใหม่ 1 เรื่อง" }),
  ).toBeVisible();
  await slip.click();
  await expect(two.getByText("Something nobody else reads")).toBeVisible();

  // It was read, also for a page that is loaded again.
  await open(two, "/notifications");
  await expect(
    two.getByRole("link", { name: `${people.one.alias}ทักมา อ่านแล้ว` }),
  ).toBeVisible();
  // The one who wrote it hears nothing.
  await open(one, "/notifications");
  await expect(one.getByRole("link", { name: /ทักมา/ })).toHaveCount(0);
});

test.describe("a mission", () => {
  test.beforeEach(() => {
    startPair();
    openMission();
  });
  test.afterAll(removeMission);

  test("is done once both have confirmed it", async ({ one, two }) => {
    const path = `/buddy/missions?mission=${mission.id}`;
    const confirm = (page: Page) =>
      page.getByRole("button", { name: "ยืนยันว่าทำแล้ว" }).click();
    const done = (page: Page) =>
      page.getByText(`ภารกิจสำเร็จ ได้ ${mission.points} คะแนน`);

    await open(one, path);
    await expect(
      one.getByRole("heading", { name: mission.title }),
    ).toBeVisible();
    await confirm(one);
    await expect(one.getByRole("link", { name: "ทักไปชวนในแชท" })).toBeVisible();
    await expect(done(one)).toBeHidden();

    await open(two, path);
    await expect(two.getByText(/คู่ของคุณรออยู่/)).toBeVisible();
    await confirm(two);
    await expect(done(two)).toBeVisible();

    await one.reload();
    await expect(done(one)).toBeVisible();
  });
});

test.describe("the Mood Check", () => {
  test.beforeEach(openSurvey);
  test.afterAll(removeSurvey);

  test("can be answered only once", async ({ one, two }) => {
    await open(one, "/care/mood-check");
    // The same form in a second tab, from before the answer was sent.
    const late = await one.context().newPage();
    await open(late, "/care/mood-check");

    for (const page of [one, late]) {
      await expect(
        page.getByRole("heading", { name: survey.question }),
      ).toBeVisible();
      await page.getByText(survey.answer).click();
    }
    await one.getByRole("button", { name: "ส่งคำตอบ" }).click();
    await expect(one.getByRole("heading", { name: /ส่งแล้ว/ })).toBeVisible();

    await late.getByRole("button", { name: "ส่งคำตอบ" }).click();
    await expect(late.getByText(/รอบนี้ตอบไปแล้ว/)).toBeVisible();

    await one.goto("/care/mood-check");
    await expect(
      one.getByRole("heading", { name: "รอบนี้ตอบแล้ว" }),
    ).toBeVisible();
    await expect(one.getByRole("button", { name: "ส่งคำตอบ" })).toBeHidden();

    // Someone else still can.
    await two.goto("/care/mood-check");
    await expect(
      two.getByRole("heading", { name: survey.question }),
    ).toBeVisible();
  });
});
