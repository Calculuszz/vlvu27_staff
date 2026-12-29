// @vitest-environment node
import { createServerClient } from "@supabase/ssr";
import { NextRequest } from "next/server";
import { beforeEach, expect, test, vi } from "vitest";
import { proxy } from "./proxy";

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(() => ({
    auth: { getClaims: async () => ({ data: null }) },
  })),
}));

beforeEach(() => vi.mocked(createServerClient).mockClear());

const visit = (path: string, method: string) =>
  proxy(new NextRequest(`http://localhost${path}`, { method }));

test.each(["/care/feedback", "/care/thanks/new", "/care/thanks/sent"])(
  "sending on %s does not check who is signed in, which Supabase would log",
  async (path) => {
    await visit(path, "POST");
    expect(createServerClient).not.toHaveBeenCalled();
    await visit(path, "GET");
    expect(createServerClient).toHaveBeenCalledOnce();
  },
);

test("sending elsewhere keeps the session fresh", async () => {
  await visit("/care/support", "POST");
  expect(createServerClient).toHaveBeenCalledOnce();
});
