"use client";

import Link from "next/link";
import { heart, PixelArt } from "@/components/pixel-art";
import { TicketPaper } from "@/components/ticket";
import { arrow } from "@/components/ui";
import type { PartnerProfile } from "@/lib/partner/schema";
import { timeLeft, useNow } from "@/lib/reveal/countdown";
import { isRevealed, ticketsOf } from "@/lib/reveal/tickets";
import { useTorn } from "@/lib/reveal/torn";
import { PixelNumber, PixelQuestion } from "./digits";

/** The way from the home of Buddy&Budder to the page of the reveal. */
export function RevealDoor({
  partners,
  account,
}: {
  partners: PartnerProfile[];
  account: string;
}) {
  const now = useNow();
  const torn = useTorn(account);
  const tickets = ticketsOf(partners);
  const first = tickets[0];
  if (!first) return null;

  const at = first.reveal_at;
  const revealed = isRevealed(first);
  const left = at && now !== null && !revealed ? timeLeft(at, now) : undefined;
  const counting = left && !left.due ? left : undefined;
  const done =
    revealed && tickets.every(({ pair_id }) => torn?.includes(pair_id));
  const [title, note] = done
    ? ["เจอตัวจริงแล้ว", "เปิดดูตั๋วอีกครั้ง"]
    : revealed
      ? ["ฉีกตั๋วได้แล้ว", "คู่ลับของคุณคือใคร"]
      : counting
        ? [`เฉลยคู่ใน ${counting.count} ${counting.unit}`, "คู่ลับของคุณคือใคร"]
        : ["คู่ลับของคุณคือใคร", at ? "ใกล้ถึงเวลาเฉลยแล้ว" : "รอ HR บอกวันเฉลย"];

  return (
    <Link
      href="/buddy/reveal"
      className="relative -mx-2 mt-1 mb-3 block px-6 py-[13px] [--press:0.97]"
    >
      <TicketPaper className="bg-[#a585ae] [--hole:-1px]" />
      <span className="relative flex min-h-[78px] items-stretch bg-[#fffbef]">
        <span className="grid w-[88px] shrink-0 place-items-center bg-[#bcdad5] creased max-[350px]:w-[78px]">
          {done ? (
            <PixelArt {...heart} side={8} className="stroke-[#fffbef]" />
          ) : counting ? (
            <PixelNumber value={counting.count} side={10} width={74} />
          ) : (
            <PixelQuestion side={8} />
          )}
        </span>
        <span className="min-w-0 flex-1 self-center py-1.5 pl-3.5 max-[350px]:pl-2.5">
          <b className="block text-[19px] leading-[30px] max-[380px]:text-[17px]">
            {title}
          </b>{" "}
          <span className="block leading-[25px] max-[380px]:text-[15px]">
            {note}
          </span>
        </span>
        <span className="self-center pr-1.5 max-[350px]:hidden">{arrow}</span>
      </span>
    </Link>
  );
}
