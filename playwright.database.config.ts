import { defineConfig, devices } from "@playwright/test";
import base from "./playwright.config";

const baseURL = "http://localhost:3000";

/**
 * The main paths, against the Supabase on this machine:
 * `pnpm db:start && pnpm build && pnpm test:e2e:db`.
 */
export default defineConfig({
  ...base,
  testDir: "e2e/database",
  testIgnore: [],
  // The tests share two people and what they did.
  workers: 1,
  projects: [
    { name: "accounts", testMatch: "accounts.setup.ts" },
    {
      name: "phone",
      use: { ...devices["Pixel 7"] },
      dependencies: ["accounts"],
    },
  ],
  webServer: { command: "pnpm start", url: baseURL },
});
