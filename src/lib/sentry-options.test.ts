import type { ErrorEvent } from "@sentry/nextjs";
import { expect, test } from "vitest";
import { sentryOptions } from "./sentry-options";

test("drops everything about the person before sending an error", () => {
  const event: ErrorEvent = {
    type: undefined,
    message: "boom",
    user: { id: "1", email: "staff@example.com", ip_address: "10.0.0.1" },
    extra: { arguments: ["secret"] },
    request: {
      method: "POST",
      url: "https://example.com/feedback?draft=secret",
      data: "secret",
      cookies: { session: "secret" },
    },
  };

  expect(sentryOptions.beforeSend(event)).toEqual({
    type: undefined,
    message: "boom",
    request: { method: "POST" },
  });
});

test("keeps only navigation breadcrumbs", () => {
  const { beforeBreadcrumb } = sentryOptions;
  expect(beforeBreadcrumb({ category: "console", message: "x" })).toBeNull();
  expect(beforeBreadcrumb({ category: "navigation" })).not.toBeNull();
});
