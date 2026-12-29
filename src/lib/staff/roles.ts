import "server-only";
import { requireStaff } from "./current";

/** Decides what to show. The database functions check the role again. */
export async function isAdmin(page: string) {
  return (await requireStaff(page)).roles.includes("admin");
}
