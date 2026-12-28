import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { MoodCheckCard } from "./mood-check/card";
import CareHome from "./page";

vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("@/lib/surveys/mood-check", () => ({
  getCurrentSurvey: () => new Promise(() => {}),
}));

const survey = {
  id: "1",
  status: "open" as const,
  questions: [],
  answered: false,
  remind: false,
  weekday: "วันศุกร์",
  closes: "วันศุกร์ที่ 8 ม.ค. 18.00 น.",
  nextOpens: "9 ม.ค.",
};
const checkIn = () => screen.queryByRole("link", { name: "เช็กอินรอบนี้" });

test("shows what the page is for, its menu and the hotline while loading", () => {
  render(<CareHome />);
  expect(screen.getByText(/ไม่จำเป็นต้องเป็นเรื่องงาน/)).toBeInTheDocument();
  expect(screen.getByText(/ไม่ใช่เครื่องมือวินิจฉัยโรค/)).toBeInTheDocument();
  expect(screen.getByText(/ไม่ใช่ช่องทางฉุกเฉิน/)).toBeInTheDocument();
  expect(checkIn()).toHaveAttribute("href", "/care/mood-check");
  expect(screen.getByRole("link", { name: /ขอคุยกับ HR/ })).toHaveAttribute(
    "href",
    "/care/support",
  );
  expect(screen.getByRole("link", { name: /ความเห็นนิรนาม/ })).toHaveAttribute(
    "href",
    "/care/feedback",
  );
  expect(screen.getByRole("link", { name: /ขอบคุณกัน/ })).toHaveAttribute(
    "href",
    "/care/thanks",
  );
  expect(
    screen.getByRole("link", { name: /You Said, We Did/ }),
  ).toHaveAttribute("href", "/care/changes");
  expect(screen.getByRole("link", { name: /1323/ })).toHaveAttribute(
    "href",
    "tel:1323",
  );
});

test("offers an open round until it is answered", () => {
  const { rerender } = render(<MoodCheckCard survey={survey} />);
  expect(screen.getByText(`ปิดรับ${survey.closes}`)).toBeInTheDocument();
  expect(checkIn()).toBeInTheDocument();

  rerender(<MoodCheckCard survey={{ ...survey, answered: true }} />);
  expect(screen.getByText(/รอบนี้ตอบแล้ว/)).toBeInTheDocument();
  expect(checkIn()).not.toBeInTheDocument();
});

test("does not offer a round that is closed or has not started", () => {
  const { rerender } = render(
    <MoodCheckCard survey={{ ...survey, status: "closed" }} />,
  );
  expect(screen.getByText("รอบนี้ปิดแล้ว")).toBeInTheDocument();
  expect(checkIn()).not.toBeInTheDocument();

  rerender(<MoodCheckCard survey={null} />);
  expect(screen.getByText("รอบแรกยังไม่เริ่ม")).toBeInTheDocument();
  expect(checkIn()).not.toBeInTheDocument();
});
