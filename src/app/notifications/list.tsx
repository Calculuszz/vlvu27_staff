"use client";

import Link from "next/link";
import { Notice, arrow, quietButton } from "@/components/ui";
import Image from "next/image";
import { type Notification, whenOf, wordsOf } from "@/lib/notifications/schema";
import { markRead, useNotifications } from "@/lib/notifications/store";
import { bangkokDay } from "@/lib/support/days";
import { Picture } from "./pictures";

function Row({ item, now }: { item: Notification; now: Date }) {
  const { title, detail, href } = wordsOf(item);
  const unread = item.is_unread;
  return (
    <li>
      <Link
        href={href}
        className={`-mx-2 flex min-h-[108px] items-center gap-2.5 py-3 pr-4 pl-3 ${unread ? "surface-paper" : "surface-paper-cream"}`}
      >
        <span className="relative grid h-[72px] w-[78px] shrink-0 place-items-center">
          <Picture
            kind={item.kind}
            className={unread ? "" : "opacity-75 grayscale-[.55]"}
          />
          {unread && (
            <span className="absolute top-0 left-0.5 size-3.5 rounded-full bg-danger outline-2 outline-[#fffbef]">
              <span className="sr-only">ใหม่</span>
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 wrap-anywhere">
          <span
            className={`block text-lg leading-[27px] ${unread ? "font-bold" : "font-semibold"}`}
          >
            {title}
          </span>
          <span className="line-clamp-2 text-[15px] leading-[23px]">
            {detail}
          </span>
          <span className="block text-sm leading-[22px] text-ink-muted">
            {whenOf(item, now)}
          </span>
        </span>
        {arrow}
      </Link>
    </li>
  );
}

const nothing = (
  <Notice
    title="ยังไม่มีแจ้งเตือน"
    picture={
      <div className="relative -mt-7 h-[330px] shrink-0">
        <div className="absolute top-[88px] -left-16 h-[210px] w-[330px] -rotate-5 surface-paper-sun" />
        <Image
          src="/mailbox.png"
          alt=""
          width={218}
          height={212}
          loading="eager"
          className="absolute top-[58px] left-[calc(50%-105px)] h-auto w-[218px] idle-sway rotate-2 drop-shadow-[0_3px_3px_#3a223059]"
        />
      </div>
    }
    main={{ href: "/buddy/messages", label: "ทักคู่ก่อนเลย" }}
  >
    เมื่อคู่ทักมา มีภารกิจใหม่ หรือได้จดหมาย จะขึ้นที่หน้านี้
  </Notice>
);

/** `initial` is what the page was loaded with, until the browser knows more. */
export function NotificationList({
  initial,
  loadedAt,
}: {
  initial: Notification[];
  loadedAt: string;
}) {
  const latest = useNotifications();
  const items = latest?.items ?? initial;
  const now = latest?.at ?? new Date(loadedAt);
  if (items.length === 0) return nothing;

  const today = bangkokDay(now);
  const isToday = (item: Notification) => bangkokDay(item.happened_at) >= today;
  const groups = [
    { title: "วันนี้", items: items.filter(isToday) },
    { title: "ก่อนหน้านี้", items: items.filter((item) => !isToday(item)) },
  ].filter((group) => group.items.length > 0);
  const unread = items.filter(({ is_unread }) => is_unread);
  return (
    <div className="-mt-3 flex flex-col gap-4">
      {groups.map((group, index) => (
        <section key={group.title}>
          <div className="flex min-h-12 items-center justify-between">
            <h2 className="text-[21px] leading-8 font-bold">{group.title}</h2>
            {index === 0 && unread.length > 0 && (
              <button
                type="button"
                className={quietButton}
                onClick={() => {
                  // What came in since the list was made stays new.
                  const until = items[0]!.happened_at;
                  markRead(
                    unread.map(({ id }) => id),
                    until,
                  ).catch(() => {});
                }}
              >
                อ่านทั้งหมดแล้ว
              </button>
            )}
          </div>
          <ul className="mt-1 flex flex-col">
            {group.items.map((item) => (
              <Row key={item.id} item={item} now={now} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
