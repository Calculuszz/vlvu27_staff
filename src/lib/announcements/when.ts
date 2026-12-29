import { bangkokDay, clock } from "@/lib/support/days";
import type { Announcement } from "./schema";

/** What Staff need to notice after an event was changed. */
export function changesOf(
  event: Pick<
    Announcement,
    "starts_at" | "previous_starts_at" | "place" | "previous_place"
  >,
) {
  const { starts_at: now, previous_starts_at: before } = event;
  const changes = {
    day: Boolean(now && before && bangkokDay(now) !== bangkokDay(before)),
    clock: Boolean(now && before && clock(now) !== clock(before)),
    place:
      Boolean(event.previous_place) && event.previous_place !== event.place,
  };
  const names = [
    { name: "วัน", changed: changes.day },
    { name: "เวลา", changed: changes.clock },
    { name: "สถานที่", changed: changes.place },
  ];
  return {
    ...changes,
    /** "เวลา" or "วันและเวลา", empty when nothing changed. */
    changed: list(names.filter((n) => n.changed).map((n) => n.name)),
    same: list(names.filter((n) => !n.changed).map((n) => n.name)),
  };
}

/** "วัน เวลา และสถานที่" */
export function list(words: string[]) {
  if (words.length < 3) return words.join("และ");
  return `${words.slice(0, -1).join(" ")} และ${words.at(-1)}`;
}

/** The moment an event starts, from the two fields of the form. */
export function startOf(day: string, time: string) {
  return `${day}T${time}:00+07:00`;
}

const calendar = new Intl.DateTimeFormat("th-TH", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "Asia/Bangkok",
});

/** The three lines on a page of a calendar. */
export function calendarPage(time: string) {
  const parts = calendar.formatToParts(new Date(time));
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  return { weekday: part("weekday"), day: part("day"), month: part("month") };
}
