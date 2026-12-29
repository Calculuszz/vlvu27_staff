// @vitest-environment node
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { server } from "@/test/server";
import { createAnonymousClient } from "./anonymous";

test("sends text without NUL characters, which Postgres would log", async () => {
  let sent: unknown;
  server.use(
    http.post(
      "http://supabase.test/rest/v1/rpc/submit_feedback",
      async ({ request }) => {
        sent = await request.json();
        return new HttpResponse(null, { status: 204 });
      },
    ),
  );

  await createAnonymousClient().rpc("submit_feedback", {
    message: "a\u0000b\\\u0000c",
    topic: "\\u0000",
  });
  expect(sent).toEqual({ message: "ab\\c", topic: "\\u0000" });
});
