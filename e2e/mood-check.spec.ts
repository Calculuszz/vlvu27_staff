import { expect, test } from "@playwright/test";
import { signIn } from "./session";

test.beforeEach(({ context }) => signIn(context, "asked"));

for (const { answer, link } of [
  { answer: "Low", link: "ให้ HR ติดต่อกลับ" },
  { answer: "High", link: "อยากคุยกับ HR" },
]) {
  test(`the page after the pop-up works for someone who answered ${answer}`, async ({
    page,
  }) => {
    await page.goto("/");
    const popUp = page.getByRole("dialog", { name: "Mood Check" });
    await popUp.locator("label", { hasText: answer }).click();
    await popUp.getByRole("button", { name: "ส่งคำตอบ" }).click();
    await popUp.getByRole("link", { name: link }).click();
    await expect(page).toHaveURL("/care/support");

    // Trial clicks: a call must not start, but nothing may be in the way.
    await page.getByRole("link", { name: /1323/ }).click({ trial: true });
    await page.getByText("LINE", { exact: true }).click();
    await expect(page.getByRole("radio", { name: "LINE" })).toBeChecked();
  });
}
