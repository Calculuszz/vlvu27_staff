import type { Breadcrumb, ErrorEvent } from "@sentry/nextjs";

/**
 * Shared by the browser and the server.
 *
 * Mood Check answers and Anonymous Feedback must never be traceable to an
 * account, so Sentry gets the error and its stack trace and nothing about the
 * person or what they sent. The SDK collects all of this unless told not to.
 * Tracing, Session Replay and log forwarding are left off for the same reason.
 */
export const sentryOptions = {
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    databaseQueryData: false,
    stackFrameVariables: false,
  },
  beforeSend(event: ErrorEvent) {
    delete event.user;
    // What a function was called with when it failed in the browser.
    delete event.extra;
    if (event.request) {
      event.request = { method: event.request.method };
    }
    return event;
  },
  beforeBreadcrumb(breadcrumb: Breadcrumb) {
    return breadcrumb.category === "navigation" ? breadcrumb : null;
  },
};
