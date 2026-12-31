import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** How often to say it again while someone keeps writing. */
const AGAIN_MS = 3_000;
/** After this long without hearing it again, the partner has stopped. */
const STOPPED_MS = 5_000;

/**
 * Whether the partner is writing, and a way to tell them that the visitor is.
 * Only that, never what is written, and nothing of it is kept.
 */
export function useTyping(
  chat: string,
  open: boolean,
  /** When the last message of the partner was sent. A new one is what they wrote. */
  lastOfPartner = "",
) {
  /** The last message of the partner when they began to write the next one. */
  const [after, setAfter] = useState<string>();
  const last = useRef(lastOfPartner);
  const say = useRef<() => void>(undefined);
  const saidAt = useRef(-AGAIN_MS);

  useEffect(() => {
    last.current = lastOfPartner;
  }, [lastOfPartner]);

  useEffect(() => {
    if (!open) return;
    const supabase = createClient();
    let stop: ReturnType<typeof setTimeout> | undefined;
    let left = false;

    // Private, so the database checks that this person is in the pair.
    const channel = supabase.channel(`typing:${chat}`, {
      config: { private: true },
    });
    channel.on("broadcast", { event: "typing" }, () => {
      setAfter(last.current);
      clearTimeout(stop);
      stop = setTimeout(() => setAfter(undefined), STOPPED_MS);
    });
    supabase.realtime
      .setAuth()
      .then(() => {
        if (left) return;
        channel.subscribe((status) => {
          say.current =
            status === "SUBSCRIBED"
              ? () =>
                  void channel.send({
                    type: "broadcast",
                    event: "typing",
                    payload: {},
                  })
              : undefined;
        });
      })
      // Then the chat works as before, without this.
      .catch(() => {});
    return () => {
      left = true;
      say.current = undefined;
      clearTimeout(stop);
      setAfter(undefined);
      void supabase.removeChannel(channel);
    };
  }, [chat, open]);

  const tell = useCallback((draft: string) => {
    const now = performance.now();
    if (!draft.trim()) {
      // The next message is told about at once.
      saidAt.current = -AGAIN_MS;
      return;
    }
    if (!say.current || now - saidAt.current < AGAIN_MS) return;
    saidAt.current = now;
    say.current();
  }, []);

  return { typing: after === lastOfPartner, tell };
}
