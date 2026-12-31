import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Arriving } from "@/components/arriving";
import { Polaroid } from "@/components/polaroid";
import { Bar, SlowScreen } from "@/components/state-screen";
import { arrow, MainPage, plainButton, Tag } from "@/components/ui";
import { getAnnouncements } from "@/lib/announcements/data";
import { pictureUrl } from "@/lib/announcements/picture-url";
import type { Announcement } from "@/lib/announcements/schema";
import { changesOf } from "@/lib/announcements/when";
import { initial } from "@/lib/staff/initial";
import { requireStaff } from "@/lib/staff/current";
import { moment } from "@/lib/support/days";
import { Headline, Pager, When } from "./parts";
import { NewsTabs } from "./tabs";

export const metadata: Metadata = { title: "ประกาศ | Vid Luv Vid U" };

const papers = ["surface-paper", "surface-paper-kraft", "surface-paper-lilac"];
const tapes = [
  "/textures/washi-coral.png",
  "/textures/washi-dot.png",
  "/textures/washi.png",
];

function KindTag({ item }: { item: Announcement }) {
  const { changed } = changesOf(item);
  return (
    <span className="-ml-[3px] flex flex-wrap">
      {item.kind === "news" ? (
        <Tag tone="ok">ข่าวจาก HR</Tag>
      ) : (
        <Tag tone="busy">กิจกรรม onsite</Tag>
      )}
      {item.cancelled ? (
        <Tag tone="danger">ยกเลิกแล้ว</Tag>
      ) : (
        changed && <Tag tone="danger">เปลี่ยน{changed}</Tag>
      )}
    </span>
  );
}

function Card({ item, index }: { item: Announcement; index: number }) {
  return (
    <li>
      <Link
        data-card
        href={`/news/${item.id}`}
        className={`relative -mx-2.5 flex min-h-[149px] items-center gap-2 py-6 pr-[17px] pl-[25px] ${papers[index % papers.length]}`}
      >
        <Image
          src={tapes[index % tapes.length]!}
          alt=""
          width={92}
          height={28}
          className="absolute -top-1.5 -right-2.5 h-7 w-[92px] rotate-20 opacity-94"
        />
        <span className="min-w-0 flex-1 wrap-anywhere">
          <KindTag item={item} />
          <span className="block text-xl leading-[30px] font-bold">
            <Headline>{item.title}</Headline>
          </span>
          <span className="block text-[15px] leading-[23px]">
            {item.kind === "news" ? (
              moment(item.news_at)
            ) : item.cancelled ? (
              <s>
                <When event={{ ...item, previous_starts_at: null }} />
              </s>
            ) : (
              <>
                <When event={item} /> ที่ {item.place}
              </>
            )}
          </span>
        </span>
        {arrow}
      </Link>
    </li>
  );
}

/** The next event, larger than the rest. */
function NextCard({ item }: { item: Announcement }) {
  return (
    <li className="mb-[7px]">
      <Link
        data-card
        href={`/news/${item.id}`}
        className="relative -mx-3.5 flex min-h-[174.5px] items-center gap-1 pt-6 pr-[17px] pb-10 pl-[153px] surface-paper-sun"
      >
        <Polaroid
          size="card"
          letter={initial(item.title)}
          picture={item.picture ? pictureUrl(item.picture) : undefined}
          caption={item.title}
          className="absolute! -top-1.5 left-4 -rotate-4"
        />
        <span className="min-w-0 flex-1 wrap-anywhere">
          <KindTag item={item} />
          <span className="-mt-1 block text-[23px] leading-[38px] font-bold">
            <Headline>{item.title}</Headline>
          </span>
          <span className="block leading-6">
            <When event={item} />
          </span>
        </span>
        <span className="mt-4">{arrow}</span>
      </Link>
    </li>
  );
}

function Cards({ items, empty }: { items: Announcement[]; empty: string }) {
  const [first, ...rest] = items;
  if (!first) return <Empty title={empty} />;
  const next = first.upcoming ? first : undefined;
  return (
    <ul className="mt-[22px] flex flex-col gap-px">
      {next && <NextCard item={next} />}
      {(next ? rest : items).map((item, index) => (
        <Card key={item.id} item={item} index={index} />
      ))}
    </ul>
  );
}

function Empty({ title }: { title: string }) {
  return (
    <>
      <div className="relative -mx-6 h-[327px] shrink-0">
        <div className="absolute top-[51px] left-[143px] h-[225px] w-[313px] rotate-5 surface-paper-kraft" />
        <div className="absolute top-[60px] left-5 w-[312px] -rotate-4">
          <Pager label="ประกาศ" title="ไม่มีข้อความ" />
        </div>
      </div>
      <div className="relative -mx-3.5 px-[27px] pt-[33px] pb-7 surface-paper">
        <h2 className="text-[28px] leading-10 font-bold">{title}</h2>
        <p className="mt-1.5">เมื่อ HR ลงข่าวหรือกิจกรรมใหม่ จะขึ้นที่นี่และใน Overview</p>
      </div>
      <div className="mt-auto pt-8 pb-5">
        <Link href="/" className={`${plainButton} w-full`}>
          กลับไปหน้า Overview
        </Link>
      </div>
    </>
  );
}

async function News() {
  await requireStaff("/news");
  const items = await getAnnouncements();
  return (
    <NewsTabs
      all={<Cards items={items} empty="ยังไม่มีประกาศ" />}
      events={
        <Cards
          items={items.filter(({ kind }) => kind === "event")}
          empty="ยังไม่มีกิจกรรม onsite"
        />
      }
    />
  );
}

export default function NewsPage() {
  return (
    <MainPage title={<h1>ประกาศ</h1>}>
      <Arriving
        fallback={
          <>
            <Bar className="mt-[52px] h-[174px] w-full" />
            <Bar className="mt-4 h-[120px] w-full" />
            <Bar className="mt-6 h-[120px] w-full" />
            <SlowScreen />
          </>
        }
      >
        <News />
      </Arriving>
    </MainPage>
  );
}
