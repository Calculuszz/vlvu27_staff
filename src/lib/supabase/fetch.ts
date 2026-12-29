/**
 * Leaves NUL characters out of what is sent. Postgres cannot store them, and
 * when it refuses one it writes the text before it to its log.
 */
export const fetchWithoutNul: typeof fetch = (input, init) =>
  fetch(
    input,
    typeof init?.body === "string"
      ? { ...init, body: withoutNul(init.body) }
      : init,
  );

/** In JSON a NUL is always \u0000. After an escaped backslash it is only text. */
const withoutNul = (json: string) =>
  json.replace(/(\\\\)|\\u0000/g, (_, backslash?: string) => backslash ?? "");
