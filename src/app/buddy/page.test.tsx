import { render, screen, within } from "@testing-library/react";
import { prerender } from "react-dom/static";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getAnnouncements } from "@/lib/announcements/data";
import type { Announcement } from "@/lib/announcements/schema";
import { listClips } from "@/lib/clips/data";
import { getLeaderboard } from "@/lib/leaderboard/data";
import { listLetters } from "@/lib/letters/data";
import type { Envelope } from "@/lib/letters/schema";
import { getNextMission, listMyMissions } from "@/lib/missions/data";
import type { MyMission } from "@/lib/missions/mine";
import { listPartners } from "@/lib/partner/data";
import type { PartnerProfile } from "@/lib/partner/schema";
import BuddyHomePage, { Home } from "./page";

vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  usePathname: () => "/buddy",
}));
vi.mock("@/lib/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("@/lib/buddy-profile/data", () => ({
  getMyAlias: async () => "นักซิ่งสะพานลอย",
  getMyBuddyProfile: async () => null,
}));
vi.mock("@/lib/staff/me", () => ({ getMe: async () => ({ account: "me" }) }));
vi.mock("@/lib/partner/data", () => ({ listPartners: vi.fn() }));
vi.mock("@/lib/missions/data", () => ({
  listMyMissions: vi.fn(),
  getNextMission: vi.fn(),
}));
vi.mock("@/lib/leaderboard/data", () => ({ getLeaderboard: vi.fn() }));
vi.mock("@/lib/clips/data", () => ({ listClips: vi.fn() }));
vi.mock("@/lib/letters/data", () => ({ listLetters: vi.fn() }));
vi.mock("@/lib/announcements/data", () => ({ getAnnouncements: vi.fn() }));
vi.mock("./admin/reports/reminder", () => ({
  ReportReminder: async () => "reminder",
}));

const chat = "00000000-0000-4000-8000-000000000001";
const partner: PartnerProfile = {
  pair_id: chat,
  my_role: "budder",
  state: "ready",
  alias: "เจ้าหญิงเทปยืด",
  hint: null,
  favorite_foods: null,
  photo: null,
  department: null,
  faculty: null,
  year: null,
  major: null,
  nickname: null,
  full_name: null,
  expectation: null,
  birthday: null,
  locked: [],
  reveal_at: null,
};
const notJoined: PartnerProfile = {
  ...partner,
  pair_id: "00000000-0000-4000-8000-000000000002",
  my_role: "buddy",
  state: "not_joined",
  alias: null,
};
const mission: MyMission = {
  id: "20000000-0000-4000-8000-000000000003",
  title: "กินข้าวด้วยกันหนึ่งมื้อ",
  details: "",
  kind: "weekly",
  weekNo: 3,
  startsOn: "2027-01-11",
  endsOn: "2027-01-17",
  open: true,
  byMe: false,
  byPartner: true,
  done: false,
  points: 10,
  streakPoints: 0,
};
const news = {
  id: "00000000-0000-4000-8000-000000000003",
  title: "ภารกิจสัปดาห์ใหม่มาแล้ว",
  news_at: "2027-01-10T02:00:00+00:00",
  cancelled: false,
  upcoming: false,
} as Announcement;

beforeEach(() => {
  document.body.innerHTML = "";
  vi.mocked(listPartners).mockResolvedValue([partner]);
  vi.mocked(listMyMissions).mockResolvedValue([mission]);
  vi.mocked(getNextMission).mockResolvedValue({
    weekNo: 4,
    startsOn: "2027-01-18",
  });
  vi.mocked(getAnnouncements).mockResolvedValue([news]);
  vi.mocked(listLetters).mockResolvedValue([]);
  vi.mocked(listClips).mockResolvedValue([
    { id: chat, video: "7000000000000000001", caption: "ตลกมาก" },
  ]);
  const row = {
    buddy_alias: "a",
    budder_alias: "b",
    published_at: "2027-01-13T12:00:00+00:00",
  };
  vi.mocked(getLeaderboard).mockResolvedValue([
    { ...row, rank: 1, score: 40, my_role: "buddy" },
    { ...row, rank: 4, score: 25, my_role: "budder" },
  ]);
});
afterEach(() => vi.clearAllMocks());

