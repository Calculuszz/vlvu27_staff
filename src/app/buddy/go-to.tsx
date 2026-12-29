"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Opens another page in place of this one. redirect() would leave the screen
 * empty in between, this keeps what is around it until the other page is there.
 */
export function GoTo({ href }: { href: "/buddy/setup?next=%2Fbuddy" }) {
  const router = useRouter();
  useEffect(() => router.replace(href), [router, href]);
  return null;
}
