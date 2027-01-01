"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { signedOut } from "@/lib/staff/messages";
import { createAnonymousClient } from "@/lib/supabase/anonymous";
import { createClient } from "@/lib/supabase/server";
import {
  type ThanksInput,
  thanksInput,
  type ThanksReport,
  thanksReport,
  type ThanksTakeback,
  thanksTakeback,
} from "@/lib/thanks/schema";

const invalid = "ข้อความ รูป หรือเพลงนี้ส่งไม่ได้ แก้แล้วลองอีกครั้ง";
const sendMessages: Record<string, string> = {
  "22023": invalid,
  "42501": "เปิดหน้านี้ไว้นานเกินไป คัดลอกข้อความเก็บไว้ แล้วโหลดหน้าใหม่",
  P0002: "ไม่พบคนรับในรายชื่อ Staff แล้ว เลือกคนรับอีกครั้ง",
};

/**
 * Sends each receiver a copy. Returns the IDs of the people who have one, or an
 * error message to show when it was not sent to anyone.
 * Without a name, never read the session here, and never log anything: the
 * request must not show who sent the message (see README, Privacy and Security).
 */
export async function sendThanks(
  input: ThanksInput,
): Promise<{ reached: string[] } | { problem: string }> {
  const parsed = thanksInput.safeParse(input);
  if (!parsed.success) return { problem: invalid };

  const { pass, key, copies, message, song, picture, signed } = parsed.data;
  const thanks = {
    thanks_ids: copies.map(({ id }) => id),
    takeback_key: key,
    recipient_ids: copies.map(({ to }) => to),
    message,
    song,
    picture,
  };
  const { data, error } = signed
    ? await (await createClient()).rpc("send_thanks_to_many", thanks)
    : await createAnonymousClient().rpc("send_unnamed_thanks_to_many", {
        pass,
        ...thanks,
      });
  if (error) {
    if (signed && error.code === "42501") return { problem: signedOut };
    return {
      problem: sendMessages[error.code] ?? "ระบบขัดข้อง ข้อความยังอยู่ครบในหน้านี้",
    };
  }
  return { reached: z.array(z.guid()).parse(data) };
}

const notTaken = "ดึงกลับไม่สำเร็จ ลองอีกครั้ง";

/** Returns an error message to show, or nothing when the message is gone. */
export async function takeBackThanks(id: string) {
  const parsed = z.guid().safeParse(id);
  if (!parsed.success) return notTaken;

  const supabase = await createClient();
  const { error } = await supabase.rpc("take_back_thanks", {
    thanks_id: parsed.data,
  });
  if (error) return notTaken;

  revalidatePath("/care/thanks/sent");
}

/**
 * As above, for a message without a name. As in sendThanks, never read the
 * session or log anything. Refreshing the page would read it, so that is left out.
 */
export async function takeBackUnnamedThanks(input: ThanksTakeback) {
  const parsed = thanksTakeback.safeParse(input);
  if (!parsed.success) return notTaken;

  const { error } = await createAnonymousClient().rpc(
    "take_back_unnamed_thanks",
    { thanks_id: parsed.data.id, takeback_key: parsed.data.key },
  );
  if (error) return notTaken;
}

const failed = "รายงานไม่สำเร็จ ลองอีกครั้ง";
const reportMessages: Record<string, string> = {
  "42501": signedOut,
  P0002: "ไม่พบข้อความนี้แล้ว โหลดหน้านี้ใหม่",
};

/** Returns an error message to show, or nothing when the report was sent. */
export async function reportThanks(input: ThanksReport) {
  const parsed = thanksReport.safeParse(input);
  if (!parsed.success) return failed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("report_thanks", {
    thanks_id: parsed.data.id,
    reason: parsed.data.reason,
  });
  if (error) return reportMessages[error.code] ?? failed;

  revalidatePath("/care/thanks");
}
