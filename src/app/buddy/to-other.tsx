import Image from "next/image";
import Link from "next/link";
import type { PartnerProfile } from "@/lib/partner/schema";

/** Everyone has a buddy and a budder, so there is a way to the other one. */
export function ToOther({
  page,
  other: { my_role },
}: {
  page: "/buddy" | "/buddy/partner";
  other: PartnerProfile;
}) {
  return (
    <Link
      href={`${page}?as=${my_role}`}
      className="flex min-h-11 shrink-0 items-center gap-1 px-2 leading-6 font-bold"
    >
      ดู {my_role === "buddy" ? "Budder" : "Buddy"}
      <Image src="/icons/caret-right.svg" alt="" width={18} height={18} />
    </Link>
  );
}
