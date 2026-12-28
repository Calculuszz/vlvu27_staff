import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { getPublishedChanges } from "@/lib/changes/data";
import { Changes } from "./list";

vi.mock("@/lib/changes/data", () => ({ getPublishedChanges: vi.fn() }));

test("shows what HR heard and what changed", async () => {
  vi.mocked(getPublishedChanges).mockResolvedValue([
    { id: "1", heard: "แอร์หนาวเกินไป", done: "ปรับเป็น 25 องศา" },
  ]);
  render(await Changes());
  expect(screen.getByText("แอร์หนาวเกินไป")).toBeInTheDocument();
  expect(screen.getByText("ปรับเป็น 25 องศา")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "บอกเรื่องต่อไป" })).toHaveAttribute(
    "href",
    "/care/feedback",
  );
});

test("invites the first message while nothing is published", async () => {
  vi.mocked(getPublishedChanges).mockResolvedValue([]);
  render(await Changes());
  expect(screen.getByRole("heading")).toHaveTextContent("กล่องเพิ่งเปิด");
  expect(screen.getByRole("link", { name: "บอกเรื่องแรก" })).toHaveAttribute(
    "href",
    "/care/feedback",
  );
});

test("asks signed-out visitors to sign in", async () => {
  vi.mocked(getPublishedChanges).mockResolvedValue(null);
  render(await Changes());
  expect(screen.getByRole("heading")).toHaveTextContent("เข้าสู่ระบบก่อน");
});
