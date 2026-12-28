"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";

function subscribe(change: () => void) {
  addEventListener("online", change);
  addEventListener("offline", change);
  return () => {
    removeEventListener("online", change);
    removeEventListener("offline", change);
  };
}

function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
}

const clock = new Intl.DateTimeFormat("th-TH", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

/** Goes under the header. Says how old the page is once the connection drops. */
export function OfflineStrip() {
  const online = useOnline();
  const [loadedAt, setLoadedAt] = useState<string>();
  useEffect(() => {
    const time = clock.format(new Date()).replace(":", ".");
    const drop = () => setLoadedAt(time);
    addEventListener("offline", drop);
    return () => removeEventListener("offline", drop);
  }, []);

  return (
    <div role="status" className="relative mx-auto w-full max-w-[480px]">
      {!online && (
        <p className="flex min-h-11 items-center justify-center gap-2 bg-[url(/textures/strip-kraft.png)] bg-size-[100%_100%] px-4 pt-3 pb-2 text-[15px] leading-[22px]">
          <Image
            src="/icons/wifi-slash.svg"
            alt=""
            width={20}
            height={20}
            unoptimized
          />
          ออฟไลน์อยู่{loadedAt && ` นี่คือข้อมูลเมื่อ ${loadedAt} น.`}
        </p>
      )}
    </div>
  );
}
