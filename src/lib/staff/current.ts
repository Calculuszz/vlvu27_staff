import "server-only";
import { redirect } from "next/navigation";
import { getMe } from "./me";
import { loginPage } from "./next-page";

/**
 * What HR has written about the visitor, who has to be on the Staff list. Call
 * it in every private page, and not only in a layout: Next.js does not run a
 * layout again when someone moves between its pages. Everyone else is sent to
 * sign in, or told that they are not on the list.
 */
export async function requireStaff(page: string) {
  const me = await getMe();
  if (!me) redirect(loginPage(page));
  if (!me.info) redirect("/not-staff");
  return me.info;
}
