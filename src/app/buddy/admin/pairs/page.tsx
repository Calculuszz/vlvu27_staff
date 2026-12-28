import type { Metadata } from "next";
import { Suspense } from "react";
import { listPairs } from "@/lib/pairs/data";
import { joinPairs } from "@/lib/pairs/pairs";
import { listStaff } from "@/lib/staff/admin";
import { hasRole } from "@/lib/staff/roles";
import { NoAccess } from "../../../admin-shell";
import { PairBoard } from "./board";
import { LoadingPairs } from "./loading-pairs";

export const metadata: Metadata = { title: "จัดการคู่ | Vid Luv Vid U" };

async function Pairs() {
  const mayOpen = await hasRole("buddy_admin", "/buddy/admin/pairs");
  if (!mayOpen) return <NoAccess />;
  const [rows, people] = await Promise.all([listPairs(), listStaff()]);
  return <PairBoard pairs={joinPairs(rows, people)} people={people} />;
}

export default function PairsPage() {
  return (
    <Suspense fallback={<LoadingPairs />}>
      <Pairs />
    </Suspense>
  );
}
