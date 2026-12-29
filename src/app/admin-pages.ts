/** A page that only the people with a duty can open, whatever their role. */
export type Duty = "support" | "deletion";

type AdminPage = { href: string; name: string; duty?: Duty };

export type SectionId = "home" | "inbox" | "buddy" | "care" | "access";

/** The menu of the admin pages. The pages of a section are its tabs. */
export const adminSections: {
  id: SectionId;
  name: string;
  pages: AdminPage[];
}[] = [
  {
    id: "home",
    name: "หน้าแรก",
    pages: [{ href: "/admin", name: "หน้าแรก" }],
  },
  {
    id: "inbox",
    name: "กล่องข้อความ",
    pages: [
      { href: "/buddy/admin/reports", name: "ถูกรายงาน" },
      { href: "/care/admin/data-questions", name: "คำถามเรื่องข้อมูล" },
      { href: "/care/admin/feedback", name: "ความเห็นนิรนาม" },
      { href: "/care/admin/thanks", name: "คำขอบคุณ" },
      { href: "/care/admin/support", name: "คำขอคุยกับ HR", duty: "support" },
    ],
  },
  {
    id: "buddy",
    name: "Buddy–Budder",
    pages: [
      { href: "/buddy/admin/pairs", name: "คู่" },
      { href: "/buddy/admin/missions", name: "ภารกิจ" },
      { href: "/buddy/admin/participation", name: "การเข้าร่วม" },
      { href: "/buddy/admin/announcements", name: "ประกาศ" },
      { href: "/buddy/admin/clips", name: "Vid Love Tok" },
    ],
  },
  {
    id: "care",
    name: "Mental Health",
    pages: [
      { href: "/care/admin/surveys", name: "แบบสอบถาม" },
      { href: "/care/admin/results", name: "ผลสรุป" },
      { href: "/care/admin/changes", name: "You Said, We Did" },
    ],
  },
  {
    id: "access",
    name: "สิทธิ์และข้อมูล",
    pages: [
      { href: "/admin/roles", name: "สิทธิ์ผู้ดูแล" },
      { href: "/buddy/admin/staff", name: "รายชื่อ Staff" },
      { href: "/admin/deletion", name: "ลบข้อมูล", duty: "deletion" },
    ],
  },
];

/** The page itself, or one under it, such as a single mission. */
export const isAt = (path: string, href: string) =>
  path === href || (href !== "/admin" && path.startsWith(`${href}/`));
