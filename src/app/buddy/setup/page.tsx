import type { Metadata } from "next";
import { Suspense } from "react";
import { Polaroid } from "@/components/polaroid";
import { Bar, SlowScreen } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { getMyBuddyProfile } from "@/lib/buddy-profile/data";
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
        staff={{
          nickname: staff.nickname,
          full_name: staff.full_name,
          faculty: staff.faculty,
          year: staff.year,
          department: staff.department,
        }}
        next={next}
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
          <Polaroid size="frame" letter="" className="mt-8 -rotate-4" />
          <Bar className="mt-10 h-12 w-full" />
          <SlowScreen />
        </BuddyPage>
      }
    >
      <Setup {...props} />
    </Suspense>
  );
}
