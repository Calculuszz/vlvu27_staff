import { useSyncExternalStore } from "react";
import { z } from "zod";

/**
 * What someone is writing and what has not arrived yet. Lives outside the page,
 * so leaving it while a message is on its way loses nothing. A copy in this tab
 * survives a reload; it is gone once everything is sent, and when the login page
 * opens.
 */
export type Unsent = {
  id: string;
  body: string;
  /** `sent` until the message is in the list. */
  state: "sending" | "sent" | "failed";
  problem?: string;
};

type Outbox = { draft: string; unsent: Unsent[] };

const kept = z.object({
  draft: z.string(),
  unsent: z.array(z.object({ id: z.uuid(), body: z.string() })),
});

const empty: Outbox = { draft: "", unsent: [] };
const prefix = "vlvu27-chat-";
const outboxes = new Map<string, Outbox>();
const listeners = new Set<() => void>();

/** The two people of a chat never have the same role, so this is one account's. */
export const outboxOf = ({ id, my_role }: { id: string; my_role: string }) =>
  `${prefix}${my_role}-${id}`;

function load(slot: string): Outbox {
  try {
    const { draft, unsent } = kept.parse(
      JSON.parse(sessionStorage.getItem(slot) ?? ""),
    );
    return {
      draft,
      unsent: unsent.map((item) => ({ ...item, state: "failed" })),
    };
  } catch {
    // Nothing there, or a browser that does not allow it.
    return empty;
  }
}

function read(slot: string) {
  let outbox = outboxes.get(slot);
  if (!outbox) outboxes.set(slot, (outbox = load(slot)));
  return outbox;
}

function write(slot: string, change: Partial<Outbox>) {
  const outbox = { ...read(slot), ...change };
  outboxes.set(slot, outbox);
  const unsent = outbox.unsent
    .filter(({ state }) => state !== "sent")
    .map(({ id, body }) => ({ id, body }));
  try {
    if (outbox.draft || unsent.length) {
      sessionStorage.setItem(
        slot,
        JSON.stringify({ draft: outbox.draft, unsent }),
      );
    } else {
      sessionStorage.removeItem(slot);
    }
  } catch {
    // Then it lasts as long as the page.
  }
  for (const listener of listeners) listener();
}

export const setDraft = (slot: string, draft: string) => write(slot, { draft });

/** Adds a message, or changes the one with the same ID. */
export function putUnsent(slot: string, item: Unsent) {
  const { unsent } = read(slot);
  write(slot, {
    unsent: unsent.some(({ id }) => id === item.id)
      ? unsent.map((other) => (other.id === item.id ? item : other))
      : [...unsent, item],
  });
}

/** Forgets the messages that turned out to have arrived. */
export function settle(slot: string, arrived: Set<string>) {
  const { unsent } = read(slot);
  if (unsent.some(({ id }) => arrived.has(id))) {
    write(slot, { unsent: unsent.filter(({ id }) => !arrived.has(id)) });
  }
}

/** For when someone signs out. */
export function forgetOutboxes() {
  outboxes.clear();
  try {
    for (const name of Object.keys(sessionStorage)) {
      if (name.startsWith(prefix)) sessionStorage.removeItem(name);
    }
  } catch {
    // Then nothing was kept there either.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useOutbox = (slot: string) =>
  useSyncExternalStore(
    subscribe,
    () => read(slot),
    () => empty,
  );
