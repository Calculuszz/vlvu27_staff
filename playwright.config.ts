import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3000";
const supabase = "http://127.0.0.1:54329";

/** Runs against the production build: `pnpm build && pnpm test:e2e`. */
export default defineConfig({
  testDir: "e2e",
  // These need a database: playwright.database.config.ts.
  testIgnore: "database/**",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    { command: "node e2e/supabase-stub.mjs", url: supabase },
    {
      command: "pnpm start",
      url: baseURL,
      env: { SUPABASE_INTERNAL_URL: supabase },
    },
  ],
});
