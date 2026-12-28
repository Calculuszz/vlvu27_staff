import "server-only";
import { requireStaff } from "./current";
import type { Role } from "./schema";

/** Decides what to show. The database functions check the role again. */
export async function hasRole(role: Role | Role[], page: string) {
  const mine = (await requireStaff(page)).roles;
  return [role].flat().some((wanted) => mine.includes(wanted));
}
