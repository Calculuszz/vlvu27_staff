import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { listNotifications } from "./list";
import type { Notification } from "./schema";

const rpc = vi.fn();
vi.mock("@/lib/supabase/client", () => ({ createClient: () => ({ rpc }) }));
vi.mock("./list", () => ({ listNotifications: vi.fn() }));

const letter = (n: number, is_unread = true): Notification => ({
  kind: "letter",
  id: `00000000-0000-4000-8000-00000000000${n}`,
  is_open: false,
  is_unread,
  happened_at: `2027-01-11T0${n}:00:00+00:00`,
});
const chat = (happened_at: string): Notification => ({
  kind: "chat",
  id: "00000000-0000-4000-8000-000000000009",
  my_role: "buddy",
  partner_alias: "Mango",
  new_messages: 1,
  is_unread: true,
  happened_at,
});

/** What the database has. */
const given = (...items: Notification[]) =>
  vi.mocked(listNotifications).mockResolvedValue(items);
let store: typeof import("./store");
const open = () => renderHook(() => store.useNotifications()).result;
const refresh = () => act(() => store.refreshNotifications());

beforeEach(async () => {
  sessionStorage.clear();
  rpc.mockReset().mockResolvedValue({});
  vi.resetModules();
  store = await import("./store");
});

test("a slip is about the latest, and comes once", async () => {
  const state = open();
  given(letter(2), letter(1));
  await refresh();
  expect(state.current?.slip?.id).toBe(letter(2).id);
  act(() => store.closeSlip());
  await refresh();
  expect(state.current?.slip).toBeUndefined();

  given(letter(3), letter(2), letter(1));
  await refresh();
  expect(state.current?.slip?.id).toBe(letter(3).id);
});

test("a chat has a slip again with every message", async () => {
  const state = open();
  given(chat("2027-01-11T01:00:00+00:00"));
  await refresh();
  act(() => store.closeSlip());
  given(chat("2027-01-11T02:00:00+00:00"));
  await refresh();
  expect(state.current?.slip?.kind).toBe("chat");
});

test("no slip about what is on the screen", async () => {
  const state = open();
  const leave = store.putInView([letter(1).id]);
  given(letter(1));
  await refresh();
  expect(state.current?.items).toHaveLength(1);
  expect(state.current?.slip).toBeUndefined();
  leave();
});

test("reading takes the slip and the mark away at once", async () => {
  const state = open();
  given(letter(1));
  await refresh();
  let answer = () => {};
  rpc.mockReturnValue(new Promise<void>((resolve) => (answer = resolve)));
  let done: Promise<void>;
  act(() => {
    done = store.markRead([letter(1).id], "2027-01-11T05:00:00+00:00");
  });
  expect(state.current?.slip).toBeUndefined();
  expect(state.current?.items[0]?.is_unread).toBe(false);
  expect(rpc).toHaveBeenCalledWith("read_notifications", {
    ids: [letter(1).id],
    until: "2027-01-11T05:00:00+00:00",
  });
  // It was not saved, so the database still has it as new.
  answer();
  await act(() => done);
  expect(state.current?.items[0]?.is_unread).toBe(true);
});

test("an answer from before something was read does not count", async () => {
  const state = open();
  given(letter(1));
  await refresh();
  let late: (items: Notification[]) => void = () => {};
  vi.mocked(listNotifications).mockReturnValueOnce(
    new Promise((resolve) => (late = resolve)),
  );
  const question = store.refreshNotifications();
  given(letter(1, false));
  await act(() => store.markRead([letter(1).id]));
  late([letter(1)]);
  await act(() => question);
  expect(state.current?.items[0]?.is_unread).toBe(false);
});

test("nothing is left of someone who is signed out", async () => {
  const state = open();
  given(letter(1));
  await refresh();
  vi.mocked(listNotifications).mockRejectedValue(
    new Error("", { cause: "42501" }),
  );
  await refresh();
  expect(state.current).toBeUndefined();
});
