"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * Leads to `href`, or once it is known to `better`. The link works from the
 * start, and nothing on the page is replaced when the answer comes.
 */
export function SystemLink({
  href,
  better,
  ...link
}: {
  href: string;
  better?: Promise<string | undefined>;
  className: string;
  children: React.ReactNode;
}) {
  const [known, setKnown] = useState<string>();
  useEffect(() => {
    let gone = false;
    better?.then(
      (address) => {
        if (!gone) setKnown(address);
      },
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [better]);
  return <Link data-card {...link} href={known ?? href} />;
}
