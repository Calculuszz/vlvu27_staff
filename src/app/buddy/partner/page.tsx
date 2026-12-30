import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { getMyBuddyProfile, requireAlias } from "@/lib/buddy-profile/data";
import { getPartnerHints } from "@/lib/hints/data";
import { listPartners } from "@/lib/partner/data";
import { ToOther } from "../to-other";
import { Profile } from "./profile";
import { NoPartner, NotJoined, PairOver } from "./waiting";

export const metadata: Metadata = { title: "โปรไฟล์คู่ | Vid Luv Vid U" };

const back = { href: "/buddy", label: "กลับไปหน้าแรกของ Buddy&Budder" };

async function Partner({
  searchParams,
}: Pick<PageProps<"/buddy/partner">, "searchParams">) {
  // The role of the visitor in the pair, not of the partner.
  const { as } = await searchParams;
  const alias = await requireAlias("/buddy/partner");
  const partners = await listPartners();
  const partner = partners.find(({ my_role }) => my_role === as) ?? partners[0];
  const other = partners.find((one) => one !== partner);
  const action = other && <ToOther page="/buddy/partner" other={other} />;

  if (partner?.state === "ready") {
    return (
      <BuddyPage title="โปรไฟล์คู่" back={back} action={action}>
        <Profile
          partner={partner}
          several={Boolean(other)}
          hints={await getPartnerHints(partner.pair_id)}
        />
      </BuddyPage>
    );
  }
  const me = { alias, photo: (await getMyBuddyProfile())?.photo };
  return (
    <BuddyPage
      title={<span className="font-head font-bold">Buddy&Budder</span>}
      back={back}
      action={action}
    >
      {!partner ? (
        <NoPartner me={me} />
      ) : partner.state === "left" ? (
        <PairOver me={me} chat={partner.pair_id} />
      ) : (
        <NotJoined me={me} chat={partner.pair_id} />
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
        <BuddyPage title="โปรไฟล์คู่" back={back} waiting>
          <Loading />
        </BuddyPage>
      }
    >
      <Partner searchParams={searchParams} />
    </Suspense>
  );
}
