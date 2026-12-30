import { useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";
import { listNotifications } from "./list";
import type { Notification } from "./schema";

type State =
  | {
      items: Notification[];
      /** When the database said so. */
      at: Date;
      /** The one to drop in at the top of the page. */
      slip?: Notification;
    }
  | undefined;

/** Empty until the browser has asked for the first time. */
let state: State;
const listeners = new Set<() => void>();
/** The IDs of what is on the screen, so that no slip comes up about it. */
const inView = new Set<string>();
/** Only the answer to the last question counts. */
let asked = 0;

function set(next: State) {
  state = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** What is new for the visitor, the same everywhere on the page. */
export const useNotifications = () =>
  useSyncExternalStore(
    subscribe,
    () => state,
    () => undefined,
  );

const TOLD = "vlvu27-told";
/** A chat is new again with every message. */
const keyOf = ({ kind, id, happened_at }: Notification) =>
  kind === "chat" ? `${id} ${happened_at}` : id;

function readTold() {
  try {
    return (sessionStorage.getItem(TOLD) ?? "").split(",");
  } catch {
    // A browser that does not allow it. Then a slip can come up again.
    return [];
  }
}

function keepTold(keys: string[]) {
  try {
    sessionStorage.setItem(TOLD, keys.join());
  } catch {
    // As above.
  }
}

/** The latest that is new and that no slip has been about in this tab. */
function slipFor(items: Notification[]) {
  const unread = items.filter(({ is_unread }) => is_unread);
  const told = readTold();
  keepTold(unread.map(keyOf));
  return (
    unread.find(
      (item) => !told.includes(keyOf(item)) && !inView.has(item.id),
    ) ??
    // One that is still there stays, unless it was read somewhere else.
    unread.find(({ id }) => id === state?.slip?.id)
  );
}

export function closeSlip() {
  if (state) set({ ...state, slip: undefined });
}

export async function refreshNotifications() {
  const question = ++asked;
  try {
    const items = await listNotifications(createClient());
    if (question === asked)
      set({ items, at: new Date(), slip: slipFor(items) });
  } catch (error) {
    // Signed out. Anything else is asked again later.
    if (question === asked && error instanceof Error && error.cause === "42501")
      set(undefined);
  }
}

/**
 * Remembers that these were read, until the time of the last one that was shown.
 * Nothing is lost when it fails: they stay new.
 */
export async function markRead(ids: string[], until?: string) {
  if (ids.length === 0) return;
  // An answer that is on its way does not know about this yet.
  asked++;
  if (state) {
    set({
      ...state,
      slip: ids.includes(state.slip?.id ?? "") ? undefined : state.slip,
      items: state.items.map((item) =>
        ids.includes(item.id) ? { ...item, is_unread: false } : item,
      ),
    });
  }
  try {
    await createClient().rpc("read_notifications", { ids, until });
  } finally {
    await refreshNotifications();
  }
}

export function putInView(ids: string[]) {
  for (const id of ids) inView.add(id);
  return () => {
    for (const id of ids) inView.delete(id);
  };
}
