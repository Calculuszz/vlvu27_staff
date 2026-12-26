import type { KnipConfig } from "knip";

// Knip loads next.config.ts, which would otherwise demand real environment values.
process.env.SKIP_ENV_VALIDATION = "true";

const config: KnipConfig = {
  entry: ["src/lib/supabase/{client,server}.ts"],
};

export default config;
