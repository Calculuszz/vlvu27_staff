import type { Metadata } from "next";
import { EarlyPress } from "@/components/early-press";
import { firstToday } from "@/components/first-today";
import { OfflineGuard } from "@/components/offline";
import { PageMotion } from "@/components/page-motion";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { fonts } from "./fonts";
import { buddyOpens } from "./buddy/opens";
import "./globals.css";
import { LiveNotifications } from "./notifications/live";

export const metadata: Metadata = {
  title: "Vid Luv Vid U",
  description: "เว็บสำหรับ Staff: Buddy&Budder และ Mental Health",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="th"
      data-system="main"
      className={fonts}
      suppressHydrationWarning
    >
      <body>
        <script
          dangerouslySetInnerHTML={{ __html: `${firstToday}${buddyOpens}` }}
        />
        {children}
        <OfflineGuard />
        <PageMotion />
        <EarlyPress />
        <PullToRefresh />
        <LiveNotifications />
      </body>
    </html>
  );
}
