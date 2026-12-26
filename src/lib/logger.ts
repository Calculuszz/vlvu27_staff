import "server-only";
import pino from "pino";
import { env } from "@/env";

const sensitive = [
  "email",
  "name",
  "message",
  "body",
  "answer",
  "answers",
  "contact",
  "token",
  "authorization",
  "cookie",
];

/**
 * Log events and ids of things, never what a person wrote. Do not log a user id
 * next to Mood Check or Anonymous Feedback activity: that would undo the
 * anonymity. The redaction below is a safety net, not permission to log these.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  base: undefined,
  redact: {
    paths: sensitive.flatMap((key) => [key, `*.${key}`]),
    censor: "[redacted]",
  },
  transport:
    process.env.NODE_ENV === "development"
      ? { target: "pino-pretty" }
      : undefined,
});
