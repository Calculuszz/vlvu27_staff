import { z } from "zod";
import { reason } from "@/lib/reports";
import { bangkokDay, moment, shortDay } from "@/lib/support/days";

export const reportReview = z.object({
  id: z.guid(),
  decision: z.enum(["hidden", "cleared"]),
});

export type ReportReview = z.infer<typeof reportReview>;

/** "วันนี้ 10.20 น.", or only "8 ม.ค." for an earlier day. */
function reportedOn(time: string) {
  const day = bangkokDay(time);
  return day === bangkokDay(new Date()) ? moment(time) : shortDay(day);
}

/** Says nothing about who sent or reported it. */
export const messageReport = z
  .object({
    id: z.guid(),
    kind: z.enum(["chat", "letter"]),
    body: z.string(),
    reason,
    /** In the words of the one who reported it. */
    details: z.string().nullable(),
    reported_at: z.string(),
    status: z.enum(["waiting", "hidden", "cleared"]),
  })
  .transform(({ reported_at, ...report }) => ({
    ...report,
    reported: reportedOn(reported_at),
  }));

export type MessageReport = z.infer<typeof messageReport>;
