"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Opens } from "@/lib/partner/schema";
import { rememberOpens } from "./buddy/opens";

/** Where a link really leads, and what Buddy&Budder looks like while it loads. */
export type Better = { href?: string; opens?: Opens };

/** How long a press waits for the answer. Then the page itself finds out. */
const WAIT_MS = 800;

/**
 * Leads to `href`, or once it is known to `better`. Nothing on the page is
 * replaced when the answer comes. Someone who is faster than the answer waits for
 * it here, instead of seeing the wrong page first.
 */
export function SystemLink({
  href,
  better,
  ...link
}: {
  href: string;
  better?: Promise<Better | undefined>;
  className: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [known, setKnown] = useState<string>();
  const asking = useRef<Promise<string | undefined>>(undefined);
  const pressed = useRef(false);

  useEffect(() => {
    let gone = false;
    pressed.current = false;
    const answer = better?.then(
      (found) => {
        if (gone) return;
        if (found) rememberOpens(found.opens);
        setKnown(found?.href);
        asking.current = undefined;
        return found?.href;
      },
      () => {
        asking.current = undefined;
        return undefined;
      },
    );
    asking.current = answer;
    return () => {
      gone = true;
      asking.current = undefined;
    };
  }, [better]);

  async function press(event: React.MouseEvent) {
    const answer = asking.current;
    // With a key held, the browser opens a tab of its own.
    if (!answer || event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    if (pressed.current) return;
    pressed.current = true;
    const found = await Promise.race([
      answer,
      new Promise<undefined>((done) => setTimeout(done, WAIT_MS)),
    ]);
    // Not when they have gone somewhere else in the meantime.
    if (pressed.current) router.push(found ?? href);
    pressed.current = false;
  }

  return <Link data-card {...link} href={known ?? href} onClick={press} />;
}
