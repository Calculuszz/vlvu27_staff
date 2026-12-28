import { z } from "zod";

export const MAX_TEXT = 500;

const text = z.string().trim().max(MAX_TEXT);

/** Mirrors the checks in the save_change database function. */
export const changeInput = z
  .object({
    id: z.guid(),
    /** What Staff said, summed up by an admin. */
    heard: text,
    /** What changed because of it. */
    done: text,
    /** Without this it is saved as a draft, which Staff cannot see. */
    publish: z.boolean(),
    /** Nothing in it tells who somebody is. */
    confirmed: z.boolean(),
  })
  .refine(({ heard, done, publish, confirmed }) =>
    publish ? heard && done && confirmed : heard || done,
  );

export type ChangeInput = z.infer<typeof changeInput>;

export const publishedChange = z.object({
  id: z.guid(),
  heard: z.string(),
  done: z.string(),
});

export const changeItem = publishedChange.extend({ published: z.boolean() });

export type ChangeItem = z.infer<typeof changeItem>;
