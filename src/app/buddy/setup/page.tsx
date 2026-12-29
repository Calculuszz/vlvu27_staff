import type { Metadata } from "next";
import { Arriving } from "@/components/arriving";
import { Polaroid } from "@/components/polaroid";
import { Bar, SlowScreen } from "@/components/state-screen";
import { BuddyPage } from "@/components/ui";
import { getMyBuddyProfile } from "@/lib/buddy-profile/data";
import { requireStaff } from "@/lib/staff/current";
import { nextPage } from "@/lib/staff/next-page";
import { SetupForm } from "./form";

export const metadata: Metadata = { title: "สมุดเฟรนด์ชิพ | Vid Luv Vid U" };

async function Setup({ searchParams }: PageProps<"/buddy/setup">) {
  const { next } = await searchParams;
  const staff = await requireStaff("/buddy/setup");
  return (
    <SetupForm
      saved={await getMyBuddyProfile()}
      savedFoods={staff.favorite_foods?.split(/, */) ?? []}
      staff={{
        nickname: staff.nickname,
        full_name: staff.full_name,
        faculty: staff.faculty,
        year: staff.year,
        department: staff.department,
      }}
      next={next ? nextPage(next) : undefined}
    />
  );
}

export default function SetupPage(props: PageProps<"/buddy/setup">) {
  return (
    <BuddyPage
      title="สมุดเฟรนด์ชิพ"
      back={{ href: "/profile", label: "กลับไปหน้าโปรไฟล์" }}
    >
      <Arriving
        fallback={
          <>
            <Bar className="h-8 w-56" />
            <Polaroid size="frame" letter="" className="mt-8 -rotate-4" />
            <Bar className="mt-10 h-12 w-full" />
            <SlowScreen />
          </>
        }
      >
        <Setup {...props} />
      </Arriving>
    </BuddyPage>
  );
}
