"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { HelpLine, RetryLabel, StateScreen } from "./state-screen";
import { mainButton, quietButton } from "./ui";

const needed = [
  "/icons/wifi-slash.svg",
  "/icons/phone.svg",
  "/icons/retry.svg",
  "/textures/strip-kraft.png",
  "/textures/crayon-underline.png",
  "/textures/paper-lilac.png",
  "/textures/paper-white.png",
  "/textures/label-sun.png",
  "/textures/page-main.webp",
];

/** The address of a link to another page of this website, or null. */
function pageBehind(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey)
    return null;
  const link =
    event.target instanceof Element && event.target.closest("a[href]");
  if (!(link instanceof HTMLAnchorElement) || link.target) return null;
  if (link.origin !== location.origin) return null;
  if (link.pathname === location.pathname && link.hash) return null;
  return link.pathname + link.search + link.hash;
}

/**
 * Without a connection, opening another page would end on the browser's own
 * error page and lose what was typed. This stops the link, keeps the page as it
 * is underneath, and opens the link once the connection is back.
 */
export function OfflineGuard() {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [target, setTarget] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    function stop(event: MouseEvent) {
      if (navigator.onLine) return;
      const page = pageBehind(event);
      if (!page) return;
      event.preventDefault();
      event.stopPropagation();
      setFailed(false);
      setTarget(page);
    }
    // On the window and while capturing, so it runs before Next.js follows the link.
    addEventListener("click", stop, true);
    return () => removeEventListener("click", stop, true);
  }, []);

  useEffect(() => {
    if (!target) return;
    if (!dialog.current?.open) dialog.current?.showModal();
    const open = () => {
      router.push(target);
      dialog.current?.close();
    };
    addEventListener("online", open);
    return () => removeEventListener("online", open);
  }, [target, router]);

  // These are only needed once it is too late to fetch them. The pictures of the
  // page itself come with the dialog, which is there from the start.
  useEffect(() => {
    for (const file of needed) new Image().src = file;
  }, []);

  async function retry() {
    try {
      // Without cookies, so this check does not say who is asking.
      await fetch("/api/health", { cache: "no-store", credentials: "omit" });
    } catch {
      setFailed(true);
      return;
    }
    if (target) router.push(target);
    dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      aria-label="อินเทอร์เน็ตหลุด"
      onClose={() => setTarget(undefined)}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-ground text-ink"
    >
      <StateScreen
        picture="offline"
        title="อินเทอร์เน็ตหลุด"
        actions={
          <>
            <p role="status" className="mb-2 text-center empty:hidden">
              {failed && "ยังต่อเน็ตไม่ได้ รออีกนิดแล้วลองใหม่"}
            </p>
            <button
              type="button"
              onClick={retry}
              className={`${mainButton} w-full`}
            >
              <RetryLabel />
            </button>
            {target?.startsWith("/care") && <HelpLine />}
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className={`${quietButton} mt-1 -mb-8 self-center`}
            >
              กลับไปหน้าเดิม
            </button>
          </>
        }
      >
        ต่อเน็ตได้เมื่อไร หน้านี้จะโหลดให้เอง สิ่งที่พิมพ์ค้างไว้ยังอยู่ครบ
      </StateScreen>
    </dialog>
  );
}
