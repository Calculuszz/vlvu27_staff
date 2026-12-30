import type { Metadata } from "next";
import { Suspense } from "react";
import { Bar, SlowScreen } from "@/components/state-screen";
import { TicketPaper } from "@/components/ticket";
import { BuddyPage } from "@/components/ui";
import { getMyBuddyProfile } from "@/lib/buddy-profile/data";
import { getMyHints } from "@/lib/hints/data";
import { requireStaff } from "@/lib/staff/current";
import { nextPage } from "@/lib/staff/next-page";
import { SetupForm } from "./form";

export const metadata: Metadata = { title: "สมุดเฟรนด์ชิพ | Vid Luv Vid U" };

/** Back to where people came from, unless that page would send them here again. */
function backTo(next: string | undefined, alias: string | undefined) {
  if (!next) return { href: "/profile", label: "กลับไปหน้าโปรไฟล์" };
  if (!alias) return { href: "/", label: "กลับไปหน้า Overview" };
  return { href: next, label: "กลับไปหน้าก่อนหน้า" };
}

const hintsPage = "/buddy/setup/hints";

/** The first time, the hints come after the book. */
async function pageAfter(next: string | undefined) {
  if (!next || next.startsWith(hintsPage)) return next;
  const hints = await getMyHints();
  if (hints.some(({ body }) => body)) return next;
  return `${hintsPage}?${new URLSearchParams({ next })}`;
}

const title = "สมุดเฟรนด์ชิพ";

async function Setup({ searchParams }: PageProps<"/buddy/setup">) {
  const { next: wanted } = await searchParams;
  const next = wanted ? nextPage(wanted) : undefined;
  const staff = await requireStaff("/buddy/setup");
  const saved = await getMyBuddyProfile();
  return (
    <BuddyPage title={title} back={backTo(next, saved?.alias)}>
      <SetupForm
        saved={saved}
        savedFoods={staff.favorite_foods?.split(/, */) ?? []}
        staff={{ nickname: staff.nickname, full_name: staff.full_name }}
        next={await pageAfter(next)}
      />
    </BuddyPage>
  );
}

export default function SetupPage(props: PageProps<"/buddy/setup">) {
  return (
    <Suspense
      fallback={
        <BuddyPage title={title} waiting>
          <Bar className="h-8 w-56" />
          <div className="relative -mx-2 mt-8 h-[214px]">
            <TicketPaper className="bg-[#e6705a]" />
            <span className="absolute inset-x-6 inset-y-[15px] bg-[#fffbef]" />
          </div>
          <Bar className="mt-10 h-12 w-full" />
          <SlowScreen />
        </BuddyPage>
      }
    >
      <Setup {...props} />
    </Suspense>
  );
}
