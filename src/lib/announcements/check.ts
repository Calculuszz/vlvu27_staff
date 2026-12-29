import { bangkokDay } from "@/lib/support/days";
import type { AnnouncementInput } from "./schema";
import { startOf } from "./when";

type Fields = Pick<
  AnnouncementInput,
  "kind" | "title" | "body" | "day" | "clock" | "place"
>;
type Problems = Partial<
  Record<"title" | "day" | "clock" | "place" | "body", string>
>;

/**
 * What keeps an announcement from being published, in the order of the form.
 * `live` is the version that Staff see now: an event that already took place can
 * still be corrected, as long as it stays at the same time.
 */
export function problemsOf(fields: Fields, now: Date, live?: Fields) {
  const { kind, title, body, day, clock, place } = fields;
  const problems: Problems = {};
  if (kind === "news") {
    if (!title.trim()) problems.title = "ใส่หัวข้อข่าว";
    if (!body.trim()) problems.body = "ใส่รายละเอียดข่าว";
    return problems;
  }

  if (!title.trim()) problems.title = "ใส่ชื่อกิจกรรม";
  const moved = !live || live.day !== day || live.clock !== clock;
  const today = bangkokDay(now);
  if (!day) problems.day = "เลือกวันที่";
  else if (moved && day < today) problems.day = "วันที่นี้ผ่านไปแล้ว ตรวจปีอีกครั้ง";
  if (!clock) problems.clock = "ใส่เวลา";
  else if (day === today && moved && new Date(startOf(day, clock)) <= now)
    problems.clock = "เวลานี้ผ่านไปแล้ว";
  if (!place.trim()) problems.place = "ใส่สถานที่";
  return problems;
}
