"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  type Confirmation,
  confirmation,
  missionsHref,
} from "@/lib/missions/mine";
import { signedOut } from "@/lib/staff/messages";
import { createClient } from "@/lib/supabase/server";

const failed = "ทำไม่สำเร็จ ลองอีกครั้ง";
const messages: Record<string, string> = {
  "55000": "คู่นี้จบแล้ว จึงยืนยันเพิ่มไม่ได้",
  "55006": "คู่ของคุณยืนยันแล้วเหมือนกัน จึงถอนไม่ได้",
};

async function call(name: string, input: Confirmation) {
  const parsed = confirmation.safeParse(input);
  if (!parsed.success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.rpc(name, {
    mission_id: parsed.data.mission,
    pair_id: parsed.data.chat,
  });
  // Nothing on the page changes, so signing in again can continue from there.
  if (error?.code === "42501") return signedOut;
  revalidatePath("/buddy/missions");
  // It closed while the page was open. By now the page may show the next
  // mission, so this asks for the one that is over, which says so.
  if (error?.code === "P0002") redirect(missionsHref(parsed.data));
  if (error) return messages[error.code] ?? failed;
}

/** Returns an error message to show, or nothing. */
export async function confirmMission(input: Confirmation) {
  return call("confirm_mission", input);
}

/** Returns an error message to show, or nothing. */
export async function unconfirmMission(input: Confirmation) {
  return call("unconfirm_mission", input);
}
