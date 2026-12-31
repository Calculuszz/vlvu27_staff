import Image from "next/image";
import Link from "next/link";
import { foodStrip } from "@/components/food-strip";
import { heart, PixelArt, smallHeart } from "@/components/pixel-art";
import { Polaroid } from "@/components/polaroid";
import { TicketPaper } from "@/components/ticket";
import { arrow, mainButton, plainButton, sticker, Tag } from "@/components/ui";
import { latestHint, opensWhen, type PartnerHint } from "@/lib/hints/schema";
import { partnerRole } from "@/lib/messages/schema";
import { calledPartner, type PartnerProfile } from "@/lib/partner/schema";
import { initial } from "@/lib/staff/initial";

const day = (options: Intl.DateTimeFormatOptions, date: Date) =>
  new Intl.DateTimeFormat("th-TH", {
    day: "numeric",
    month: "long",
    ...options,
  }).format(date);

/** Something about the partner, or why it is not there. */
export function Fact({
  name,
  locked,
  wide,
  children,
}: {
  name: string;
  locked?: boolean;
  /** Over both columns. */
  wide?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <dt className="text-sm leading-[21px] text-ink-muted">{name}</dt>
      <dd className="leading-[25px] font-bold wrap-anywhere">
        {locked ? "เปิดวันเฉลย" : (children ?? "ยังไม่มีข้อมูล")}
      </dd>
    </div>
  );
}

/** The start of the last hint, or what there is to know about it. */
function Hint({ number, opens_on, state, body }: PartnerHint) {
  if (state === "read")
    return (
      <span className="line-clamp-2 font-hand text-[21px] leading-[34px] wrap-anywhere">
        {body}
      </span>
    );
  return (
    <span className="mt-0.5 block">
      {state === "new" && `ข้อที่ ${number} มาแล้ว ยังไม่ได้เปิด`}
      {state === "empty" && "คู่ยังไม่ได้เขียน"}
      {state === "locked" && `ข้อแรกมา ${opensWhen(opens_on)}`}
    </span>
  );
}

const pixels = "absolute stroke-[#fffbef]";

/** The page of a partner who has come, before and after the reveal. */
export function Profile({
  partner,
  several,
  hints,
}: {
  partner: PartnerProfile;
  /** Whether the visitor has two partners, so the page has to say which. */
  several: boolean;
  hints?: PartnerHint[];
}) {
  const { locked, nickname, reveal_at } = partner;
  const role = partnerRole(partner.my_role);
  const name = calledPartner(partner);
  const foods = partner.favorite_foods?.split(/, */).filter(Boolean) ?? [];
  const isLocked = (field: string) => locked.includes(field);
  const secretName = isLocked("nickname");
  const birthday =
    partner.birthday &&
    // A leap year, for 29 February.
    day({ timeZone: "UTC" }, new Date(`2000-${partner.birthday}T00:00:00Z`));

  return (
    <>
      <article className="relative -mx-2 -mt-5">
        <section className="relative px-6 pt-[15px] pb-[11px]">
          <TicketPaper className="bg-[#a585ae] [--end:15px] [--hole:-1px]" />
          <div className="relative bg-[#fffbef] pb-2">
            <div className="relative h-44 overflow-hidden bg-[#bcdad5] creased">
              <PixelArt {...heart} className={`${pixels} top-4 left-2.5`} />
              <PixelArt {...heart} className={`${pixels} top-4 right-2.5`} />
              <PixelArt
                {...smallHeart}
                side={5}
                className={`${pixels} top-28 left-[27px] max-[350px]:hidden`}
              />
            </div>
            <Polaroid
              size="partner"
              tone="blush"
              letter={initial(name)}
              picture={partner.photo ?? undefined}
              caption={name}
              className="absolute! top-2 left-[calc(50%-75px)] -rotate-3"
            />
            <Image
              src="/headphones.png"
              alt=""
              width={70}
              height={69}
              className={`idle-sway ${sticker} absolute top-[97px] right-2 rotate-10 max-[350px]:-right-3`}
            />
            <div className="px-1.5 pt-[13px] text-center">
              <p>{several ? role : "คู่ของคุณ"}</p>
              <h1 className="text-[32px] leading-[42px] font-bold text-balance wrap-break-word max-[350px]:text-[28px]">
                {name}
              </h1>
              <div className="flex justify-center">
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
          </div>
          <span className="absolute inset-x-7 -bottom-0.5 z-1 border-t-4 border-dotted border-[#fffbef]" />
        </section>
        <section
          aria-label="เกี่ยวกับคู่"
          className="relative -mt-px px-6 pt-[13px] pb-[15px]"
        >
          <TicketPaper className="bg-[#a585ae] [--hole:-1px] [--top:15px]" />
          <div className="relative bg-[#fffbef]">
            <dl className="grid grid-cols-2 gap-x-3.5 gap-y-2 px-[18px] py-2.5 max-[350px]:px-3">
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
              {!secretName && (
                <>
                  <Fact name="ชื่อเล่น">{nickname}</Fact>
                  <Fact name="ชื่อจริง">{partner.full_name}</Fact>
                </>
              )}
              {/* Not in the design, so only there once HR lets partners see them. */}
              {(birthday || isLocked("birthday")) && (
                <Fact name="วันเกิด" locked={isLocked("birthday")}>
                  {birthday}
                </Fact>
              )}
              {(partner.expectation || isLocked("expectation")) && (
                <Fact
                  name="อยากได้อะไรจากโครงการนี้"
                  locked={isLocked("expectation")}
                  wide
                >
                  {partner.expectation}
                </Fact>
              )}
            </dl>
            {secretName && (
              <dl className="flex min-h-11 items-center gap-2 bg-[#efe3ee] px-[18px] py-1 text-[15px] leading-7 font-semibold max-[350px]:px-3">
                <dt className="flex shrink-0 items-center gap-2">
                  <Image src="/icons/lock.svg" alt="" width={20} height={20} />
                  ชื่อเล่น
                </dt>
                <dd className="-ml-2">
                  เปิดวันเฉลย
                  {reveal_at &&
                    ` ${day({ timeZone: "Asia/Bangkok" }, new Date(reveal_at))}`}
                </dd>
              </dl>
            )}
          </div>
        </section>
      </article>

      {hints && (
        <Link
          data-card
          href={`/buddy/partner/hints?as=${partner.my_role}`}
          className="relative -mx-1.5 mt-5 flex min-h-[100px] -rotate-1 items-center gap-2 px-[23px] py-[18px]"
        >
          <span className="absolute inset-0 surface-paper-sun" />
          <Image
            src="/textures/washi.png"
            alt=""
            width={92}
            height={28}
            className="absolute -top-3.5 -right-3 rotate-20"
          />
          <span className="relative min-w-0 flex-1">
            <span className="block leading-6 font-bold">คำใบ้จากคู่</span>
            <Hint {...latestHint(hints)} />
          </span>
          <span className="relative">{arrow}</span>
        </Link>
      )}

      <section className="mt-4">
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
