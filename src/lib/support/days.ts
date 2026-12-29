const dayFormat = new Intl.DateTimeFormat("th-TH", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const clockFormat = new Intl.DateTimeFormat("th-TH", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});
/** Writes dates as "2027-01-11". */
const plainDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Bangkok" });

function parts(date: string) {
  const all = dayFormat.formatToParts(new Date(date));
  return (type: string) => all.find((p) => p.type === type)?.value;
}

/** The day in Thailand, written as "2027-01-11". */
export function bangkokDay(time: string | Date) {
  return plainDay.format(new Date(time));
}

/** "09.12", the clock in Thailand. */
export function clock(time: string) {
  return clockFormat.format(new Date(time)).replace(":", ".");
}

/** "จันทร์ 11 ม.ค." */
export function dayName(date: string) {
  return `${parts(date)("weekday")?.replace(/^วัน/, "")} ${shortDay(date)}`;
}

/** "11 ม.ค." */
export function shortDay(date: string) {
  const part = parts(date);
  return `${part("day")} ${part("month")}`;
}

/** The Monday to Sunday around a day: "28 ธ.ค. – 3 ม.ค." */
export function weekOf(date: string) {
  const day = new Date(date);
  const edge = (weekday: number) => {
    const at = new Date(day);
    at.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7) + weekday);
    return shortDay(at.toISOString());
  };
  return `${edge(0)} – ${edge(6)}`;
}

/** Today in Thailand: "2027-01-11" */
export function today() {
  return bangkokDay(new Date());
}

/** "วันนี้ 09.12 น." or "11 ม.ค. 09.12 น." */
export function moment(time: string) {
  const day = bangkokDay(time);
  return `${day === today() ? "วันนี้" : shortDay(day)} ${clock(time)} น.`;
}
