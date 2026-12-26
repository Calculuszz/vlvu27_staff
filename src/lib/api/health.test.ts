// @vitest-environment node
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { server } from "@/test/server";
import { checkHealth } from "./health";

const url = "http://supabase.test/auth/v1/health";

test("reports ok when Supabase answers", async () => {
  server.use(http.get(url, () => HttpResponse.json({ name: "GoTrue" })));
  expect(await checkHealth()).toEqual({ status: "ok", supabase: "up" });
});

test("reports degraded when Supabase returns an error", async () => {
  server.use(http.get(url, () => new HttpResponse(null, { status: 500 })));
  expect(await checkHealth()).toEqual({
    status: "degraded",
    supabase: "down",
  });
});

test("reports degraded when Supabase is unreachable", async () => {
  server.use(http.get(url, () => HttpResponse.error()));
  expect(await checkHealth()).toEqual({
    status: "degraded",
    supabase: "down",
  });
});
