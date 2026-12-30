"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { heart, PixelArt } from "@/components/pixel-art";
import { Polaroid } from "@/components/polaroid";
import { Bar } from "@/components/state-screen";
import { TicketPaper } from "@/components/ticket";
import { mainButton, plainButton, quietButton, sticker } from "@/components/ui";
import { partnerRole } from "@/lib/messages/schema";
import { calledPartner, type PartnerProfile } from "@/lib/partner/schema";
import { timeLeft, useNow } from "@/lib/reveal/countdown";
import { isRevealed, ticketName } from "@/lib/reveal/tickets";
import { keepTorn, useTorn } from "@/lib/reveal/torn";
import { initial } from "@/lib/staff/initial";
import { bangkokDay, clock, shortDay } from "@/lib/support/days";
import { Fact } from "../partner/profile";
import { PixelNumber, PixelQuestion } from "./digits";
import { LockedStrip, TearStrip, TornPaper } from "./strip";

const looks = {
  Buddy: { color: "bg-[#a585ae]", tone: "blush" },
  Budder: { color: "bg-[#5fa39f]", tone: "sun" },
} as const;

/** Paper that flies out of the ticket: the color, and how far to go. */
const bits: [string, number, number][] = [
  ["#d9553e", -170, -60],
  ["#a585ae", -120, -130],
  ["#f3c453", -60, -150],
  ["#5fa39f", 20, -160],
  ["#d9553e", 80, -140],
  ["#a585ae", 140, -100],
  ["#f3c453", 170, -30],
  ["#5fa39f", -160, 50],
  ["#f3c453", -110, 120],
  ["#a585ae", 160, 70],
  ["#d9553e", 110, 130],
  ["#5fa39f", -20, 150],
];

/** The picture at the top of a ticket, on its green paper. */
const Art = ({ children }: { children: React.ReactNode }) => (
  <div className="relative grid h-[196px] place-items-center overflow-hidden bg-[#bcdad5] creased">
    {children}
  </div>
);

