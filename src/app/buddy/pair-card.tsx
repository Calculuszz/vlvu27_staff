import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Part } from "@/components/part";
import { Polaroid } from "@/components/polaroid";
import { arrow, sticker } from "@/components/ui";
import { getMyBuddyProfile } from "@/lib/buddy-profile/data";
import { partnerRole } from "@/lib/messages/schema";
import { calledPartner, type PartnerProfile } from "@/lib/partner/schema";
import { initial } from "@/lib/staff/initial";

function MyPhoto({ alias, picture }: { alias: string; picture?: string }) {
  return (
    <Polaroid
      size="mine"
      tone="sun"
      letter={initial(alias)}
      picture={picture}
      caption={alias}
    />
  );
}

/**
 * The two of a pair next to each other. Leads to the page about the partner. Takes
 * the same room while it is loading.
 */
export function PairCard({
  alias,
  partner,
  several = false,
  name = partner && calledPartner(partner),
}: {
  /** The visitor's own. Missing while it is loading. */
  alias?: string;
  partner?: PartnerProfile;
  /** The visitor has a second partner, so this one is named by their role. */
  several?: boolean;
  /** What to say in the place of the partner's name. */
  name?: React.ReactNode;
}) {
  return (
    <Link
      data-card
      href={`/buddy/partner${partner ? (`?as=${partner.my_role}` as const) : ""}`}
      className="relative -mt-4 block min-h-[142px] pt-[22.8px] pb-4 pl-[188px]"
    >
      <span className="absolute top-3 -left-2 -rotate-6">
        {alias ? (
          <Suspense fallback={<MyPhoto alias={alias} />}>
            <Part
              load={async () => (
                <MyPhoto
                  alias={alias}
                  picture={(await getMyBuddyProfile())?.photo ?? undefined}
                />
              )}
              failed={<MyPhoto alias={alias} />}
            />
          </Suspense>
        ) : (
          <Polaroid size="mine" tone="blank" letter="" />
        )}
      </span>
      <Polaroid
        size="mate"
        tone={partner ? "lilac" : "blank"}
        letter={partner ? initial(calledPartner(partner)) : ""}
        picture={partner?.photo ?? undefined}
        caption={partner && calledPartner(partner)}
        className="absolute! top-1 left-[68px] rotate-4"
      />
      <Image
        src="/heart.png"
        alt=""
        width={42}
        height={40}
        loading="eager"
        className={`absolute -top-1 left-[52px] idle-beat -rotate-10 ${sticker}`}
      />
      <span className="block">
        {partner && several ? partnerRole(partner.my_role) : "คู่ของคุณ"}
      </span>
      <b className="line-clamp-2 min-h-[30px] text-xl leading-[30px] wrap-anywhere">
        {name}
      </b>
      <span className="flex h-7 items-center justify-between whitespace-nowrap">
        ดูโปรไฟล์คู่
        <span className="translate-y-[5px] max-[350px]:hidden">{arrow}</span>
      </span>
    </Link>
  );
}
