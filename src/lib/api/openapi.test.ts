// @vitest-environment node
import { expect, test } from "vitest";
import { createOpenApiDocument } from "./openapi";

test("documents the health endpoint", () => {
  const { paths } = createOpenApiDocument();
  expect(Object.keys(paths?.["/api/health"]?.get?.responses ?? {})).toEqual([
    "200",
    "503",
  ]);
});
