import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/env";
import { cookieOptions } from "./config";
import { fetchWithoutNul } from "./fetch";

/** Create one per request; never keep it in a module-level variable. */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    env.SUPABASE_INTERNAL_URL ?? env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookieOptions,
      global: { fetch: fetchWithoutNul },
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(cookiesToSet) {
          try {
            for (const { name, value, options } of cookiesToSet) {
              cookieStore.set(name, value, options);
            }
          } catch {
            // Server Components cannot set cookies; src/proxy.ts refreshes the session.
          }
        },
      },
    },
  );
}
