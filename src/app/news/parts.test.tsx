import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { calendarPage, changesOf } from "@/lib/announcements/when";
import { Clock, Headline, Place, When } from "./parts";

const event = {
  starts_at: "2027-01-13T10:00:00+00:00",
  previous_starts_at: null as string | null,
  place: "หอประชุม",
  previous_place: null as string | null,
};
const text = (node: React.ReactNode) => {
  const { container } = render(node);
  return {
    // The time and its unit stay on one line.
    all: container.textContent.replaceAll("\u00a0", " "),
    crossed: [...container.querySelectorAll("s")].map((s) => s.textContent),
  };
};

test("shows the time in Thailand", () => {
  expect(text(<When event={event} />)).toEqual({
    all: "พุธ 13 ม.ค. 17.00 น.",
    crossed: [],
  });
  expect(calendarPage("2027-01-13T20:00:00+00:00")).toEqual({
    weekday: "วันพฤหัสบดี",
    day: "14",
    month: "มกราคม",
  });
});

test("a new time crosses out the old one and says so in words", () => {
  const moved = { ...event, previous_starts_at: "2027-01-13T09:00:00+00:00" };
  expect(text(<Clock event={moved} />)).toEqual({
    all: "เดิม 16.00 เปลี่ยนเป็น 17.00 น.",
    crossed: ["16.00"],
  });
  expect(changesOf(moved)).toMatchObject({
    changed: "เวลา",
    same: "วันและสถานที่",
  });
});

test("a new day crosses out the whole old date", () => {
  const moved = { ...event, previous_starts_at: "2027-01-12T10:00:00+00:00" };
  expect(text(<When event={moved} />)).toEqual({
    all: "เดิม อังคาร 12 ม.ค. 17.00 น. เปลี่ยนเป็น พุธ 13 ม.ค. 17.00 น.",
    crossed: ["อังคาร 12 ม.ค. 17.00 น."],
  });
});

test("a new place is told apart from a new time", () => {
  const moved = { ...event, previous_place: "ลานหน้าตึก" };
  expect(text(<Place event={moved} />).crossed).toEqual(["ลานหน้าตึก"]);
  expect(changesOf(moved)).toMatchObject({
    changed: "สถานที่",
    same: "วันและเวลา",
  });
});

test("only the English words of a title get the other lettering", () => {
  const { container } = render(<Headline>Mood Check รอบใหม่เปิดแล้ว</Headline>);
  expect(container).toHaveTextContent("Mood Check รอบใหม่เปิดแล้ว");
  expect(container.querySelector("span")).toHaveTextContent(/^Mood Check$/);
});
