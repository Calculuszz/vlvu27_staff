import Image from "next/image";
import Link from "next/link";
import { foodStrip } from "@/components/food-strip";
import { Polaroid } from "@/components/polaroid";
import { mainButton, plainButton, sticker, Tag } from "@/components/ui";
import { partnerRole } from "@/lib/messages/schema";
import type { PartnerProfile } from "@/lib/partner/schema";
import { initial } from "@/lib/staff/initial";

const day = (options: Intl.DateTimeFormatOptions, date: Date) =>
  new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "long",
    ...options,
  }).format(date);

/** Something about the partner, or why it is not there. */
function Fact({
  name,
  locked,
  lockedText = "เปิดวันเฉลย",
  children,
}: {
  name: string;
  locked?: boolean;
  lockedText?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm leading-[22px] text-ink-muted">{name}</dt>
      <dd className="mt-[0.6px] font-semibold wrap-anywhere">
        {locked ? (
          <span className="flex items-start gap-1.5">
            <Image
              src="/icons/lock.svg"
              alt=""
              width={20}
              height={20}
              className="mt-[3.2px] shrink-0"
            />
            {lockedText}
          </span>
        ) : (
          (children ?? "ยังไม่มีข้อมูล")
        )}
      </dd>
    </div>
  );
}

/** The page of a partner who has come, before and after the reveal. */
export function Profile({
  partner,
  several,
}: {
  partner: PartnerProfile;
  /** Whether the visitor has two partners, so the page has to say which. */
  several: boolean;
}) {
  const { alias, hint, locked, nickname, reveal_at } = partner;
  const role = partnerRole(partner.my_role);
  // Someone who never came has no alias, also after the reveal.
  const name = alias ?? nickname ?? role;
  const foods = partner.favorite_foods?.split(/, */).filter(Boolean) ?? [];
  const isLocked = (field: string) => locked.includes(field);
  const secretName = isLocked("nickname");
  const birthday =
    partner.birthday &&
    // A leap year, for 29 February.
    day({ timeZone: "UTC" }, new Date(`2000-${partner.birthday}T00:00:00Z`));

  return (
    <>
      <section className="relative -mt-7 min-h-[221.3px] pt-[48.8px] pb-3 pl-[172px] max-[360px]:pl-[158px]">
        <div className="absolute top-[8.3px] left-[80.6px] h-[181.4px] w-[340.8px] rotate-3 surface-paper-lilac" />
        <Polaroid
          size="partner"
          tone="blush"
          letter={initial(name)}
          picture={partner.photo ?? undefined}
          caption={name}
          className="absolute! top-[18.3px] -left-1 -rotate-4 max-[360px]:-left-4"
        />
        <Image
          src="/headphones.png"
          alt=""
          width={62}
          height={61}
          className={`idle-sway ${sticker} absolute top-[144px] left-[108px] rotate-10 max-[360px]:left-24`}
        />
        <div className="relative">
          <p>{several ? role : "คู่ของคุณ"}</p>
          <h1 className="mt-[0.5px] text-[26px] leading-[38px] font-bold wrap-break-word">
            {name}
          </h1>
          <div className="-mt-[0.8px] -ml-1">
            <Tag tone="ok">
              <Image
                src="/icons/check-ok.svg"
                alt=""
                width={17}
                height={17}
                className="mr-1.5 shrink-0"
              />
              จับคู่แล้ว
            </Tag>
          </div>
        </div>
      </section>

      <section className="relative -mx-2.5 min-h-[117.5px] px-6 pt-[29.5px] pb-[30px] surface-paper-sun">
        <h2 className="leading-6 font-bold">คำใบ้จากคู่</h2>
        {hint ? (
          <p className="-mt-[0.3px] font-hand text-xl leading-8 wrap-break-word whitespace-pre-line">
            {hint}
          </p>
        ) : (
          <p className="mt-0.5">
            {isLocked("hint") ? "เปิดวันเฉลย" : "คู่ยังไม่ได้เขียน"}
          </p>
        )}
      </section>

      <section
        aria-label="เกี่ยวกับคู่"
        className="-mx-1.5 mt-[5.2px] px-[22px] pt-[58.2px] pb-[27.2px] surface-page"
      >
        <dl className="grid grid-cols-2 gap-x-4 gap-y-[7.4px]">
          <Fact name="ฝ่าย" locked={isLocked("department")}>
            {partner.department}
          </Fact>
          <Fact name="คณะ" locked={isLocked("faculty")}>
            {partner.faculty}
          </Fact>
          <Fact name="ชั้นปี" locked={isLocked("year")}>
            {partner.year}
          </Fact>
          <Fact name="ภาค" locked={isLocked("major")}>
            {partner.major}
          </Fact>
        </dl>
        <dl className="mt-[7.2px] flex flex-col gap-[7.4px] border-t-2 border-[#a9c1cc] pt-[10.2px]">
          <Fact
            name="ชื่อเล่น"
            locked={secretName}
            lockedText={
              reveal_at
                ? `เปิดได้วันเฉลย ${day({ timeZone: "Asia/Bangkok" }, new Date(reveal_at))}`
                : "เปิดได้วันเฉลย"
            }
          >
            {nickname}
          </Fact>
          {!secretName && <Fact name="ชื่อจริง">{partner.full_name}</Fact>}
          {/* Not in the design, so only there once HR lets partners see them. */}
          {(birthday || isLocked("birthday")) && (
            <Fact name="วันเกิด" locked={isLocked("birthday")}>
              {birthday}
            </Fact>
          )}
          {(partner.expectation || isLocked("expectation")) && (
            <Fact name="อยากได้อะไรจากโครงการนี้" locked={isLocked("expectation")}>
              {partner.expectation}
            </Fact>
          )}
        </dl>
      </section>

      <section className="mt-[16.6px]">
        <h2 className="text-[21px] leading-8 font-bold">ของที่ชอบกิน</h2>
        {foods.length > 0 ? (
          <ul className="mt-[3.4px] flex flex-wrap gap-x-1 gap-y-1.5">
            {foods.map((food, index) => (
              <li
                key={food}
                className={`min-h-[45px] max-w-full px-5 pt-[9.8px] pb-[9.2px] wrap-anywhere ${foodStrip(index)}`}
              >
                {food}
              </li>
            ))}
          </ul>
        ) : (
          <p>
            {isLocked("favorite_foods")
              ? "เปิดวันเฉลย"
              : "คู่ยังไม่ได้บอก ลองถามในแชทได้"}
          </p>
        )}
      </section>

      <div className="-mx-1.5 mt-auto flex gap-2.5 pt-[18px] pb-1">
        <Link
          href={`/buddy/messages?chat=${partner.pair_id}`}
          className={`${plainButton} flex-[153_1_153px] px-2!`}
        >
          ทักแชท
        </Link>
        <Link
          href="/buddy/messages/letters"
          className={`${mainButton} flex-[191_1_191px] px-2!`}
        >
          เขียนจดหมาย
        </Link>
      </div>
    </>
  );
}
