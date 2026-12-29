import type { BrowserContext } from "@playwright/test";

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/** Gives the browser a session that only e2e/supabase-stub.mjs believes. */
export async function signIn(
  context: BrowserContext,
  /** `paired` has an alias and two chats. */
  user: "staff" | "admin" | "guest" | "paired",
) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const session = {
    access_token: [
      encode({ alg: "HS256", typ: "JWT" }),
      encode({ sub: user, email: `${user}@example.test`, exp: expires_at }),
      encode({}),
    ].join("."),
    refresh_token: "none",
    token_type: "bearer",
    expires_in: 3600,
    expires_at,
    user: { id: user },
  };
  await context.addCookies([
    {
      // See src/lib/supabase/config.ts.
      name: "vlvu27-auth",
      value: `base64-${encode(session)}`,
      url: "http://localhost:3000",
    },
  ]);
}