/** Only the server runs async components, so this puts its HTML on the page. */
async function open(as?: string) {
  const page = await Home({ searchParams: Promise.resolve({ as }) });
  const { prelude } = await prerender(page, {
    // Keeps a part that was slow in its place, instead of moving it by script.
    progressiveChunkSize: Infinity,
  });
  document.body.innerHTML = await new Response(prelude).text();
}

const link = (name: RegExp) => screen.getByRole("link", { name });

test("shows the partner, the mission, the ways on and the latest news", async () => {
  await open();
  expect(link(/ดูโปรไฟล์คู่/)).toHaveTextContent("เจ้าหญิงเทปยืด");
  expect(link(/ดูโปรไฟล์คู่/)).toHaveAttribute("href", "/buddy/partner?as=budder");
  const paper = within(screen.getByRole("region", { name: "ภารกิจ" }));
  expect(paper.getByRole("heading")).toHaveTextContent(mission.title);
  expect(paper.getByText("ภารกิจสัปดาห์นี้ ถึง 17 ม.ค.")).toBeVisible();
  expect(paper.getByText("รอคุณยืนยัน")).toBeVisible();
  expect(paper.getByText("ยืนยันแล้ว")).toBeVisible();
  expect(link(/^จดหมายลับ/)).toHaveAttribute("href", "/buddy/messages/letters");
  expect(link(/^แชทกับคู่/)).toHaveAttribute(
    "href",
    `/buddy/messages?chat=${chat}`,
  );
  expect(link(/ประกาศล่าสุด/)).toHaveTextContent(news.title);
  expect(screen.getByText(/^สัปดาห์ 3/)).toHaveTextContent("คุณยังไม่ยืนยัน");
  expect(screen.getByText(/^สัปดาห์ 4/)).toHaveTextContent("ยังไม่เปิด");
});

test("a partner without an alias goes by their nickname after the reveal", async () => {
  vi.mocked(listPartners).mockResolvedValue([
    { ...partner, alias: null, nickname: "จูน" },
  ]);
  await open();
  expect(link(/ดูโปรไฟล์คู่/)).toHaveTextContent(/^น.*จจูน.*จูน/);
  vi.mocked(listPartners).mockResolvedValue([{ ...partner, alias: null }]);
  await open();
  expect(link(/ดูโปรไฟล์คู่/)).toHaveTextContent("Buddy ของคุณ");
});

test("says how many letters were not opened yet", async () => {
  const letter = { is_open: false, status: "shown" } as Envelope;
  vi.mocked(listLetters).mockResolvedValue([
    letter,
    { ...letter, is_open: true },
    // Sent by the visitor, who is not told whether it was opened.
    { ...letter, is_open: null },
    { ...letter, status: "reported" },
  ]);
  await open();
  expect(link(/^จดหมายลับ/)).toHaveTextContent("มาใหม่ 1 ฉบับ ยังไม่ได้เปิด");
});

test("shows the rank of this pair, and says so before there is one", async () => {
  await open();
  expect(link(/^อันดับ 4/)).toHaveTextContent("คู่ของคุณมี 25 คะแนน");
  expect(link(/^อันดับ 4/)).toHaveAttribute(
    "href",
    `/buddy/leaderboard?chat=${chat}`,
  );
  vi.mocked(getLeaderboard).mockResolvedValue([]);
  await open();
  expect(link(/^อันดับ *ยังไม่มีอันดับ/)).toBeVisible();
});

test("without a partner it says what HR does and what to do meanwhile", async () => {
  vi.mocked(listPartners).mockResolvedValue([]);
  await open();
  expect(screen.getByRole("heading")).toHaveTextContent("ยังไม่มีคู่ของคุณ");
  expect(link(/เขียนสมุดเฟรนด์ชิพ/)).toHaveAttribute(
    "href",
    "/buddy/setup?next=%2Fbuddy%2Fpartner",
  );
  // An admin may have no partner either.
  expect(screen.getByText("reminder")).toBeVisible();
});

