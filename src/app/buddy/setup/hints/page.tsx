import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { requireAlias } from "@/lib/buddy-profile/data";
import { getMyHints } from "@/lib/hints/data";
import { nextPage } from "@/lib/staff/next-page";
import { HintsForm } from "./form";

export const metadata: Metadata = { title: "คำใบ้ของฉัน | Vid Luv Vid U" };

const Around = (props: { waiting?: boolean; children: React.ReactNode }) => (
  <BuddyPage
    title="คำใบ้ของฉัน"
    back={{ href: "/profile", label: "กลับไปหน้าโปรไฟล์" }}
    {...props}
  />
);

async function Hints({
  searchParams,
}: Pick<PageProps<"/buddy/setup/hints">, "searchParams">) {
  const { next } = await searchParams;
  await requireAlias("/buddy/setup/hints");
  return (
    <Around>
      <HintsForm
        hints={await getMyHints()}
        next={next ? nextPage(next) : undefined}
      />
    </Around>
  );
}

export default function MyHintsPage({
  searchParams,
}: PageProps<"/buddy/setup/hints">) {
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
