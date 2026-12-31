import Link from "next/link";
import { Page } from "@/components/ui";
import { buddyTabs } from "../tabs";

const parts = [
  { id: "chat", href: "/buddy/messages", label: "แชท" },
  { id: "letters", href: "/buddy/messages/letters", label: "จดหมายลับ" },
] as const;

/**
 * The bar, the two parts and the menu around the chat and the letters. The page
 * is as high as the screen, and `children` scroll by themselves, unless `scrolls`.
 */
export function MessagesFrame({
  current,
  title,
  action,
  scrolls = false,
  waiting,
  tabs = buddyTabs,
  children,
}: {
  current: (typeof parts)[number]["id"];
  title: React.ReactNode;
  action?: React.ReactNode;
  /** An ordinary page, for the letters. The chat scrolls by itself. */
  scrolls?: boolean;
  /** See Page. */
  waiting?: boolean;
  tabs?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Page
      fixed={!scrolls}
      waiting={waiting}
      title={title}
      back={{ href: "/buddy", label: "กลับไปหน้าแรกของ Buddy&Budder" }}
      action={action}
      // A keyboard on the screen leaves no room for these (see use-screen.ts).
      tabs={<div className="contents in-data-typing:hidden">{tabs}</div>}
    >
      <nav
        data-parts
        aria-label="ข้อความ"
        className={`flex shrink-0 gap-1 px-4 in-data-typing:hidden ${scrolls ? "-mx-6 -mt-[18px]" : ""}`}
      >
        {parts.map(({ id, href, label }) => (
          <Link
            key={id}
            href={href}
            aria-current={id === current ? "page" : undefined}
            className={`relative flex min-h-[54px] flex-1 items-center justify-center leading-6 surface-label-plain before:filter-none! short:min-h-11 ${id === current ? "font-bold" : "font-semibold"}`}
          >
            {id === current && (
              // Named, so that it slides over from the other part, under the words.
              <span className="absolute! -inset-px surface-label-main [view-transition-name:part-mark]" />
            )}
            <span
              className="relative"
              style={{ viewTransitionName: `part-${id}` }}
            >
              {label}
            </span>
          </Link>
        ))}
      </nav>
      {children}
    </Page>
  );
}
