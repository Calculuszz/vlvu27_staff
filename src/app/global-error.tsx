"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({ error }: { error: Error }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="th">
      <body>
        <h1>ขออภัย ระบบมีปัญหา</h1>
        <p>ลองโหลดหน้านี้ใหม่อีกครั้ง</p>
      </body>
    </html>
  );
}
