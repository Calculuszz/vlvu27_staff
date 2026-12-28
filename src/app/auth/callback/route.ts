import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { logger } from "@/lib/logger";
import { nextPage } from "@/lib/staff/next-page";
import { createClient } from "@/lib/supabase/server";

/** Where Google and Supabase send people back to. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = nextPage(searchParams.get("next"));
  const tryAgain = (error: "cancelled" | "google") =>
    redirect(`/login?${new URLSearchParams({ error, next })}`);

  const code = searchParams.get("code");
  if (!code) {
    tryAgain(
      searchParams.get("error") === "access_denied" ? "cancelled" : "google",
    );
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code!);
  if (error) {
    logger.warn({ code: error.code }, "sign-in was not finished");
    tryAgain("google");
  }

  const { data: onList, error: refused } = await supabase.rpc("claim_staff");
  if (refused) {
    logger.error({ code: refused.code }, "claim_staff failed");
    tryAgain("google");
  }
  redirect(onList ? next : "/not-staff");
}
