import { z } from "zod";

const ranked = z.object({
  rank: z.number(),
  /** Empty for someone who has not chosen one. */
  buddy_alias: z.string().nullable(),
  budder_alias: z.string().nullable(),
  score: z.number(),
});

/** What publishing now would show. */
export const previewRow = ranked;
export type PreviewRow = z.infer<typeof previewRow>;

export const leaderboardRow = ranked.extend({
  published_at: z.iso.datetime({ offset: true }),
  /** What the visitor is in this pair, or empty when it is not theirs. */
  my_role: z.enum(["buddy", "budder"]).nullable(),
});
export type LeaderboardRow = z.infer<typeof leaderboardRow>;

/** The database adds the visitor's own pairs after these. */
export const TOP = 10;

/** The two of a pair, the buddy first. */
export const names = ({ buddy_alias, budder_alias }: PreviewRow) =>
  [buddy_alias ?? "ยังไม่ตั้งชื่อ", budder_alias ?? "ยังไม่ตั้งชื่อ"] as const;
