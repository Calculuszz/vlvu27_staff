import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import Home from "./page";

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
  expect(screen.getByRole("link", { name: "โปรไฟล์ของฉัน" })).toHaveAttribute(
    "href",
    "/profile",
  );
  expect(screen.getByRole("link", { name: /Mental Health/ })).toHaveAttribute(
    "href",
    "/care",
  );
  // Not known yet, so it must not say that nothing is planned.
  expect(screen.queryByText("ยังไม่มีนัดใหม่")).toBeNull();
});

test("Buddy–Budder says it opens soon instead of leading to a missing page", () => {
  render(<Home />);
  expect(screen.getByText("Buddy–Budder")).toBeInTheDocument();
  expect(screen.getByText("เปิดเร็ว ๆ นี้")).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Buddy/ })).toBeNull();
});
