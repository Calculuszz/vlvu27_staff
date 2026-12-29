import { z } from "zod";

export const MAX_CAPTION = 100;
/** Next to a clip in the chat. Longer thoughts go in a message of their own. */
export const MAX_NOTE = 200;

const caption = z.string().trim().min(1).max(MAX_CAPTION);
/** The number of the video on TikTok. */
const video = z.string().regex(/^\d{10,20}$/);

export const clip = z
  .object({ id: z.guid(), video_id: video, caption: z.string() })
  .transform(({ video_id, ...rest }) => ({ ...rest, video: video_id }));

export type Clip = z.infer<typeof clip>;

export const adminClip = z
  .object({
    id: z.guid(),
    video_id: video,
    caption: z.string(),
    hidden: z.boolean(),
    /** When TikTok last told someone that the video is gone. */
    failed_at: z.string().nullable(),
  })
  .transform(({ video_id, failed_at, ...rest }) => ({
    ...rest,
    video: video_id,
    failed: failed_at !== null,
  }));

export type AdminClip = z.infer<typeof adminClip>;

/** Mirrors the checks in the save_clip database function. */
export const clipInput = z.object({ id: z.guid(), video, caption });

export type ClipInput = z.infer<typeof clipInput>;
