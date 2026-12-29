import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import type { LeaderboardRow } from "@/lib/leaderboard/schema";
import { Ranking } from "./ranking";

const row = (rank: number, more?: Partial<LeaderboardRow>): LeaderboardRow => ({
  published_at: "2027-01-13T12:00:00+00:00",
  rank,
  buddy_alias: `a${rank}`,
  budder_alias: `b${rank}`,
  score: 100 - rank,
  my_role: null,
  ...more,
});
const items = () => screen.getAllByRole("listitem").map((li) => li.textContent);

test("shows everyone in order and marks the visitor's pairs", () => {
  render(
    <Ranking
      rows={[row(1), row(1), row(3), row(4, { my_role: "buddy" }), row(5)]}
      myRole="buddy"
    />,
  );
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent("คู่ของคุณอยู่ อันดับ 4");
  const ranked = items().slice(0, 5);
  expect(ranked.map((text) => text?.match(/อันดับ (\d)/)?.[1])).toEqual([
    "1",
    "1",
    "3",
    "4",
    "5",
  ]);
  expect(ranked.filter((text) => text?.includes("คู่ของคุณ"))).toHaveLength(1);
  expect(screen.getByText(/ล่าสุด 13 ม.ค./)).toBeInTheDocument();
});

test("a pair after the tenth place is shown on its own", () => {
  render(
    <Ranking
      rows={[row(1), row(2), row(3), row(23, { my_role: "budder" })]}
      myRole="budder"
    />,
  );
  expect(screen.getByRole("heading")).toHaveTextContent("อันดับ 23");
  const list = screen.getByText(/ถัดจาก 10 อันดับแรก/).nextElementSibling;
  expect(within(list as HTMLElement).getByRole("listitem")).toHaveTextContent(
    "อันดับ 23คู่ของคุณ a23 กับ b2377 คะแนน",
  );
});

test("says so when the pair has no rank, or there is no pair", () => {
  const { rerender } = render(<Ranking rows={[row(1)]} myRole="buddy" />);
  expect(screen.getByRole("heading")).toHaveTextContent("ยังไม่มีอันดับ");
  rerender(<Ranking rows={[row(1)]} />);
  expect(screen.getByRole("heading")).toHaveTextContent("รอ HR จับคู่");
});
