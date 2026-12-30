import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { TOUR_COOKIE } from "@/app/tour/seen";
import { env } from "@/env";
import { loginPage } from "@/lib/staff/next-page";
import { cookieOptions } from "@/lib/supabase/config";

/**
 * The pages for Staff. /care stays open, because its hotline must not wait for
 * anyone to sign in.
 */
const staffPages =
  /^\/($|(admin|buddy|news|notifications|profile|tour|care\/.+)(\/|$))/;

/**
 * Where Staff send something without their name, or take it back. The Server
 * Functions of these pages that need the session check it themselves.
 */
const anonymousForms = [
  "/care/feedback",
  "/care/thanks/new",
  "/care/thanks/sent",
];

/**
 * Keeps the Supabase session fresh, and sends people who are not signed in to
 * the login page. That is only a shortcut and does not protect any page: each of
 * them has to call requireStaff() where the data is read.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Checking the session can send a request that names the person, and Supabase
  // would log it next to the anonymous message they are sending.
  if (
    request.method === "POST" &&
    anonymousForms.includes(request.nextUrl.pathname)
  ) {
    return response;
  }

  const supabase = createServerClient(
    env.SUPABASE_INTERNAL_URL ?? env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          // Stops a CDN from caching one person's session for another.
          for (const [key, value] of Object.entries(headers)) {
            response.headers.set(key, value);
          }
        },
      },
    },
  );

  // Keep this directly after createServerClient, or sessions can drop at random.
  const { data: session } = await supabase.auth.getClaims();

  // Not when sending a form: people would lose what they wrote.
  const { pathname, search } = request.nextUrl;
  if (!session && request.method === "GET" && staffPages.test(pathname)) {
    const login = NextResponse.redirect(
      new URL(loginPage(pathname + search), request.url),
    );
    // Also clears the cookies of a session that has ended.
    for (const cookie of response.cookies.getAll()) login.cookies.set(cookie);
    login.headers.set("Cache-Control", "private, no-store");
    return login;
  }
  // Not from the browser itself: Safari forgets those after a week.
  if (pathname === "/tour")
    response.cookies.set(TOUR_COOKIE, "seen", {
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  return response;
}

export const config = {
  matcher: [
    "/((?!api/health|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|woff2)$).*)",
  ],
};
