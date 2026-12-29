import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { usePathname } from "next/navigation";
import { beforeEach, expect, test, vi } from "vitest";
import { AdminMenu, AdminTabs } from "./admin-nav";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));

beforeEach(() => {
  vi.mocked(usePathname).mockReturnValue("/buddy/admin/missions/123");
});

const showMenu = (counts: Record<string, number> = {}) =>
  act(async () => render(<AdminMenu counts={Promise.resolve(counts)} />));

const names = (label: string) =>
  within(screen.getByRole("navigation", { name: label, hidden: true }))
    .getAllByRole("link", { hidden: true })
    .map((link) => link.textContent);

test("the menu has five sections and marks the one that is open", async () => {
  await showMenu();
  expect(names("เมนูผู้ดูแล")).toEqual([
    "หน้าแรก",
    "กล่องข้อความ",
    "Buddy&Budder",
    "Mental Health",
    "สิทธิ์และข้อมูล",
    "กลับไปหน้า Staff",
  ]);
  expect(
    screen.getByRole("link", { current: true, hidden: true }),
  ).toHaveTextContent("Buddy&Budder");
});

test("the first page is only open at its own address", async () => {
  vi.mocked(usePathname).mockReturnValue("/admin/roles");
  await showMenu();
  expect(
    screen.getByRole("link", { current: true, hidden: true }),
  ).toHaveTextContent("สิทธิ์และข้อมูล");
});

test("a section shows what waits on all of its pages", async () => {
  await showMenu({ "/buddy/admin/reports": 2, "/care/admin/feedback": 3 });
  expect(names("เมนูผู้ดูแล")).toContain("กล่องข้อความรอจัดการ 5");
});

test("the button on a phone opens and closes the menu", async () => {
  await showMenu();
  const button = screen.getByRole("button", { name: "เมนู" });
  expect(button).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "false");
});

test("the tabs are the pages of the section", () => {
  render(<AdminTabs />);
  expect(names("Buddy&Budder")).toEqual([
    "คู่",
    "ภารกิจ",
    "การเข้าร่วม",
    "ประกาศ",
    "Vid Love Tok",
  ]);
  expect(screen.getByRole("link", { current: "page" })).toHaveTextContent(
    "ภารกิจ",
  );
});

test.each([
  ["/care/admin/thanks", "กล่องข้อความ", "คำขอคุยกับ HR", "support"],
  ["/admin/roles", "สิทธิ์และข้อมูล", "ลบข้อมูล", "deletion"],
] as const)(
  "at %s only the people with the duty see its tab",
  (path, section, name, duty) => {
    vi.mocked(usePathname).mockReturnValue(path);
    const { rerender } = render(<AdminTabs />);
    expect(names(section)).not.toContain(name);
    rerender(<AdminTabs duties={[duty]} />);
    expect(names(section)).toContain(name);
  },
);

test("the first page has no tabs", () => {
  vi.mocked(usePathname).mockReturnValue("/admin");
  const { container } = render(<AdminTabs />);
  expect(container).toBeEmptyDOMElement();
});
