"use client";

import { forgetDrafts } from "@/lib/letters/draft";
import { signOut } from "../login/actions";

/** Whoever uses this device next must not find a letter that was not sent. */
export function SignOutForm({
  account,
  ...form
}: { account: string } & Omit<
  React.ComponentProps<"form">,
  "action" | "onSubmit"
>) {
  return (
    <form {...form} action={signOut} onSubmit={() => forgetDrafts(account)} />
  );
}
