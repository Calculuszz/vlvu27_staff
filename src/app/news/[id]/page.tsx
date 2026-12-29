import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Polaroid } from "@/components/polaroid";
import { Bar, SlowScreen } from "@/components/state-screen";
import { arrow, MainPage, mainButton, sticker, Tag } from "@/components/ui";
import { getAnnouncement } from "@/lib/announcements/data";
import { pictureUrl } from "@/lib/announcements/picture-url";
import type { Announcement } from "@/lib/announcements/schema";
import { calendarPage, changesOf } from "@/lib/announcements/when";
import { requireStaff } from "@/lib/staff/current";
import { initial } from "@/lib/staff/initial";
import { bangkokDay, clock, dayName, moment } from "@/lib/support/days";
import { Opened } from "./opened";
import { Clock, Headline, Place } from "../parts";

export const metadata: Metadata = { title: "ประกาศ | Vid Luv Vid U" };

const onsite = (
  <>
    กิจกรรม <span className="font-head font-bold">onsite</span>
  </>
);

/** The calendar, and the title with the time next to it. */
function Header({ event, start }: { event: Announcement; start: string }) {
  const { weekday, day, month } = calendarPage(start);
  const { cancelled, previous_starts_at: before } = event;
  const changes = changesOf(event);
  return (
    <section className="relative -mx-6 -mt-[12.5px] flex items-start pl-1">
      <div className="absolute -top-[7.5px] -right-12 left-[163px] h-[194px] rotate-6 surface-paper-teal" />
      <div className="relative h-[171px] w-40 shrink-0 text-center surface-paper">
        <p className="absolute inset-x-[21px] top-[11.5px] bg-ci-coral leading-[34px] font-bold">
          {month}
        </p>
        <p className="absolute inset-x-0 top-[49px] font-head text-[72px] leading-[82px] font-bold">
          {day}
        </p>
        <p className="absolute inset-x-0 top-[130px] leading-6 font-bold">
          {weekday}
        </p>
        {cancelled && (
          <Image
            src="/cross.svg"
            alt=""
            width={128}
            height={158}
            className="absolute top-[6.5px] left-4"
          />
        )}
      </div>
      <div className="relative mt-[10.5px] mr-[2.5px] -ml-[15.5px] flex min-h-[150px] min-w-0 flex-1 flex-col items-start justify-center py-5 pr-4 pl-[30px] wrap-anywhere surface-paper">
        {(cancelled || changes.changed) && (
          <span className="-mt-1.5 -ml-[3px]">
            <Tag tone="danger">
              {cancelled ? "ยกเลิกแล้ว" : `เปลี่ยน${changes.changed}`}
            </Tag>
          </span>
        )}
        <h1
          className={`font-bold ${cancelled || changes.changed ? "text-[25px] leading-[34px]" : "text-[27px] leading-[38px]"}`}
        >
          <Headline>{event.title}</Headline>
        </h1>
        {cancelled ? (
          <p className="leading-7">
            <s>{clock(start)} น.</s>
          </p>
        ) : (
          <>
            {before && changes.day && (
              <p className="leading-6">
                <span className="sr-only">เดิม </span>
                <s>
                  {dayName(bangkokDay(before))} {clock(before)} น.
                </s>
              </p>
            )}
            <p className="text-xl leading-[30px] font-bold">
              {changes.day ? `${clock(start)} น.` : <Clock event={event} />}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

function Fact({
  icon,
  name,
  children,
}: {
  icon: string;
  name: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative pl-[34px]">
      <dt className="text-sm leading-[22px] text-ink-muted">
        {" "}
        <Image
          src={`/icons/${icon}.svg`}
          alt=""
          width={22}
          height={22}
          className="absolute top-0 left-0"
        />
        {name}
      </dt>
      <dd className="leading-7 font-semibold wrap-anywhere whitespace-pre-line">
        {children}
      </dd>
    </div>
  );
}

function Event({ event }: { event: Announcement }) {
  const { changed, same } = changesOf(event);
  return (
    <>
      <section className="relative -mx-2.5 mt-[13.5px] min-h-[266px] px-[22px] pt-[58px] pb-[34px] surface-page">
        <Image
          src="/textures/washi.png"
          alt=""
          width={92}
          height={28}
          className="absolute -top-3 -right-[15px] h-7 w-[92px] rotate-20 opacity-94"
        />
        <dl className="flex flex-col gap-3">
          <Fact icon="map-pin" name="สถานที่">
            <Place event={event} />
          </Fact>
          <Fact icon="users" name="ใครไปได้บ้าง">
            Staff ทุกคน
          </Fact>
          {event.body && (
            <Fact icon="note-pencil" name="เตรียมอะไรไปบ้าง">
              {event.body}
            </Fact>
          )}
        </dl>
      </section>
      <div className="relative -mx-6 h-[290px] shrink-0">
        <div className="absolute top-[49px] -left-[41px] h-[229px] w-[272px] -rotate-4 surface-paper-sun" />
        <Polaroid
          size="page"
          letter={initial(event.title)}
          picture={event.picture ? pictureUrl(event.picture) : undefined}
          caption={event.title}
          className="absolute! top-[29px] left-[calc(50%-105px)] rotate-3"
        />
      </div>
      <p className="relative -mx-2.5 min-h-[104px] px-[23px] py-[26px] text-[15px] leading-6 surface-paper">
        {changed && event.changed_at
          ? `HR แก้${changed}เมื่อ${moment(event.changed_at)}${same && ` ส่วน${same}เหมือนเดิม`}`
          : "ถ้าเวลาหรือสถานที่เปลี่ยน HR จะแก้ในหน้านี้ และเพจเจอร์จะเตือนที่ Overview"}
      </p>
    </>
  );
}

function CancelledEvent({ reason }: { reason: string | null }) {
  return (
    <>
      <div className="relative -mx-3.5 mt-[23.5px] min-h-[176px] px-[27px] pt-8 pb-[33px] wrap-anywhere surface-paper">
        <h2 className="text-[28px] leading-10 font-bold">นัดนี้ไม่มีแล้ว</h2>
        {reason && <p className="mt-[7px] whitespace-pre-line">{reason}</p>}
        <p className="mt-2">ถ้านัดใหม่เมื่อไร จะขึ้นบนเพจเจอร์ใน Overview</p>
      </div>
      <Link
        href="/news"
        className="relative -mx-3.5 mt-3 flex min-h-[118px] items-center gap-3.5 pr-5 pl-5 surface-paper"
      >
        <Image
          src="/paper-plane.png"
          alt=""
          width={78}
          height={66}
          className={`idle-fly ${sticker} w-[78px] -rotate-6`}
        />
        <span className="min-w-0 flex-1">
          <span className="block text-xl leading-[30px] font-bold">
            ประกาศทั้งหมด
          </span>
          <span className="block text-[15px] leading-[23px]">
            ดูว่ามีนัดอื่นอีกไหม
          </span>
        </span>
        {arrow}
      </Link>
      <div className="mt-auto pt-8 pb-5">
        <Link href="/" className={`${mainButton} w-full`}>
          กลับไปหน้า Overview
        </Link>
      </div>
    </>
  );
}

function News({ item }: { item: Announcement }) {
  return (
    <article className="relative -mx-3.5 px-[27px] py-7 wrap-anywhere surface-paper">
      <Image
        src="/textures/washi-coral.png"
        alt=""
        width={92}
        height={28}
        className="absolute -top-0.5 -right-2.5 h-7 w-[92px] rotate-20 opacity-94"
      />
      <span className="-ml-[3px] block">
        <Tag tone="ok">ข่าวจาก HR</Tag>
      </span>
      <h1 className="text-[28px] leading-10 font-bold">
        <Headline>{item.title}</Headline>
      </h1>
      <p className="text-[15px] leading-[23px] text-ink-muted">
        {moment(item.news_at)}
      </p>
      <p className="mt-4 whitespace-pre-line">{item.body}</p>
    </article>
  );
}

async function Details({ params }: Pick<PageProps<"/news/[id]">, "params">) {
  const { id } = await params;
  await requireStaff(`/news/${id}`);
  const item = await getAnnouncement(id);
  if (!item) notFound();

  if (!item.starts_at)
    return (
      <MainPage
        title="ข่าวจาก HR"
        back={{ href: "/news", label: "กลับไปหน้าประกาศ" }}
      >
        <News item={item} />
      </MainPage>
    );
  return (
    <MainPage title={onsite}>
      <Opened id={item.id} />
      <Header event={item} start={item.starts_at} />
      {item.cancelled ? (
        <CancelledEvent reason={item.cancel_reason} />
      ) : (
        <Event event={item} />
      )}
    </MainPage>
  );
}

export default function AnnouncementPage({ params }: PageProps<"/news/[id]">) {
  return (
    <Suspense
      fallback={
        <MainPage title="ประกาศ" waiting>
          <Bar className="h-[150px] w-full" />
          <Bar className="mt-8 h-[266px] w-full" />
          <SlowScreen />
        </MainPage>
      }
    >
      <Details params={params} />
    </Suspense>
  );
}
