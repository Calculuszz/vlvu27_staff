import { z } from "zod";
import { reason } from "@/lib/reports";

export const MAX_MESSAGE = 1000;
export const MAX_DETAILS = 300;

export const chat = z.object({
  /** The ID of the pair. */
  id: z.guid(),
  my_role: z.enum(["buddy", "budder"]),
  /** Empty when the partner has not chosen one yet. */
  partner_alias: z.string().nullable(),
  /**
   * `ended`: an admin ended the pair. `left`: the partner was turned off. Both
   * can still be read.
   */
  state: z.enum(["open", "ended", "left"]),
});

export type Chat = z.infer<typeof chat>;

export const message = z.object({
  id: z.guid(),
  /** Empty unless the status is `shown`. */
  body: z.string().nullable(),
  sent_at: z.string(),
  is_mine: z.boolean(),
  /** `reported` is only for the one who reported it, until an admin decides. */
  status: z.enum(["shown", "reported", "hidden"]),
  /** Of Vid Love Tok. The words can be empty next to one. */
  clip_id: z.guid().nullable().default(null),
  /** Empty when the clip was hidden since. */
  clip_caption: z.string().nullable().default(null),
});

export type Message = z.infer<typeof message>;

/** A message in words, for where its clip is not shown. */
export const wordsOf = ({ body, clip_id, clip_caption }: Message) =>
  [body, clip_id && (clip_caption ? `คลิป ${clip_caption}` : "คลิปที่ดูไม่ได้แล้ว")]
    .filter(Boolean)
    .join(" ");

/** Mirrors the checks in the send_message database function. */
export const newMessage = z
  .object({
    chat: z.guid(),
    /** Made up by the browser. Sending again uses the same one. */
    id: z.uuid(),
    body: z.string().trim().max(MAX_MESSAGE),
    clip: z.guid().optional(),
  })
  .refine(({ body, clip }) => body || clip);

export type NewMessage = z.infer<typeof newMessage>;

export const messageReport = z.object({
  id: z.guid(),
  reason,
  details: z.string().trim().max(MAX_DETAILS).optional(),
});

export type MessageReport = z.infer<typeof messageReport>;

/** What the page calls the partner. Never their real name. */
export const partnerName = ({ partner_alias, my_role }: Chat) =>
  partner_alias ?? partnerRole(my_role);

export const partnerRole = (my_role: Chat["my_role"]) =>
  my_role === "buddy" ? "Budder ของคุณ" : "Buddy ของคุณ";