test("a partner who never came gets a letter", async () => {
  vi.mocked(listPartners).mockResolvedValue([notJoined]);
  await open();
  expect(link(/เขียนจดหมายทิ้งไว้/)).toHaveAttribute(
    "href",
    `/buddy/messages/letters/new?chat=${notJoined.pair_id}`,
  );
});

test("the partner who is there comes first, with a way to the other", async () => {
  vi.mocked(listPartners).mockResolvedValue([notJoined, partner]);
  await open();
  expect(link(/ดูโปรไฟล์คู่/)).toHaveTextContent("Buddy ของคุณ");
  expect(link(/^ดู Budder/)).toHaveAttribute("href", "/buddy?as=buddy");
  await open("buddy");
  expect(screen.getByRole("heading")).toHaveTextContent("คู่ของคุณยังไม่มา");
  expect(link(/^ดู Buddy/)).toHaveAttribute("href", "/buddy?as=budder");
});

test("without a mission it says when the next one comes, or to chat", async () => {
  vi.mocked(listMyMissions).mockResolvedValue([]);
  await open();
  expect(screen.getByText("ภารกิจใหม่มาวันจันทร์")).toBeVisible();
  expect(link(/ไปคุยกับคู่ก่อน/)).toHaveAttribute(
    "href",
    `/buddy/messages?chat=${chat}`,
  );
  expect(screen.queryByText("เทปของคู่คุณ")).toBeNull();
  vi.mocked(getNextMission).mockResolvedValue(undefined);
  await open();
  expect(screen.getByText("ยังไม่มีภารกิจใหม่")).toBeVisible();
});

test("leads to the clips, once there are any", async () => {
  await open();
  expect(link(/^Vid Love Tok/)).toHaveAttribute(
    "href",
    `/buddy/tok?chat=${chat}`,
  );
  vi.mocked(listClips).mockResolvedValue([]);
  await open();
  expect(screen.queryByText("Vid Love Tok")).toBeNull();
});

test("without news there is no empty box", async () => {
  vi.mocked(getAnnouncements).mockResolvedValue([]);
  await open();
  expect(screen.queryByText(/ประกาศ/)).toBeNull();
});

test("a part that fails leaves the others", async () => {
  vi.mocked(listMyMissions).mockRejectedValue(new Error("down"));
  vi.mocked(getAnnouncements).mockRejectedValue(new Error("down"));
  vi.mocked(listLetters).mockRejectedValue(new Error("down"));
  vi.mocked(getLeaderboard).mockRejectedValue(new Error("down"));
  vi.mocked(listClips).mockRejectedValue(new Error("down"));
  await open();
  expect(link(/ดูโปรไฟล์คู่/)).toHaveTextContent("เจ้าหญิงเทปยืด");
  expect(screen.getByText("ตอนนี้โหลดไม่ได้")).toBeVisible();
  expect(link(/ไปที่ภารกิจ/)).toBeVisible();
  expect(link(/^แชทกับคู่/)).toBeVisible();
});

test("when the partners fail it does not say that there is none", async () => {
  vi.mocked(listPartners).mockRejectedValue(new Error("down"));
  await open();
  expect(screen.queryByText("ยังไม่มีคู่ของคุณ")).toBeNull();
  expect(link(/ดูโปรไฟล์คู่/)).toHaveTextContent("ตอนนี้โหลดไม่ได้");
  expect(link(/^แชทกับคู่/)).toBeVisible();
  expect(link(/ประกาศล่าสุด/)).toBeVisible();
});

test("the menu and the ways on can be used while loading", () => {
  vi.mocked(listPartners).mockReturnValue(new Promise(() => {}));
  render(<BuddyHomePage {...({} as PageProps<"/buddy">)} />);
  expect(
    screen.getByRole("navigation", { name: "เมนู Buddy&Budder" }),
  ).toBeVisible();
  expect(link(/ไปที่ภารกิจ/)).toBeVisible();
  expect(link(/^แชทกับคู่/)).toBeVisible();
});
