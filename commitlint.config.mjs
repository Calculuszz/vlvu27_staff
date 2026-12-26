const config = {
  extends: ["@commitlint/config-conventional"],
  // subject-case has no meaning for Thai subjects and rejects names like "Next.js".
  rules: { "subject-case": [0] },
};

export default config;
