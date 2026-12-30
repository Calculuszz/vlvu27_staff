"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { TOUR_COOKIE } from "./seen";

/** Opens the tour from the front page, once in each browser. */
export function FirstVisit() {
  const router = useRouter();
  useEffect(() => {
    // Next.js can show a page again that was made before the tour.
    if (!document.cookie.includes(`${TOUR_COOKIE}=`)) router.replace("/tour");
  }, [router]);
  return null;
}

let skipped = false;

/** Lets the front page say where the tour is, for someone who left it early. */
export function noteSkipped() {
  skipped = true;
}

/** Under the photo in the corner, for a few seconds. */
export function TourHint() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!skipped) return;
    const timers = [
      setTimeout(() => {
        skipped = false;
        setShown(true);
      }, 300),
      setTimeout(() => setShown(false), 7000),
    ];
    return () => {
      timers.forEach(clearTimeout);
      setShown(false);
    };
  }, []);
  return (
    <p
      role="status"
      className="pointer-events-none absolute top-[88px] right-2 z-10"
    >
      {shown && (
        <span className="block px-5 pt-3 pb-4 font-semibold surface-paper-cream motion-safe:animate-dialog-in">
          ดูวิธีใช้อีกรอบได้ที่รูปนี้
        </span>
      )}
    </p>
  );
}
