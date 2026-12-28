import Image from "next/image";
import Link from "next/link";

const linkClass = "flex min-h-12 items-center px-5 font-semibold";
/** Pages that are not built yet. Turn each into a link when its page exists. */
const upcoming = [
  "ผลสรุป",
  "ความเห็นนิรนาม",
  "คำขอคุยกับ HR",
  "คำขอบคุณ",
  "You Said, We Did",
];

export default function CareAdminLayout({
  children,
}: LayoutProps<"/care/admin">) {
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
          <p className="font-head text-[21px] leading-8 lg:px-2">
            Mental Health
          </p>
        </div>
        <nav
          aria-label="Mental Health Admin"
          className="mt-2 flex flex-wrap lg:flex-col lg:flex-nowrap"
        >
          <Link
            href="/care/admin/surveys"
            className="flex min-h-[50px] items-center px-5 font-bold surface-label-main"
          >
            แบบสอบถาม
          </Link>
          <ul className="contents text-ink-muted">
            {upcoming.map((name) => (
              <li key={name} className={`${linkClass} max-lg:hidden`}>
                {name}
              </li>
            ))}
          </ul>
          <Link href="/" className={`${linkClass} hover:underline lg:mt-5`}>
            กลับไปหน้า Staff
          </Link>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 px-4 pt-6 pb-16 lg:pt-7 lg:pr-9 lg:pl-2">
        {children}
      </main>
    </div>
  );
}
