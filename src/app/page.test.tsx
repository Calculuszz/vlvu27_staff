import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import Home from "./page";

vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("@/lib/staff/me", () => ({ getMe: () => new Promise(() => {}) }));
vi.mock("@/lib/surveys/mood-check", () => ({
  getCurrentSurvey: () => new Promise(() => {}),
}));
vi.mock("@/lib/announcements/data", () => ({
  getAnnouncements: () => new Promise(() => {}),
}));
vi.mock("./care/mood-check/prompt", () => ({ MoodCheckPrompt: () => null }));

test("the logo, the profile and both systems are there while loading", () => {
  render(<Home />);
  expect(
    screen.getByRole("heading", { level: 1, name: /สวัสดี/ }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("img", { name: "Vid Luv Vid U 2027" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "เมนูของฉัน" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Mental\s*Health/ })).toHaveAttribute(
    "href",
    "/care",
  );
  // Not known yet, so it must not say that nothing is planned.
  expect(screen.queryByText("ยังไม่มีนัดใหม่")).toBeNull();
});

test("Buddy&Budder leads to its home", () => {
  render(<Home />);
  expect(screen.getByRole("link", { name: /Buddy\s*&Budder/ })).toHaveAttribute(
    "href",
    "/buddy",
  );
});
