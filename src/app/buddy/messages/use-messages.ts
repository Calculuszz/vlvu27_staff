import { useCallback, useEffect, useRef, useState } from "react";
import { listMessages, PAGE } from "@/lib/messages/list";
import {
  outboxOf,
  putUnsent,
  settle,
  type Unsent,
  useOutbox,
} from "@/lib/messages/outbox";
import type { Chat, Message } from "@/lib/messages/schema";
import { signedOut } from "@/lib/staff/messages";
import { createClient } from "@/lib/supabase/client";
import { sendMessage } from "./actions";
import { closedChat } from "./texts";

/** How often to ask for messages while Realtime does not work. */
const POLL_MS = 5_000;
/** After this long, a message counts as not sent. Sending it again is safe. */
const SEND_MS = 15_000;

/** Later copies win, because a message can be hidden after it was read. */
function merge(old: Message[], found: Message[]) {
  const all = new Map([...old, ...found].map((item) => [item.id, item]));
  // The database never gives two messages of a chat the same time, and always
  // writes them in the same time zone, so they can be compared as text.
  return [...all.values()].toSorted((a, b) => (a.sent_at < b.sent_at ? -1 : 1));
}

/**
 * The messages of a chat, kept up to date while the page is open. `onClosed` runs
 * when a message was refused because the pair has ended.
 */
export function useMessages(
  chat: Chat,
  initial: Message[],
  onClosed: () => void,
) {
  const slot = outboxOf(chat);
  const { unsent } = useOutbox(slot);
  const [messages, setMessages] = useState(initial);
  const [hasOlder, setHasOlder] = useState(initial.length === PAGE);
  const [older, setOlder] = useState<"loading" | "failed">();
  /** The last message of the partner that came in while the page was open. */
  const [arrived, setArrived] = useState<Message>();
  const [expired, setExpired] = useState(false);

  // The same as `messages`, for what runs between two renders.
  const known = useRef(initial);
  const refreshing = useRef<"once" | "again">(undefined);
  /** Set when the session has ended, so the page does not keep asking. */
  const stopped = useRef(false);

  const add = useCallback(
    (found: Message[]) => {
      known.current = merge(known.current, found);
      setMessages(known.current);
      settle(slot, new Set(known.current.map(({ id }) => id)));
    },
    [slot],
  );

  const failed = useCallback((error: unknown) => {
    if (error instanceof Error && error.cause === "42501") {
      stopped.current = true;
      setExpired(true);
    }
  }, []);

  /**
   * Hides a message like the database does once it was reported. It can be older
   * than what `refresh` asks for.
   */
  const hideReported = useCallback(
    (item: Message) =>
      add([
        {
          ...item,
          status: "reported",
          body: null,
          clip_id: null,
          clip_caption: null,
        },
      ]),
    [add],
  );

  /** Gets what is new, however much was missed. */
  const refresh = useCallback(async () => {
    if (refreshing.current) {
      // Something came in while the answer was on its way.
      refreshing.current = "again";
      return;
    }
    const supabase = createClient();
    try {
      do {
        refreshing.current = "once";
        const seen = new Set(known.current.map(({ id }) => id));
        const last = known.current.at(-1)?.sent_at ?? "";
        let page = await listMessages(supabase, chat.id);
        const found = [...page];
        while (
          seen.size > 0 &&
          page.length === PAGE &&
          !page.some(({ id }) => seen.has(id))
        ) {
          page = await listMessages(supabase, chat.id, page[0]!.sent_at);
          found.unshift(...page);
        }
        stopped.current = false;
        if (seen.size === 0) setHasOlder(page.length === PAGE);
        add(found);
        const newest = found.findLast(
          ({ is_mine, sent_at }) => !is_mine && sent_at > last,
        );
        if (newest) setArrived(newest);
      } while (refreshing.current === ("again" as string));
    } catch (error) {
      // Tried again by the next signal, the next poll or when the page is back.
      failed(error);
    } finally {
      refreshing.current = undefined;
    }
  }, [chat.id, add, failed]);

  const loadOlder = useCallback(async () => {
    const first = known.current[0];
    if (!first) return;
    setOlder("loading");
    try {
      const page = await listMessages(createClient(), chat.id, first.sent_at);
      setHasOlder(page.length === PAGE);
      add(page);
      setOlder(undefined);
    } catch (error) {
      setOlder("failed");
      failed(error);
    }
  }, [chat.id, add, failed]);

  useEffect(() => {
    const supabase = createClient();
    let live = false;
    let left = false;

    // Private, so the database checks that this person is in the pair.
    const channel = supabase.channel(`pair:${chat.id}`, {
      config: { private: true },
    });
    channel.on("broadcast", { event: "new" }, () => void refresh());
    supabase.realtime
      .setAuth()
      .then(() => {
        if (left) return;
        channel.subscribe((status) => {
          live = status === "SUBSCRIBED";
          // Also after the connection was lost for a while.
          if (live) void refresh();
        });
      })
      // Without Realtime the page still asks every few seconds.
      .catch(() => {});

    const poll = setInterval(() => {
      if (!live && !stopped.current && !document.hidden) void refresh();
    }, POLL_MS);
    const back = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", back);
    addEventListener("online", back);
    return () => {
      left = true;
      clearInterval(poll);
      document.removeEventListener("visibilitychange", back);
      removeEventListener("online", back);
      void supabase.removeChannel(channel);
    };
  }, [chat.id, refresh]);

  /** Also for sending again: the same ID never becomes a second message. */
  async function send({ id, body }: Pick<Unsent, "id" | "body">) {
    putUnsent(slot, { id, body, state: "sending" });
    let problem: string | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      problem = await Promise.race([
        sendMessage({ chat: chat.id, id, body }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("too slow")), SEND_MS);
        }),
      ]);
    } catch {
      problem = "ยังไม่ได้ส่ง";
    } finally {
      clearTimeout(timer);
    }
    putUnsent(slot, {
      id,
      body,
      state: problem ? "failed" : "sent",
      problem: problem === signedOut ? undefined : problem,
    });
    // It may have arrived even though the answer did not.
    settle(slot, new Set(known.current.map((item) => item.id)));
    if (!problem) void refresh();
    else if (problem === signedOut) setExpired(true);
    else if (problem === closedChat) onClosed();
  }

  const listed = new Set(messages.map(({ id }) => id));
  return {
    messages,
    unsent: unsent.filter(({ id }) => !listed.has(id)),
    arrived,
    hasOlder,
    older,
    loadOlder,
    refresh,
    hideReported,
    send,
    expired,
    closeExpired: () => setExpired(false),
  };
}
