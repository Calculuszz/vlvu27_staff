import { Pager, When } from "@/app/news/parts";
import { LatestCard } from "@/app/news/latest-card";
import type {
  AdminAnnouncement,
  AnnouncementInput,
} from "@/lib/announcements/schema";
import { changesOf, startOf } from "@/lib/announcements/when";

/** What Staff will see of an announcement on their phones. */
export function Preview({
  draft,
  live,
  waiting,
}: {
  draft: Omit<AnnouncementInput, "id">;
  /** The version that Staff see now. */
  live?: AdminAnnouncement;
  /** Stands in for a time that is missing or wrong. */
  waiting?: string;
}) {
  if (draft.kind === "news")
    return (
      <LatestCard
        title={draft.title.trim() || "[หัวข้อข่าว]"}
        when="วันนี้ [เวลาที่ลง]"
      />
    );

  const { day, clock, place } = draft;
  const event = {
    starts_at: day && clock && !waiting ? startOf(day, clock) : null,
    previous_starts_at:
      live?.day && live.clock ? startOf(live.day, live.clock) : null,
    place: place.trim(),
    previous_place: live && place.trim() ? live.place : null,
  };
  const { changed } = changesOf(event);
  return (
    <Pager
      label={changed ? `เปลี่ยน${changed}แล้ว` : "กิจกรรม onsite ครั้งหน้า"}
      strong={Boolean(changed)}
      title={draft.title.trim() || "[ชื่อกิจกรรม]"}
    >
      {event.starts_at ? (
        <When event={event} joint=" เวลา " />
      ) : (
        (waiting ?? "[วันและเวลา]")
      )}
    </Pager>
  );
}
