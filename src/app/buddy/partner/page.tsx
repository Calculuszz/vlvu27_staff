import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { getMyBuddyProfile, requireAlias } from "@/lib/buddy-profile/data";
import { listPartners } from "@/lib/partner/data";
import type { PartnerProfile } from "@/lib/partner/schema";
import { Profile } from "./profile";
import { NoPartner, NotJoined, PairOver } from "./waiting";

export const metadata: Metadata = { title: "โปรไฟล์คู่ | Vid Luv Vid U" };

const back = { href: "/buddy", label: "กลับไปหน้าแรกของ Buddy–Budder" };

/** Everyone has a buddy and a budder, so there is a way to the other one. */
function ToOther({ my_role }: PartnerProfile) {
  return (
    <Link
      href={`/buddy/partner?as=${my_role}`}
      className="flex min-h-11 shrink-0 items-center gap-1 px-2 leading-6 font-bold"
    >
      ดู {my_role === "buddy" ? "Budder" : "Buddy"}
      <Image src="/icons/caret-right.svg" alt="" width={18} height={18} />
    </Link>
  );
}

async function Partner({
  searchParams,
}: Pick<PageProps<"/buddy/partner">, "searchParams">) {
  // The role of the visitor in the pair, not of the partner.
  const { as } = await searchParams;
  const alias = await requireAlias("/buddy/partner");
  const partners = await listPartners();
  const partner = partners.find(({ my_role }) => my_role === as) ?? partners[0];
  const other = partners.find((one) => one !== partner);
  const action = other && <ToOther {...other} />;

  if (partner?.state === "ready") {
    return (
      <BuddyPage title="โปรไฟล์คู่" back={back} action={action}>
        <Profile partner={partner} several={Boolean(other)} />
      </BuddyPage>
    );
  }
  const me = { alias, photo: (await getMyBuddyProfile())?.photo };
  return (
    <BuddyPage
      title={<span className="font-head font-normal">Buddy–Budder</span>}
      back={back}
      action={action}
    >
      {!partner ? (
        <NoPartner me={me} />
      ) : partner.state === "left" ? (
        <PairOver me={me} chat={partner.pair_id} />
      ) : (
        <NotJoined me={me} />
      )}
    </BuddyPage>
  );
}

export default function PartnerPage({
  searchParams,
}: PageProps<"/buddy/partner">) {
  return (
    <Suspense
      fallback={
        <BuddyPage title="โปรไฟล์คู่" back={back}>
          <Loading />
        </BuddyPage>
      }
    >
      <Partner searchParams={searchParams} />
    </Suspense>
  );
}
