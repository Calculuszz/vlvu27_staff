import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { Rows, Trend } from "./charts";

test("options nobody picked still show, with 0", () => {
  render(
    <Rows
      options={[
        { id: "work", label: "งาน" },
        { id: "home", label: "ที่บ้าน" },
      ]}
      counts={{ work: 7 }}
    />,
  );
  const [work, home] = screen.getAllByRole("listitem");
  expect(work).toHaveTextContent("งาน7 คน");
  expect(home).toHaveTextContent("ที่บ้าน0 คน");
});

test("the trend can be read as a table", () => {
  render(
    <Trend
      points={[
        { round: 1, responses: 23, average: 3.14 },
        { round: 2, responses: null, average: null },
      ]}
      levels={[1, 2, 3, 4, 5].map((value) => ({
        key: String(value),
        value,
        label: String(value),
      }))}
      current={1}
    />,
  );
  const [, first, second] = within(screen.getByRole("table")).getAllByRole(
    "row",
  );
  expect(first).toHaveTextContent("รอบที่ 13.123 คน");
  expect(second).toHaveTextContent("รอบที่ 2ไม่มีผลน้อยเกินไป");
});
