import { createOpenApiDocument } from "@/lib/api/openapi";

/** Development only. */
export function GET() {
  if (process.env.NODE_ENV === "production") {
    return new Response(null, { status: 404 });
  }
  return Response.json(createOpenApiDocument());
}
