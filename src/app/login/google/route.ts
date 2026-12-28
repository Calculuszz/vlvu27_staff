import { type NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import { nextPage } from "@/lib/staff/next-page";
import { createClient } from "@/lib/supabase/server";

/**
 * Sends the browser to Google. A plain form posts here, so signing in also works
 * before the page has loaded its scripts.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const next = nextPage(form.get("next"));
  const another = form.has("another");
  const supabase = await createClient();
  if (another) await supabase.auth.signOut({ scope: "local" });

  // Behind a proxy, only the browser knows the address people use. Supabase
  // refuses any address that is not in its list.
  const origin = request.headers.get("origin");
  const site = origin && URL.canParse(origin) ? origin : request.nextUrl.origin;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${site}/auth/callback?${new URLSearchParams({ next })}`,
      queryParams: another ? { prompt: "select_account" } : undefined,
    },
  });
  if (error || !data.url) {
    logger.error({ code: error?.code }, "could not start signing in");
    return NextResponse.redirect(
      new URL(`/login?${new URLSearchParams({ error: "google", next })}`, site),
      303,
    );
  }
  return NextResponse.redirect(data.url, 303);
}
