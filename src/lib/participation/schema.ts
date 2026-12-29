import { z } from "zod";

const states = z.enum(["joined", "waiting", "left"]);

export const participation = z
  .object({
    id: z.string(),
    buddy: z.string(),
    buddy_department: z.string().nullable(),
    buddy_state: states,
    budder: z.string(),
    budder_department: z.string().nullable(),
    budder_state: states,
    missions_done: z.number(),
    missions_total: z.number(),
    score: z.number(),
    has_talked: z.boolean(),
    is_quiet: z.boolean(),
    last_visit: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    people: [
      {
        name: row.buddy,
        department: row.buddy_department,
        state: row.buddy_state,
      },
      {
        name: row.budder,
        department: row.budder_department,
        state: row.budder_state,
      },
    ],
    done: row.missions_done,
    total: row.missions_total,
    score: row.score,
    talked: row.has_talked,
    /** Nobody confirmed or wrote anything for two weeks. */
    quiet: row.is_quiet,
    /** The day one of the two last used the app: "2027-01-11" */
    lastVisit: row.last_visit,
  }));
export type Participation = z.infer<typeof participation>;

export const weekParticipation = z
  .object({
    week_no: z.number(),
    ends_on: z.string(),
    is_open: z.boolean(),
    pairs: z.number(),
  })
  .transform(({ week_no, ends_on, is_open, pairs }) => ({
    weekNo: week_no,
    endsOn: ends_on,
    open: is_open,
    pairs,
  }));
export type WeekParticipation = z.infer<typeof weekParticipation>;

/** A row of the file. The database decides what it may hold. */
export const exportedPair = z.object({
  buddy: z.string(),
  buddy_department: z.string().nullable(),
  budder: z.string(),
  budder_department: z.string().nullable(),
  signed_in: z.number(),
  missions_done: z.number(),
  missions_total: z.number(),
  score: z.number(),
  last_week: z.number().nullable(),
  has_talked: z.boolean(),
});
export type ExportedPair = z.infer<typeof exportedPair>;

export const filters = {
  all: { name: "ทุกคู่", keeps: () => true },
  never: {
    name: "ยังไม่เคยทำภารกิจสำเร็จ",
    keeps: ({ done }: Participation) => done === 0,
  },
  waiting: {
    name: "ยังเข้าเว็บไม่ครบสองคน",
    keeps: ({ people }: Participation) =>
      people.some(({ state }) => state === "waiting"),
  },
  quiet: {
    name: "ไม่มีความเคลื่อนไหว 2 สัปดาห์",
    keeps: ({ quiet }: Participation) => quiet,
  },
};
export type Filter = keyof typeof filters;

/** "วันนี้", or who is the reason that the pair cannot be complete. */
export function visitText({ people, lastVisit }: Participation, today: string) {
  for (const [state, text] of [
    ["left", "ออกแล้ว"],
    ["waiting", "ยังไม่เคยเข้า"],
  ] as const) {
    const some = people.filter((person) => person.state === state);
    if (some.length > 1) return `${text}ทั้งคู่`;
    if (some[0]) return `${some[0].name}${text}`;
  }
  if (!lastVisit) return "ไม่มีข้อมูล";
  const days = Math.round((Date.parse(today) - Date.parse(lastVisit)) / 864e5);
  if (days <= 0) return "วันนี้";
  return days === 1 ? "เมื่อวาน" : `${days} วันก่อน`;
}
