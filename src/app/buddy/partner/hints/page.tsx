import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { getPartnerHints } from "@/lib/hints/data";
import { listPartners } from "@/lib/partner/data";
import { calledPartner } from "@/lib/partner/schema";
import { Weeks } from "./weeks";

export const metadata: Metadata = { title: "คำใบ้จากคู่ | Vid Luv Vid U" };

const Around = ({
  as,
  ...page
}: {
  /** The role of the visitor in the pair, for the way back. */
  as?: string;
  waiting?: boolean;
  children: React.ReactNode;
}) => (
  <BuddyPage
    title="คำใบ้จากคู่"
    back={{
      href: `/buddy/partner${as ? `?as=${as}` : ""}`,
      label: "กลับไปที่โปรไฟล์คู่",
    }}
    {...page}
  />
);

async function Hints({
  searchParams,
}: Pick<PageProps<"/buddy/partner/hints">, "searchParams">) {
  const { as } = await searchParams;
  await requireAlias("/buddy/partner/hints");
  const partners = await listPartners();
  const partner = partners.find(({ my_role }) => my_role === as) ?? partners[0];
  const hints =
    partner?.state === "ready"
      ? await getPartnerHints(partner.pair_id)
      : undefined;
  // That page says why there is nothing to read.
  if (!partner || !hints) redirect("/buddy/partner");
  return (
    <Around as={partner.my_role}>
      <Weeks
        key={partner.pair_id}
        hints={hints}
        name={calledPartner(partner)}
        chat={partner.pair_id}
      />
    </Around>
  );
}

export default function HintsPage({
  searchParams,
}: PageProps<"/buddy/partner/hints">) {
  return (
    <Suspense
      fallback={
        <Around waiting>
          <Loading />
        </Around>
      }
    >
      <Hints searchParams={searchParams} />
    </Suspense>
  );
}