function Clock({ parts }: { parts: [string, number | undefined][] }) {
  return (
    <div role="timer" aria-label="เวลาที่เหลือ">
      <dl className="mt-3 grid grid-cols-3 border-t-2 border-dashed border-[#d9c6be] pt-2.5">
        {parts.map(([name, value]) => (
          <div
            key={name}
            className="flex flex-col-reverse not-first:border-l-2 not-first:border-dashed not-first:border-[#d9c6be]"
          >
            <dt className="text-sm leading-[21px] text-ink-muted">{name}</dt>
            <dd className="font-head text-[28px] leading-9 font-bold tabular-nums">
              {value === undefined ? "--" : String(value).padStart(2, "0")}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Before the reveal, with or without a day. */
function Waiting({ ticket }: { ticket: PartnerProfile }) {
  const now = useNow();
  const router = useRouter();
  const [asked, setAsked] = useState(0);
  const at = ticket.reveal_at;
  const left = at && now !== null ? timeLeft(at, now) : undefined;
  const due = left?.due ?? false;

  // The time has come on this device, and only the database knows if it really
  // has. Everyone waits for the same second, so not all of them ask at once.
  useEffect(() => {
    if (!due) return;
    const wait = Math.min(60, 2 ** asked) + Math.random() * 3;
    const timer = setTimeout(() => {
      router.refresh();
      setAsked(asked + 1);
    }, wait * 1000);
    return () => clearTimeout(timer);
  }, [due, asked, router]);

  if (!at)
    return (
      <>
        <Art>
          <PixelQuestion side={20} />
        </Art>
        <div className="px-2.5 pt-[17px] text-center">
          <p>คู่ของคุณคือใคร</p>
          <h1 className="text-[26px] leading-[38px] font-bold text-balance">
            รอ HR บอกวันเฉลย
          </h1>
          <p className="mt-1.5 text-balance">พอมีวันแล้ว ตัวเลขนับถอยหลังจะขึ้นตรงนี้</p>
        </div>
      </>
    );
  return (
    <>
      <Art>
        {due ? (
          <PixelQuestion side={20} />
        ) : left ? (
          <div className="grid justify-items-center gap-1.5 pt-1">
            <PixelNumber value={left.count} side={23} width={230} />
            <b className="text-lg">
              <span className="sr-only">อีก {left.count} </span>
              {left.unit}
            </b>
          </div>
        ) : (
          <Bar className="h-24 w-40" />
        )}
      </Art>
      <div className="px-2.5 pt-[9px] text-center">
        <p>{due ? "กำลังเปิดตั๋ว รอสักครู่" : "อีกไม่นานจะได้รู้ว่า"}</p>
        <h1 className="text-[25px] leading-9 font-bold text-balance wrap-anywhere">
          {calledPartner(ticket)} คือใคร
        </h1>
        <Clock
          parts={[
            ["ชั่วโมง", left?.hours],
            ["นาที", left?.minutes],
            ["วินาที", left?.seconds],
          ]}
        />
      </div>
    </>
  );
}

/** Who the partner is. */
function Person({ ticket, fresh }: { ticket: PartnerProfile; fresh: boolean }) {
  const { alias, nickname, full_name } = ticket;
  const title = useRef<HTMLHeadingElement>(null);
  // What was pressed is gone, so whoever cannot see the page goes on from here.
  useEffect(() => {
    if (fresh) title.current?.focus({ preventScroll: true });
  }, [fresh]);
  const hearts = "absolute top-[13px] stroke-[#fffbef]";
  return (
    <>
      <div className="relative h-[82px] overflow-hidden bg-[#bcdad5] creased">
        <PixelArt {...heart} side={8} className={`${hearts} left-3`} />
        <PixelArt {...heart} side={8} className={`${hearts} right-3`} />
      </div>
      <div className="px-2.5 pt-2 pb-3 text-center">
        <p className="wrap-anywhere">
          {alias ?? partnerRole(ticket.my_role)} ตัวจริงคือ
        </p>
        <h1
          ref={title}
          tabIndex={-1}
          className={`text-[46px] leading-[62px] font-bold text-balance wrap-anywhere outline-none max-[350px]:text-[38px] ${fresh ? "reveal-name" : ""}`}
        >
          {nickname ?? full_name ?? calledPartner(ticket)}
        </h1>
        {nickname && full_name && <p className="wrap-anywhere">{full_name}</p>}
        <dl className="mt-2.5 grid grid-cols-2 gap-x-3.5 gap-y-2 border-t-2 border-dashed border-[#d9c6be] px-2 pt-2.5 text-left">
          <Fact name="ฝ่าย">{ticket.department}</Fact>
          <Fact name="คณะ">{ticket.faculty}</Fact>
          <Fact name="ชั้นปี">{ticket.year}</Fact>
          <Fact name="ภาค">{ticket.major}</Fact>
        </dl>
      </div>
    </>
  );
}

function Photo({ ticket, fresh }: { ticket: PartnerProfile; fresh: boolean }) {
  const name = ticket.nickname ?? ticket.full_name ?? calledPartner(ticket);
  return (
    <div aria-hidden>
      <Polaroid
        size="large"
        tone={looks[ticketName(ticket)].tone}
        letter={initial(name)}
        picture={ticket.photo ?? undefined}
        caption={name}
        className={`absolute! top-2.5 left-[calc(50%-89px)] -rotate-4 ${fresh ? "reveal-photo" : ""}`}
      />
      <Image
        src="/sparkle.png"
        alt=""
        width={76}
        height={76}
        className={`idle-twinkle ${sticker} absolute top-1 right-3 z-3 rotate-10 max-[350px]:right-0`}
      />
      <Image
        src="/heart.png"
        alt=""
        width={72}
        height={68}
        className={`idle-beat ${sticker} absolute top-[150px] left-7 z-3 -rotate-12 max-[350px]:left-2`}
      />
      {fresh &&
        bits.map(([color, x, y]) => (
          <span
            key={`${x} ${y}`}
            className="absolute top-28 left-1/2 z-3 size-3 reveal-bit"
            style={
              {
                background: color,
                "--x": `${x}px`,
                "--y": `${y}px`,
              } as React.CSSProperties
            }
          />
        ))}
    </div>
  );
}

/** One ticket. `open` once it was torn, now or on an earlier visit. */
function Ticket({
  ticket,
  open,
  fresh,
  behind,
  onTear,
}: {
  ticket: PartnerProfile;
  open: boolean;
  /** It was torn just now. */
  fresh: boolean;
  /** The ticket that is still to come. */
  behind?: PartnerProfile;
  onTear: () => void;
}) {
  const [pulled, setPulled] = useState(0);
  const { color } = looks[ticketName(ticket)];
  const revealed = isRevealed(ticket);
  const at = ticket.reveal_at;
  return (
    <article className="@container relative -mx-2 -mt-2.5">
      {behind && !open && (
        <div className="absolute inset-0 rotate-[3.5deg]">
          <TicketPaper
            className={`${looks[ticketName(behind)].color} [--hole:-1px]`}
          />
        </div>
      )}
      {open && <Photo ticket={ticket} fresh={fresh} />}
      {!revealed ? (
        <LockedStrip color={color}>
          {at
            ? `เปิด ${shortDay(bangkokDay(at))} ${clock(at)} น.`
            : "ยังไม่ถึงเวลาเปิด"}
        </LockedStrip>
      ) : (
        (!open || fresh) && (
          <TearStrip
            color={color}
            off={open}
            pulled={pulled}
            onPull={setPulled}
            onTear={onTear}
          />
        )
      )}
      {revealed && !open && pulled === 0 && (
        <Image
          src="/ticket/hand.webp"
          alt=""
          width={84}
          height={84}
          className="pointer-events-none absolute top-10 left-11 z-4 h-auto pull-hand drop-shadow-[0_4px_4px_#140a0e59]"
        />
      )}
      <section
        aria-label={`ตั๋ว ${ticketName(ticket)}`}
        className={`relative z-2 px-6 pt-[21px] pb-[15px] motion-safe:transition-[margin] motion-safe:delay-200 motion-safe:duration-700 ${open ? "mt-[224px]" : "mt-[78px]"}`}
      >
        <TornPaper part="rest" color={color} torn={open || pulled > 0} />
        <div className="relative min-h-[370px] bg-[#fffbef]">
          {open ? (
            <Person ticket={ticket} fresh={fresh} />
          ) : revealed ? (
            <>
              <Art>
                <PixelQuestion side={20} />
              </Art>
              <div className="px-2.5 pt-[19px] text-center">
                <p>ถึงวันเฉลยแล้ว {partnerRole(ticket.my_role)}</p>
                <h1 className="text-[28px] leading-10 font-bold text-balance wrap-anywhere">
                  {/* Not the nickname of someone without an alias. */}
                  {ticket.alias ?? "คู่ลับของคุณ"}
                </h1>
                <p className="mt-1">ตัวจริงอยู่ในตั๋วใบนี้</p>
              </div>
            </>
          ) : (
            <Waiting ticket={ticket} />
          )}
        </div>
      </section>
    </article>
  );
}

/** The tickets of the visitor, one or two, from the countdown to the names. */
export function Tickets({
  tickets,
  account,
}: {
  tickets: [PartnerProfile, ...PartnerProfile[]];
  account: string;
}) {
  const torn = useTorn(account);
  const [chosen, setChosen] = useState<string>();
  const [fresh, setFresh] = useState<string>();
  const isOpen = (one: PartnerProfile) =>
    isRevealed(one) && Boolean(torn?.includes(one.pair_id));

  const ticket =
    tickets.find(({ pair_id }) => pair_id === chosen) ??
    tickets.find((one) => !isOpen(one)) ??
    tickets[0];
  const other = tickets.find((one) => one !== ticket);
  const open = isOpen(ticket);
  const revealed = isRevealed(ticket);
  const chat = `/buddy/messages?chat=${ticket.pair_id}` as const;

  const tear = () => {
    setChosen(ticket.pair_id);
    setFresh(ticket.pair_id);
    keepTorn(account, ticket.pair_id);
    scrollTo({ top: 0, behavior: "smooth" });
  };
  const turnTo = (one: PartnerProfile) => {
    setChosen(one.pair_id);
    setFresh(undefined);
    scrollTo({ top: 0 });
  };

  return (
    // Until the browser has said which tickets are open, or a torn one would
    // look whole for a moment.
    <div
      className={`flex flex-1 flex-col ${revealed && !torn ? "invisible" : ""}`}
    >
      <Ticket
        key={ticket.pair_id}
        ticket={ticket}
        open={open}
        fresh={fresh === ticket.pair_id}
        behind={other && !isOpen(other) ? other : undefined}
        onTear={tear}
      />
      <div className="-mx-1.5 mt-auto flex flex-col items-center gap-3 pt-7 text-center">
        {!open && other && !isOpen(other) && (
          <p className="text-balance">
            {revealed
              ? `ฉีกใบ ${ticketName(ticket)} ก่อน ใบ ${ticketName(other)} รออยู่ข้างหลัง`
              : "คุณมีตั๋วสองใบ คือ Buddy กับ Budder ฉีกได้วันเดียวกัน"}
          </p>
        )}
        {other && isOpen(other) && (
          <button
            type="button"
            className={quietButton}
            onClick={() => turnTo(other)}
          >
            ดูตั๋ว {ticketName(other)} อีกครั้ง
          </button>
        )}
        {!revealed ? (
          <Link href={chat} className={`${mainButton} w-full`}>
            ทักคู่ระหว่างรอ
          </Link>
        ) : !open ? (
          <button
            type="button"
            className={`${mainButton} w-full`}
            onClick={tear}
          >
            ฉีกตั๋ว
          </button>
        ) : (
          <div className="flex w-full gap-2.5">
            <Link href={chat} className={`${plainButton} flex-1 px-2!`}>
              ทักแชท
            </Link>
            {other && !isOpen(other) ? (
              <button
                type="button"
                className={`${mainButton} flex-[1.4] px-2!`}
                onClick={() => turnTo(other)}
              >
                ฉีกใบ {ticketName(other)}
              </button>
            ) : (
              <Link
                href={`/buddy/messages/letters/new?chat=${ticket.pair_id}`}
                className={`${mainButton} flex-[1.25] px-2!`}
              >
                เขียนจดหมาย
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
