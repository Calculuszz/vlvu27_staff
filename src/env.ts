import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Validated at build time (imported by next.config.ts) and again at runtime.
 * Add every new variable here and to .env.example.
 */
export const env = createEnv({
  server: {
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    /** Supabase address as seen from the server, when it differs from the browser's (Docker). */
    SUPABASE_INTERNAL_URL: z.url().optional(),
    /** The password of the test users on /dev/login. Only for development. */
    DEV_LOGIN_PASSWORD: z.string().min(6).optional(),
  },
  client: {
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  },
  emptyStringAsUndefined: true,
  // For tools that load next.config.ts without building, such as knip and typegen.
  skipValidation: process.env.SKIP_ENV_VALIDATION === "true",
});
