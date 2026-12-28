import { useSyncExternalStore } from "react";
import { z } from "zod";

/**
 * Messages sent without a name, kept only in this browser. The key is the one
 * way to take such a message back, and nothing on the server knows whose it is.
 */
const keptThanks = z.object({
  id: z.uuid(),
  key: z.uuid(),
  to: z.string(),
  /** Only the beginning, enough to recognise it. */
  message: z.string(),
  song: z.boolean(),
  picture: z.boolean(),
  sent_on: z.string(),
});

export type KeptThanks = z.infer<typeof keptThanks>;

// By account, so the next person to sign in here does not see them.
const slot = (account: string) => `thanks-sent-${account}`;
const listeners = new Set<() => void>();

function read(account: string) {
  try {
    return localStorage.getItem(slot(account));
  } catch {
    return null;
  }
}

function parse(text: string | null) {
  try {
    return z.array(keptThanks).parse(JSON.parse(text ?? "[]"));
  } catch {
    return [];
  }
}

/** Says whether it worked: some browsers do not allow it. */
function write(account: string, items: KeptThanks[]) {
  try {
    if (items.length)
      localStorage.setItem(slot(account), JSON.stringify(items));
    else localStorage.removeItem(slot(account));
  } catch {
    return false;
  }
  for (const listener of listeners) listener();
  return true;
}

export const keepThanks = (account: string, item: KeptThanks) =>
  write(account, [
    item,
    ...parse(read(account)).filter(({ id }) => id !== item.id),
  ]);

export const forgetThanks = (account: string, id: string) =>
  write(
    account,
    parse(read(account)).filter((item) => item.id !== id),
  );

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Null until the browser has been asked. */
export function useKeptThanks(account: string) {
  const text = useSyncExternalStore(
    subscribe,
    () => read(account) ?? "[]",
    () => null,
  );
  return text === null ? null : parse(text);
}
