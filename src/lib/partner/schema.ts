import { z } from "zod";
import { partnerRole } from "@/lib/messages/schema";

const text = z.string().nullable();

export const partnerProfile = z.object({
  /** The ID of the pair, which is also the ID of its chat. */
  pair_id: z.guid(),
  my_role: z.enum(["buddy", "budder"]),
  /**
   * `not_joined`: the partner has not chosen an alias yet. `left`: the pair is
   * over. Then nothing else about the partner is filled in.
   */
  state: z.enum(["ready", "not_joined", "left"]),
  alias: text,
  favorite_foods: text,
  /** A JPEG. Postgres breaks base64 into lines. */
  photo: z
    .string()
    .transform((value) => value.replace(/\s/g, ""))
    .nullable(),
  department: text,
  faculty: text,
  year: z.number().nullable(),
  major: text,
  nickname: text,
  full_name: text,
  expectation: text,
  /** The month and the day, as "03-09". */
  birthday: text,
  /**
   * The fields that wait for the reveal. One that is empty and not in here was
   * never filled in.
   */
  locked: z.array(z.string()),
  /** Empty until HR has set the day. */
  reveal_at: text,
});

export type PartnerProfile = z.infer<typeof partnerProfile>;

/** Someone who never came has no alias, also after the reveal. */
export const calledPartner = ({ alias, nickname, my_role }: PartnerProfile) =>
  alias ?? nickname ?? partnerRole(my_role);

/** What /buddy is: the home, or a page without a menu while there is no partner. */
export type Opens = "home" | "waiting";

export const opensWith = (partners: Pick<PartnerProfile, "state">[]): Opens =>
  partners.some(({ state }) => state === "ready") ? "home" : "waiting";
