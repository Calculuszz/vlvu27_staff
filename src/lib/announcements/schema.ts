import { z } from "zod";

export const MAX_TITLE = 100;
export const MAX_BODY = 2000;
export const MAX_PLACE = 200;
export const MAX_REASON = 500;

const text = (max: number) => z.string().trim().max(max);
const kind = z.enum(["news", "event"]);

/**
 * Mirrors the checks in the save_announcement database function, except for
 * what is missing before it can be published: see check.ts.
 */
export const announcementInput = z.object({
  id: z.guid(),
  kind,
  title: text(MAX_TITLE),
  body: text(MAX_BODY),
  /** The day and the clock in Thailand. Only events have these and a place. */
  day: z.iso.date().nullable(),
  clock: z.iso.time({ precision: -1 }).nullable(),
  place: text(MAX_PLACE),
  /** The name of a file in the announcement-images bucket. */
  picture: z
    .string()
    .regex(/^[0-9a-f-]{36}\.jpg$/)
    .nullable(),
});

export type AnnouncementInput = z.infer<typeof announcementInput>;

/** What admins see, drafts included. */
export const adminAnnouncement = announcementInput.extend({
  published: z.boolean(),
  cancelled: z.boolean(),
});

export type AdminAnnouncement = z.infer<typeof adminAnnouncement>;

const time = z.iso.datetime({ offset: true });

/** What Staff see. */
export const announcement = z.object({
  id: z.guid(),
  kind,
  title: z.string(),
  body: z.string(),
  starts_at: time.nullable(),
  previous_starts_at: time.nullable(),
  place: z.string(),
  previous_place: z.string().nullable(),
  picture: z.string().nullable(),
  /** When the time or the place last changed. */
  changed_at: time.nullable(),
  cancelled: z.boolean(),
  cancel_reason: z.string().nullable(),
  /** An event that is not over yet. It counts until the end of its day. */
  upcoming: z.boolean(),
  /** When it was published, changed or cancelled, whichever came last. */
  news_at: time,
});

export type Announcement = z.infer<typeof announcement>;
