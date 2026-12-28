"use client";

import { ErrorScreen } from "@/components/error-screen";
import { fonts } from "./fonts";
import "./globals.css";

/** For when the layout itself fails, so it brings its own document. */
export default function GlobalError(
  props: React.ComponentProps<typeof ErrorScreen>,
) {
  return (
    <html lang="th" data-system="main" className={fonts}>
      <body>
        <title>เว็บขัดข้อง | Vid Luv Vid U</title>
        <ErrorScreen {...props} />
      </body>
    </html>
  );
}
