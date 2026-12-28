import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { env } from "@/env";
import { cookieOptions } from "@/lib/supabase/config";

/**
 * Keeps the Supabase session fresh. It does not protect any page: check the
 * user with `supabase.auth.getClaims()` where the data is read.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  // Checking the session can send a request that names the person, and Supabase
  // would log it next to the anonymous message they are sending.
  if (
    request.method === "POST" &&
    request.nextUrl.pathname === "/care/feedback"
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
  await supabase.auth.getClaims();

  return response;
}

export const config = {
  matcher: [
    "/((?!api/health|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|woff2)$).*)",
  ],
};
