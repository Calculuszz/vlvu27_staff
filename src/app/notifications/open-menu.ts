import { useSyncExternalStore } from "react";

/**
 * The page on which the menu of the visitor is open. Not kept in the menu: the
 * page that loads has one too, and what is open has to stay open when the real
 * page takes its place.
 */
let openOn: string | undefined;
const listeners = new Set<() => void>();

function set(path: string | undefined) {
  openOn = path;
  for (const listener of listeners) listener();
}

export const openMenu = () => set(location.pathname);
export const closeMenu = () => set(undefined);

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Or it would be open again when someone comes back.
  addEventListener("popstate", closeMenu);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) removeEventListener("popstate", closeMenu);
  };
}

export const useMenuOpen = () =>
  useSyncExternalStore(
    subscribe,
    () => openOn === location.pathname,
    () => false,
  );
