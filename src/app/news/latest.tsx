import { getAnnouncements } from "@/lib/announcements/data";
import type { Announcement } from "@/lib/announcements/schema";
import { changesOf } from "@/lib/announcements/when";
import { bangkokDay, moment } from "@/lib/support/days";
import { LatestCard } from "./latest-card";
import { Clock, Pager, Place, When } from "./parts";

/** The next onsite event, on the pager. */
export async function NextEvent() {
  const event = nextEvent(await getAnnouncements());
  if (!event?.starts_at) return <NoEvent />;

  const today = bangkokDay(event.starts_at) === bangkokDay(new Date());
  const { changed } = changesOf(event);
  const news = changed && `เปลี่ยน${changed}แล้ว`;
  return (
    <Pager
      size="overview"
      label={
        today
          ? ["วันนี้", news].filter(Boolean).join(" ")
          : news || "กิจกรรม onsite ครั้งหน้า"
      }
      strong={today || Boolean(news)}
      title={event.title}
      href={`/news/${event.id}`}
    >
      {today ? (
        <>
          <Clock event={event} /> ที่ {event.place}
        </>
      ) : (
        <When event={event} joint=" เวลา " />
      )}
      {!today && changesOf(event).place && (
        <>
          {" "}
          ที่ <Place event={event} />
        </>
      )}
    </Pager>
  );
}

function NoEvent() {
  return (
    <Pager size="overview" label="กิจกรรม onsite" title="ยังไม่มีนัดใหม่">
      <span className="font-medium">มีเมื่อไรจะขึ้นตรงนี้</span>
    </Pager>
  );
}

const nextEvent = (all: Announcement[]) => all.find((one) => one.upcoming);

/**
 * The latest announcement, for the front page of a system. Next to the pager it
 * leaves out the event that is already there, unless there is nothing else.
 * Without the pager, nothing shows while there is no announcement.
 */
export async function LatestAnnouncement({ pager }: { pager: boolean }) {
  const all = await getAnnouncements();
  const shown = pager ? nextEvent(all) : undefined;
  const latest =
    all
      .filter((one) => one !== shown)
      .toSorted((a, b) => Date.parse(b.news_at) - Date.parse(a.news_at))[0] ??
    shown;
  if (!latest) return pager ? <LatestCard title="ยังไม่มีประกาศ" /> : null;
  return (
    <LatestCard
      href="/news"
      title={latest.title}
      when={moment(latest.news_at)}
      cancelled={latest.cancelled}
    />
  );
}
