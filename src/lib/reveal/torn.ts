import { useSyncExternalStore } from "react";

/**
 * The tickets that were torn open in this browser, by the ID of their pair. Only
 * so that nobody has to tear them again: what is in them comes from the database.
 */
// By account, so the next person to sign in here can tear their own.
const slot = (account: string) => `vlvu27-torn-${account}`;
const listeners = new Set<() => void>();
/** For browsers that do not allow keeping anything. */
const here = new Map<string, string>();

function read(account: string) {
  try {
    return localStorage.getItem(slot(account)) ?? here.get(account) ?? "";
  } catch {
    return here.get(account) ?? "";
  }
}

export function keepTorn(account: string, pair: string) {
  const all = new Set(read(account).split(" ").filter(Boolean)).add(pair);
  const text = [...all].join(" ");
  try {
    localStorage.setItem(slot(account), text);
  } catch {
    // Then it lasts until the page is loaded again.
    here.set(account, text);
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Null until the browser has been asked. */
export function useTorn(account: string) {
  const text = useSyncExternalStore(
    subscribe,
    () => read(account),
    () => null,
  );
  return text === null ? null : text.split(" ");
}
