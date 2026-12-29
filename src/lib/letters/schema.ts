import { z } from "zod";
import { alias } from "@/lib/buddy-profile/schema";
import { reason } from "@/lib/reports";

export const MAX_LETTER = 3000;
export const MAX_DETAILS = 300;

/** What the list of envelopes knows. Never what is inside. */
export const envelope = z.object({
  id: z.guid(),
  /** Also the ID of the chat. */
  pair_id: z.guid(),
  my_role: z.enum(["buddy", "budder"]),
  is_mine: z.boolean(),
  /** Empty for the one who got it, unless the status is `shown`. */
  signed_as: z.string().nullable(),
  /** Empty before the reveal, and when the sender did not allow it. */
  real_name: z.string().nullable(),
  sent_at: z.string(),
  /** Empty for the sender, who is not told. */
  is_open: z.boolean().nullable(),
  /** `reported` is only for the one who reported it, until an admin decides. */
  status: z.enum(["shown", "reported", "hidden"]),
});

export type Envelope = z.infer<typeof envelope>;

/** The body is empty until the letter is opened, and unless it is `shown`. */
export const letter = envelope.extend({ body: z.string().nullable() });

export type Letter = z.infer<typeof letter>;

/** Mirrors the checks in the send_letter database function. */
export const newLetter = z.object({
  /** The ID of the pair. */
  chat: z.guid(),
  /** Made up by the browser. Sending again uses the same one. */
  id: z.uuid(),
  body: z.string().trim().min(1).max(MAX_LETTER),
  /** Left out to sign with the alias. */
  signedAs: alias.optional(),
  showRealName: z.boolean(),
});

export type NewLetter = z.infer<typeof newLetter>;

export const letterReport = z.object({
  id: z.guid(),
  reason,
  details: z.string().trim().max(MAX_DETAILS).optional(),
});

export type LetterReport = z.infer<typeof letterReport>;
