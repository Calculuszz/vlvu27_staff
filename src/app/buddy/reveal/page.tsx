import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { getMyBuddyProfile, requireAlias } from "@/lib/buddy-profile/data";
import { listPartners } from "@/lib/partner/data";
import { ticketsOf } from "@/lib/reveal/tickets";
import { getMe } from "@/lib/staff/me";
import { NoPartner, PairOver } from "../partner/waiting";
import { Tickets } from "./tickets";

export const metadata: Metadata = { title: "วันเฉลย | Vid Luv Vid U" };

const around = {
  title: "วันเฉลย",
  back: { href: "/buddy", label: "กลับไปหน้าแรกของ Buddy&Budder" },
};

async function Reveal() {
  const alias = await requireAlias("/buddy/reveal");
  const [partners, me] = await Promise.all([listPartners(), getMe()]);
  const [first, ...others] = ticketsOf(partners);
  if (first && me)
    return <Tickets tickets={[first, ...others]} account={me.account} />;

  const mine = { alias, photo: (await getMyBuddyProfile())?.photo };
  return partners[0] ? (
    <PairOver me={mine} chat={partners[0].pair_id} />
  ) : (
    <NoPartner me={mine} />
  );
}

export default function RevealPage() {
  return (
    <Suspense
      fallback={
        <BuddyPage {...around} waiting>
          <Loading />
        </BuddyPage>
      }
    >
      <BuddyPage {...around}>
        <Reveal />
      </BuddyPage>
    </Suspense>
  );
}
