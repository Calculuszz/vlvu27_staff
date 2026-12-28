import { z } from "zod";

/** What the main system admin types before anything is deleted. */
export const confirmWord = "ลบข้อมูล";

export const itemKind = z.enum([
  "participants",
  "requests",
  "leftovers",
  "project",
]);

/** Names one set of data. Mirrors private.deletion_items in the database. */
export const deletionTarget = z.object({
  kind: itemKind,
  ref: z.string().min(1).max(40),
});

export type DeletionTarget = z.infer<typeof deletionTarget>;
