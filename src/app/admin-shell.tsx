import Image from "next/image";
import { OfflineStrip } from "@/components/offline-strip";

/** Every admin page: the logo, the name of the system and its menu on the left. */
export function AdminShell({
  title,
  nav,
  children,
}: {
  title: React.ReactNode;
  nav: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-[1280px] lg:flex">
      <aside className="px-5 pt-4 lg:w-[268px] lg:shrink-0">
        <div className="flex items-center gap-4 lg:flex-col lg:items-start lg:gap-2">
          <Image
            src="/logo.png"
            alt="Vid Luv Vid U"
            width={113}
            height={116}
            priority
            className="h-auto w-16 lg:w-[113px]"
          />
          <p className="text-[21px] leading-8 lg:px-2">{title}</p>
        </div>
        {nav}
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-6 pb-16 lg:pt-7 lg:pr-9 lg:pl-2">
        <OfflineStrip />
        {children}
      </main>
    </div>
  );
}
