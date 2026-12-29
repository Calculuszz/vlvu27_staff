import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { previewLeaderboard, publishLeaderboard } from "./actions";
import { RankingUpdate } from "./ranking";

vi.mock("./actions", () => ({
  previewLeaderboard: vi.fn(),
  publishLeaderboard: vi.fn(),
}));

const row = (rank: number) => ({
  rank,
  buddy_alias: `a${rank}`,
  budder_alias: `b${rank}`,
  score: 100 - rank,
});
const press = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.resetAllMocks();
  // jsdom has no modal dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});

test("shows the first ten before anything is published", async () => {
  vi.mocked(previewLeaderboard).mockResolvedValue({
    rows: [1, 2, 10, 10, 12].map(row),
  });
  vi.mocked(publishLeaderboard).mockResolvedValue(undefined);
  render(<RankingUpdate />);
  press("อัปเดตอันดับ");
  expect(await screen.findAllByRole("listitem")).toHaveLength(4);
  expect(screen.getByText("a1 กับ b1")).toBeInTheDocument();
  expect(screen.getByText(/มีคะแนนแล้ว 5 คู่/)).toBeInTheDocument();
  expect(publishLeaderboard).not.toHaveBeenCalled();

  press("ยืนยันอัปเดต");
  expect(await screen.findByText("อัปเดตอันดับแล้ว")).toBeInTheDocument();
  expect(publishLeaderboard).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("says why when there is nothing to publish or it fails", async () => {
  vi.mocked(previewLeaderboard).mockResolvedValueOnce({ error: "ยังไม่มีคะแนน" });
  render(<RankingUpdate last="13 ม.ค." />);
  press("อัปเดตอันดับ");
  expect(await screen.findByText("ยังไม่มีคะแนน")).toBeInTheDocument();
  expect(screen.queryByRole("dialog")).toBeNull();

  vi.mocked(previewLeaderboard).mockResolvedValueOnce({ rows: [row(1)] });
  vi.mocked(publishLeaderboard).mockRejectedValue(new Error("offline"));
  press("อัปเดตอันดับ");
  await screen.findByRole("dialog");
  press("ยืนยันอัปเดต");
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("เชื่อมต่อไม่ได้"),
  );
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});
