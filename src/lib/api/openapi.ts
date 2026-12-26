import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
} from "@asteasolutions/zod-to-openapi";
import { healthSchema } from "./health";

const registry = new OpenAPIRegistry();

const healthContent = { "application/json": { schema: healthSchema } };

registry.registerPath({
  method: "get",
  path: "/api/health",
  summary: "สถานะของเว็บและ Supabase",
  responses: {
    200: { description: "ใช้งานได้ปกติ", content: healthContent },
    503: { description: "ติดต่อ Supabase ไม่ได้", content: healthContent },
  },
});

export function createOpenApiDocument() {
  return new OpenApiGeneratorV31(registry.definitions).generateDocument({
    openapi: "3.1.0",
    info: { title: "Vid Luv Vid U API", version: "0.1.0" },
  });
}
