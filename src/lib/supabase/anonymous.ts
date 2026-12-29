import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/env";
import { fetchWithoutNul } from "./fetch";

/**
 * Sends requests without the visitor's session, for anything that must not be
 * traced to an account: Supabase logs who makes each request.
 */
export function createAnonymousClient() {
  return createClient(
    env.SUPABASE_INTERNAL_URL ?? env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: fetchWithoutNul },
    },
  );
}
