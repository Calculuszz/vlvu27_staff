import type { BrowserContext } from "@playwright/test";

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

/** Gives the browser a session that only e2e/supabase-stub.mjs believes. */
export async function signIn(
  context: BrowserContext,
  /**
   * `asked` has a Mood Check to answer. The last four have an alias. `paired`
   * has two chats, `left` a pair that is over, `alone` no pair yet, and for
   * `revealed` the day of the reveal has come.
   */
  user:
    | "staff"
    | "admin"
    | "guest"
    | "asked"
    | "paired"
    | "left"
    | "alone"
    | "revealed",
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
    // Or the front page would lead to the tour (see src/app/tour/seen.ts).
    { name: "vlvu27-tour", value: "seen", url: "http://localhost:3000" },
  ]);
}
