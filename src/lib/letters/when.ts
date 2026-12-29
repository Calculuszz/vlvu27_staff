import { dayOf } from "@/lib/messages/time";

const DAY = 24 * 60 * 60 * 1000;

/** "วันนี้", "เมื่อวาน" or "11 ม.ค.", to follow a verb. */
export function dayName(sentAt: string, now = new Date()) {
  const day = dayOf(sentAt);
  if (day === dayOf(now)) return "วันนี้";
  if (day === dayOf(new Date(now.getTime() - DAY))) return "เมื่อวาน";
  return `วันที่ ${day}`;
}
