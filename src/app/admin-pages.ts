/** The menus of the admin pages. `/admin` shows all three. */
export const buddyAdmin = {
  label: "Buddy–Budder",
  base: "/buddy/admin",
  pages: [
    { segment: "pairs", name: "คู่" },
    { segment: "missions", name: "ภารกิจ" },
    { segment: "participation", name: "การเข้าร่วม" },
    { segment: "reports", name: "ข้อความที่ถูกรายงาน" },
    { segment: "announcements", name: "ประกาศ" },
    { segment: "clips", name: "Vid Love Tok" },
    { segment: "staff", name: "รายชื่อ Staff" },
  ],
};

export const careAdmin = {
  label: "Mental Health",
  base: "/care/admin",
  pages: [
    { segment: "surveys", name: "แบบสอบถาม" },
    { segment: "results", name: "ผลสรุป" },
    { segment: "feedback", name: "ความเห็นนิรนาม" },
    { segment: "support", name: "คำขอคุยกับ HR" },
    { segment: "data-questions", name: "คำถามเรื่องข้อมูล" },
    { segment: "thanks", name: "คำขอบคุณ" },
    { segment: "changes", name: "You Said, We Did" },
  ],
};

export const systemAdmin = {
  label: "ระบบ",
  base: "/admin",
  pages: [
    { segment: "roles", name: "สิทธิ์ผู้ดูแล" },
    { segment: "deletion", name: "ลบข้อมูล" },
  ],
};
