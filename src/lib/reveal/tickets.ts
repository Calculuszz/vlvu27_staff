import type { PartnerProfile } from "@/lib/partner/schema";

/**
 * A ticket for each partner the visitor still has. Before the reveal also for one
 * who has not come yet, because the reveal is for them too.
 */
export const ticketsOf = (partners: PartnerProfile[]) =>
  partners.filter(({ state }) => state !== "left");

/**
 * Whether the database has given the name out. Not up to the clock of the device,
 * which may be wrong.
 */
export const isRevealed = ({ state, locked }: PartnerProfile) =>
  state === "ready" && !locked.includes("nickname");

/** Whose ticket it is. The role of the visitor is the other one. */
export const ticketName = ({ my_role }: PartnerProfile) =>
  my_role === "buddy" ? "Budder" : "Buddy";
