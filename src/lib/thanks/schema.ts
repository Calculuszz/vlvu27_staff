import { z } from "zod";
import { reason } from "@/lib/reports";
import { songLink } from "./song";

export const MAX_MESSAGE = 500;
/** Every receiver's copy stores the picture, so it cannot go to everyone. */
export const MAX_WITH_PICTURE = 20;
export const MAX_PICTURE_BYTES = 400_000;

/** Mirrors the checks in the private.add_thanks_to_many database function. */
export const thanksInput = z
  .object({
    /** From feedback_pass. The same for everyone that day. */
    pass: z.uuid(),
    /** Takes all copies back later. */
    key: z.uuid(),
    /** A copy for each receiver, who is not told about the others. */
    copies: z
      .array(z.object({ id: z.uuid(), to: z.guid() }))
      .min(1)
      .max(1000),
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
  .refine(({ message, song, picture }) => message || song || picture)
  .refine(
    ({ picture, copies }) => !picture || copies.length <= MAX_WITH_PICTURE,
  );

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
  /** Tells people with one name in one department apart. */
  detail: z.string().nullable(),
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
  /** One of the copies. */
  id: z.guid(),
  /** Without those who are no longer in the Staff list. */
  to_names: z.array(z.string()),
  receivers: z.number(),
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
