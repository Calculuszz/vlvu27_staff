import { randomUUID } from "node:crypto";
import { test as setup } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookieOptions } from "../../src/lib/supabase/config";
import {
  addToStaff,
  people,
  type Person,
  sessionOf,
  supabase,
} from "./database";

/** People sign in with Google, which no test can do. These have a password. */
setup("sign in both", async ({ browser, baseURL }) => {
  const local = JSON.parse(supabase("status", "--output", "json"));
  const { auth } = createClient(local.API_URL, local.SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });
  const password = randomUUID();
  const { data, error } = await auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;

  for (const person of Object.keys(people) as Person[]) {
    const { email } = people[person];
    const known = data.users.find((user) => user.email === email);
    const saved = known
      ? await auth.admin.updateUserById(known.id, { password })
      : await auth.admin.createUser({ email, password, email_confirm: true });
    if (saved.error) throw saved.error;

    // The same library as the app, so it writes the cookies the app reads.
    const cookies = new Map<string, string>();
    const visitor = createServerClient(local.API_URL, local.PUBLISHABLE_KEY, {
      cookieOptions,
      cookies: {
        getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
        setAll: (all) =>
          all.forEach(({ name, value }) => cookies.set(name, value)),
      },
    });
    const signedIn = await visitor.auth.signInWithPassword({ email, password });
    if (signedIn.error) throw signedIn.error;

    const context = await browser.newContext();
    await context.addCookies(
      [...cookies].map(([name, value]) => ({ name, value, url: baseURL })),
    );
    await context.storageState({ path: sessionOf(person) });
    await context.close();
  }
  addToStaff();
});
