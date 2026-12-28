"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  // Only this device. This also clears the cookies when Supabase cannot be reached.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
