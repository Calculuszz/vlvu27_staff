import type { Mission, MissionInput } from "./schema";

/** Moves a date such as "2027-01-11" by some days. */
function addDays(date: string, days: number) {
  const day = new Date(date);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/**
 * An empty weekly mission for the next free week: Monday to Sunday, after the
 * last weekly mission and never in the past.
 */
export function nextMission(missions: Mission[], today: string): MissionInput {
  const weekly = missions.filter(({ kind }) => kind === "weekly");
  const from = weekly
    .map(({ endsOn }) => addDays(endsOn, 1))
    .reduce((latest, day) => (day > latest ? day : latest), today);
  const untilMonday = (8 - new Date(from).getUTCDay()) % 7;
  const startsOn = addDays(from, untilMonday);
  const week = Math.max(0, ...weekly.map(({ weekNo }) => Number(weekNo))) + 1;
  return {
    title: "",
    details: "",
    kind: "weekly",
    weekNo: String(week),
    startsOn,
    endsOn: addDays(startsOn, 6),
  };
}
