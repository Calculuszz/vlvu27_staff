import type { Viewport } from "next";
import { Paper } from "@/components/ui";

/** The keyboard of a phone makes the page smaller instead of covering it. */
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export default function MessagesLayout({
  children,
}: LayoutProps<"/buddy/messages">) {
  return <Paper system="buddy">{children}</Paper>;
}
