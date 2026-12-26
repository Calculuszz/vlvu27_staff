import { connection } from "next/server";
import { checkHealth } from "@/lib/api/health";
import { logger } from "@/lib/logger";

export async function GET() {
  await connection();
  const health = await checkHealth();

  if (health.status !== "ok") {
    logger.warn({ health }, "health check degraded");
  }

  return Response.json(health, {
    status: health.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
