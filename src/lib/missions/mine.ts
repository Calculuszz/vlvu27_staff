import { z } from "zod";
import { missionKinds } from "./schema";

export const myMission = z
  .object({
    id: z.guid(),
    title: z.string(),
    details: z.string(),
    kind: z.enum(missionKinds),
    week_no: z.number().nullable(),
    starts_on: z.string(),
    ends_on: z.string(),
    status: z.enum(["open", "closed"]),
    confirmed_by_me: z.boolean(),
    confirmed_by_partner: z.boolean(),
    done: z.boolean(),
    points: z.number(),
    streak_points: z.number(),
  })
  .transform((row) => ({
    id: row.id,
    title: row.title,
    details: row.details,
    kind: row.kind,
    weekNo: row.week_no,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    open: row.status === "open",
    byMe: row.confirmed_by_me,
    byPartner: row.confirmed_by_partner,
    done: row.done,
    /** What it gives, done or not, without what the streak adds. */
    points: row.points,
    streakPoints: row.streak_points,
  }));
/** A mission as the two of a pair see it. */
export type MyMission = z.infer<typeof myMission>;

export const nextMission = z
  .object({ week_no: z.number(), starts_on: z.string() })
  .transform(({ week_no, starts_on }) => ({
    weekNo: week_no,
    startsOn: starts_on,
  }));
export type NextMission = z.infer<typeof nextMission>;

/** Mirrors the arguments of confirm_mission and unconfirm_mission. */
export const confirmation = z.object({
  mission: z.guid(),
  /** The ID of the pair. */
  chat: z.guid(),
});
export type Confirmation = z.infer<typeof confirmation>;

/**
 * Where a mission stands. Every part of the page that differs asks this, and
 * nothing else.
 *
 * - `todo`: neither has confirmed
 * - `my-turn`: only the partner has
 * - `waiting`: only the visitor has
 * - `done`: both have
 * - `missed`: it closed before both had
 * - `unpaired`: there is nobody to do it with yet
 */
export function missionState(
  { open, byMe, byPartner, done }: MyMission,
  paired: boolean,
) {
  if (done) return "done";
  if (!open) return "missed";
  if (!paired) return "unpaired";
  if (byMe) return "waiting";
  return byPartner ? "my-turn" : "todo";
}
export type MissionState = ReturnType<typeof missionState>;

/** In the address, instead of an ID: whatever comes after a missed mission. */
export const NEXT = "next";

/**
 * The mission to show large: the one that was asked for, or this week's. Between
 * two weeks it is the last one if the pair missed it, or else none.
 */
export function mainMission(missions: MyMission[], wanted?: string) {
  const weekly = missions.filter(({ kind }) => kind === "weekly");
  const thisWeek = weekly.find(({ open }) => open);
  const asked = missions.find(({ id }) => id === wanted);
  if (asked ?? thisWeek) return asked ?? thisWeek;
  // The closed ones come latest first.
  const last = weekly[0];
  return wanted !== NEXT && last && !last.done ? last : undefined;
}

/** Each line is a step. Numbers that the admin typed are left out. */
export const stepsOf = (details: string) =>
  details
    .split("\n")
    .map((line) => line.trim().replace(/^\d{1,2}[.)]\s+/, ""))
    .filter(Boolean);

export function missionsHref(to: { chat?: string; mission?: string }) {
  const query = new URLSearchParams(
    Object.entries(to).filter(([, value]) => value),
  );
  return `/buddy/missions${query.size ? `?${query}` : ""}` as const;
}
