import { z } from "zod";
import { missionKinds } from "./schema";

export const progressRow = z
  .object({
    kind: z.enum(missionKinds),
    week_no: z.number().nullable(),
    is_open: z.boolean(),
    done: z.boolean(),
    points: z.number(),
    total: z.number(),
  })
  .transform(({ week_no, is_open, ...row }) => ({
    ...row,
    weekNo: week_no,
    open: is_open,
  }));
/** A mission that has begun, with what the pair got for it and had by then. */
export type ProgressRow = z.infer<typeof progressRow>;

/** What the page shows about the rows, which come earliest first. */
export function progressOf(rows: ProgressRow[]) {
  const weeks = rows
    .flatMap(({ kind, weekNo, done, open, points }) =>
      kind === "weekly" && weekNo !== null
        ? [
            {
              weekNo,
              points,
              state: done
                ? ("done" as const)
                : open
                  ? ("open" as const)
                  : ("missed" as const),
            },
          ]
        : [],
    )
    .toSorted((a, b) => a.weekNo - b.weekNo);

  // Back from the latest week. One that can still be done breaks nothing yet.
  let streak = 0;
  let next: number | undefined;
  for (const { weekNo, state } of weeks.toReversed()) {
    if (state === "open" && streak === 0) continue;
    if (state !== "done" || (next && weekNo !== next - 1)) break;
    streak += 1;
    next = weekNo;
  }

  const specials = rows.filter(({ kind, done }) => kind === "special" && done);
  return {
    weeks,
    streak,
    total: rows.at(-1)?.total ?? 0,
    specials: {
      count: specials.length,
      points: specials.reduce((sum, { points }) => sum + points, 0),
    },
  };
}
export type Week = ReturnType<typeof progressOf>["weeks"][number];
