import { z } from "zod";

export const MAX_TITLE = 80;
export const MAX_DETAILS = 1000;

export const missionKinds = ["weekly", "special"] as const;
export type MissionKind = (typeof missionKinds)[number];

/** What a pair gets once both of them have confirmed. */
export const points = { weekly: 10, streak: 5, special: 20 };

/**
 * What the form holds, with a message for each mistake. The table
 * private.missions has the same limits.
 */
export const missionInput = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "ใส่ชื่อภารกิจ")
      .max(MAX_TITLE, `ชื่อยาวได้ไม่เกิน ${MAX_TITLE} ตัวอักษร`),
    details: z
      .string()
      .trim()
      .min(1, "ใส่วิธีทำ")
      .max(MAX_DETAILS, `วิธีทำยาวได้ไม่เกิน ${MAX_DETAILS} ตัวอักษร`),
    kind: z.enum(missionKinds),
    /** Text, because the box can be empty. A special mission ignores it. */
    weekNo: z.string().trim(),
    startsOn: z.iso.date("เลือกวันเริ่ม"),
    endsOn: z.iso.date("เลือกวันสิ้นสุด"),
  })
  .refine(
    ({ kind, weekNo }) => kind === "special" || /^[1-9]\d?$/.test(weekNo),
    {
      path: ["weekNo"],
      message: "ใส่เลขสัปดาห์ 1 ถึง 99",
      // Also when something else is wrong, to show every mistake at once.
      when: () => true,
    },
  )
  .refine(({ startsOn, endsOn }) => endsOn >= startsOn, {
    path: ["endsOn"],
    message: "วันสิ้นสุดต้องไม่มาก่อนวันเริ่ม",
    when: ({ value }) => {
      const dates = value as { startsOn?: string; endsOn?: string };
      return Boolean(dates.startsOn && dates.endsOn);
    },
  });
export type MissionInput = z.infer<typeof missionInput>;

export const missionStatuses = [
  "open",
  "scheduled",
  "draft",
  "closed",
] as const;
export type MissionStatus = (typeof missionStatuses)[number];

export type Mission = MissionInput & {
  id: string;
  status: MissionStatus;
  /** Someone has confirmed it, so its kind and week can no longer change. */
  confirmed: boolean;
};
