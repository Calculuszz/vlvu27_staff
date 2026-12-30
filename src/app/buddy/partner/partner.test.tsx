import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { PartnerHint } from "@/lib/hints/schema";
import type { PartnerProfile } from "@/lib/partner/schema";
import { Profile } from "./profile";
import { NoPartner, NotJoined, PairOver } from "./waiting";

const secret: PartnerProfile = {
  pair_id: "00000000-0000-4000-8000-000000000001",
  my_role: "budder",
  state: "ready",
  alias: "เจ้าหญิงเทปยืด",
  favorite_foods: "น้ำแข็งใส, ชาเย็น",
  photo: null,
  department: null,
  faculty: null,
  year: null,
  major: null,
  nickname: null,
  full_name: null,
  expectation: null,
  birthday: null,
  locked: [
    "department",
    "faculty",
    "full_name",
    "major",
    "nickname",
    "photo",
    "year",
  ],
  reveal_at: null,
};
const revealed: PartnerProfile = {
  ...secret,
  department: "Workshop",
  year: 2,
  nickname: "จูน",
  full_name: "ชื่อ จริง",
  locked: [],
  reveal_at: "2027-02-14T10:00:00+00:00",
};
const me = { alias: "นักซิ่งสะพานลอย" };

/** The first is as given, and the others are still to come. */
const hints = (state: PartnerHint["state"], body: string | null = null) =>
  [1, 2, 3, 4].map((number) => ({
    number,
    opens_on: "2027-01-11",
    state: number === 1 ? state : ("locked" as const),
    body: number === 1 ? body : null,
  }));

const fact = (name: string) => screen.getByText(name).nextSibling?.textContent;

test("before the reveal, what is secret says when it opens", () => {
  render(<Profile partner={secret} several={false} />);
  expect(screen.getByRole("heading", { name: "เจ้าหญิงเทปยืด" })).toBeVisible();
  expect(screen.getByText("คู่ของคุณ")).toBeVisible();
  for (const name of ["ฝ่าย", "คณะ", "ชั้นปี", "ภาค"])
    expect(fact(name)).toBe("เปิดวันเฉลย");
  expect(fact("ชื่อเล่น")).toBe("เปิดวันเฉลย");
  expect(screen.queryByText("ชื่อจริง")).toBeNull();
  expect(screen.queryByText("วันเกิด")).toBeNull();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
});

test("the day of the reveal is the day in Bangkok", () => {
  render(
    <Profile
      partner={{ ...secret, reveal_at: "2027-02-13T18:00:00+00:00" }}
      several
    />,
  );
  expect(fact("ชื่อเล่น")).toBe("เปิดวันเฉลย 14 กุมภาพันธ์");
  expect(screen.getByText("Buddy ของคุณ")).toBeVisible();
});

test("after the reveal the names are there, and what is missing does not look locked", () => {
  render(<Profile partner={revealed} several={false} />);
  expect(fact("ชื่อเล่น")).toBe("จูน");
  expect(fact("ชื่อจริง")).toBe("ชื่อ จริง");
  expect(fact("ฝ่าย")).toBe("Workshop");
  expect(fact("คณะ")).toBe("ยังไม่มีข้อมูล");
  expect(screen.queryByText(/เปิด/)).toBeNull();
});

test("what the partner has not written says so", () => {
  render(
    <Profile
      partner={{ ...secret, favorite_foods: null }}
      several={false}
      hints={hints("empty")}
    />,
  );
  expect(screen.getByText("คู่ยังไม่ได้เขียน")).toBeVisible();
  expect(screen.getByText(/คู่ยังไม่ได้บอก/)).toBeVisible();
});

test("the last hint leads to all of them, and a new one stays closed", () => {
  const { rerender } = render(
    <Profile
      partner={secret}
      several={false}
      hints={hints("read", "แมวเยอะที่สุด")}
    />,
  );
  expect(screen.getByRole("link", { name: /แมวเยอะที่สุด/ })).toHaveAttribute(
    "href",
    "/buddy/partner/hints?as=budder",
  );
  rerender(<Profile partner={secret} several={false} hints={hints("new")} />);
  expect(screen.getByRole("link", { name: /ยังไม่ได้เปิด/ })).toBeVisible();
});

test("a partner who never came goes by their nickname after the reveal", () => {
  render(<Profile partner={{ ...revealed, alias: null }} several={false} />);
  expect(screen.getByRole("heading", { name: "จูน" })).toBeVisible();
});

test("a birthday and a wish are shown once HR allows it", () => {
  render(
    <Profile
      partner={{ ...revealed, birthday: "02-29", expectation: "เพื่อนกินข้าว" }}
      several={false}
    />,
  );
  expect(fact("วันเกิด")).toBe("29 กุมภาพันธ์");
  expect(screen.getByText("เพื่อนกินข้าว")).toBeVisible();
});

test("the buttons lead to the chat of this pair and to the letters", () => {
  render(<Profile partner={secret} several={false} />);
  expect(screen.getByRole("link", { name: "ทักแชท" })).toHaveAttribute(
    "href",
    `/buddy/messages?chat=${secret.pair_id}`,
  );
  expect(screen.getByRole("link", { name: "เขียนจดหมาย" })).toHaveAttribute(
    "href",
    "/buddy/messages/letters",
  );
});

test("without a partner there is something to do while waiting", () => {
  render(<NoPartner me={me} />);
  expect(screen.getByRole("link", { name: "เขียนสมุดเฟรนด์ชิพ" })).toHaveAttribute(
    "href",
    "/buddy/setup?next=%2Fbuddy%2Fpartner",
  );
  expect(screen.getByText("ติดต่อ HR")).toBeVisible();
});

test("a partner who has not come yet can get a letter", () => {
  render(<NotJoined me={me} chat={secret.pair_id} />);
  expect(screen.getByRole("link", { name: /เขียนจดหมายทิ้งไว้/ })).toBeVisible();
});

test("a pair that is over does not say who left or why", () => {
  const { container } = render(<PairOver me={me} chat={secret.pair_id} />);
  expect(container).not.toHaveTextContent(/ออกจาก|ลาออก|เกิดจาก|ถูกปิด/);
  expect(screen.getByRole("link", { name: "อ่านแชทเก่า" })).toHaveAttribute(
    "href",
    `/buddy/messages?chat=${secret.pair_id}`,
  );
});
