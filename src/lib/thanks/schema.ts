import { z } from "zod";
import { songLink } from "./song";

export const MAX_MESSAGE = 500;
export const MAX_PICTURE_BYTES = 400_000;

export const reasons = [
  { id: "uncomfortable", label: "ทำให้ไม่สบายใจ" },
  { id: "abusive", label: "หยาบคายหรือคุกคาม" },
  { id: "private", label: "เปิดเผยข้อมูลส่วนตัว" },
  { id: "other", label: "เรื่องอื่น" },
] as const;

const reason = z.enum(reasons.map(({ id }) => id));

export type Reason = z.infer<typeof reason>;

/** Mirrors the checks in the private.add_thanks database function. */
export const thanksInput = z
  .object({
    /** From feedback_pass. The same for everyone that day. */
    pass: z.uuid(),
    id: z.uuid(),
    /** Takes the message back later. Only used without a name. */
    key: z.uuid(),
    to: z.guid(),
    message: z.string().trim().max(MAX_MESSAGE),
    /** From songLink. */
    song: z
      .string()
      .refine((link) => songLink(link) === link)
      .optional(),
    /** From redrawPicture. Base64 is a third longer than the picture. */
    picture: z
      .string()
      .max(Math.ceil(MAX_PICTURE_BYTES / 3) * 4)
      .optional(),
    /** Whether to show the sender's name. */
    signed: z.boolean(),
  })
  .refine(({ message, song, picture }) => message || song || picture);

export type ThanksInput = z.infer<typeof thanksInput>;

export const thanksTakeback = z.object({ id: z.uuid(), key: z.uuid() });

export type ThanksTakeback = z.infer<typeof thanksTakeback>;

export const thanksReport = z.object({ id: z.guid(), reason });

export type ThanksReport = z.infer<typeof thanksReport>;

export const thanksReview = z.object({
  id: z.guid(),
  decision: z.enum(["hidden", "cleared"]),
});

export type ThanksReview = z.infer<typeof thanksReview>;

export const person = z.object({
  id: z.guid(),
  name: z.string(),
  department: z.string().nullable(),
  is_me: z.boolean(),
});

export type Person = z.infer<typeof person>;

const attached = {
  /** Checked again, because it becomes a link. */
  song: z
    .string()
    .refine((link) => songLink(link) === link)
    .nullable(),
  has_picture: z.boolean(),
};

export const sentThanks = z.object({
  id: z.guid(),
  /** Empty when the receiver is no longer in the Staff list. */
  to_name: z.string().nullable(),
  message: z.string(),
  ...attached,
  sent_on: z.string(),
});

export type SentThanks = z.infer<typeof sentThanks>;

export const receivedThanks = z.object({
  id: z.guid(),
  /** Empty while a reported message waits for an admin. */
  message: z.string().nullable(),
  ...attached,
  sender_name: z.string().nullable(),
  status: z.enum(["new", "reported", "cleared"]),
});

export type ReceivedThanks = z.infer<typeof receivedThanks>;

export const reportedThanks = z.object({
  id: z.guid(),
  message: z.string(),
  ...attached,
  reason,
  status: z.enum(["waiting", "hidden", "cleared"]),
  /** Taken back by the sender, so the receiver never sees it again. */
  withdrawn: z.boolean(),
});

export type ReportedThanks = z.infer<typeof reportedThanks>;
