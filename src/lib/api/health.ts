import { z } from "zod";
import { env } from "@/env";

export const healthSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  supabase: z.enum(["up", "down"]),
});

export async function checkHealth(): Promise<z.infer<typeof healthSchema>> {
  const url = env.SUPABASE_INTERNAL_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const up = await fetch(new URL("/auth/v1/health", url), {
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
    signal: AbortSignal.timeout(3000),
    cache: "no-store",
  }).then(
    (response) => response.ok,
    () => false,
  );

  return up
    ? { status: "ok", supabase: "up" }
    : { status: "degraded", supabase: "down" };
}
