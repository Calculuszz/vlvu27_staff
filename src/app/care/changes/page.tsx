import type { Metadata } from "next";
import { Arriving } from "@/components/arriving";
import { requireStaff } from "@/lib/staff/current";
import { CarePage } from "../ui";
import { Changes } from "./list";

export const metadata: Metadata = { title: "You Said, We Did | Vid Luv Vid U" };

async function MyChanges() {
  await requireStaff("/care/changes");
  return <Changes />;
}

export default function ChangesPage() {
  return (
    <CarePage
      title={<span className="font-head font-normal">You Said, We Did</span>}
    >
      <Arriving>
        <MyChanges />
      </Arriving>
    </CarePage>
  );
}
