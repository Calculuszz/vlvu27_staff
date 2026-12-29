"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type PreviewRow, previewRow } from "@/lib/leaderboard/schema";
import { missionInput, type MissionInput } from "@/lib/missions/schema";
import { createClient } from "@/lib/supabase/server";

const page = "/buddy/admin/missions";
const failed = "ทำไม่สำเร็จ ข้อมูลยังอยู่ในหน้านี้ ลองอีกครั้ง";
const invalid = "ข้อมูลไม่ครบหรือไม่ถูกต้อง ตรวจแล้วลองอีกครั้ง";
const messages: Record<string, string> = {
  "23502": invalid,
  "23505": "สัปดาห์นี้มีภารกิจแล้ว ใช้เลขสัปดาห์อื่น",
  "23514": invalid,
  "42501": "บัญชีนี้ไม่มีสิทธิ์จัดการภารกิจ หรือหมดเวลาเข้าสู่ระบบแล้ว",
  "55000":
    "มีคนยืนยันภารกิจนี้แล้ว จึงเปลี่ยนประเภท เลขสัปดาห์ หรือซ่อนไม่ได้ โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
  P0002: "ภารกิจนี้เปลี่ยนไปแล้ว โหลดหน้านี้ใหม่เพื่อดูข้อมูลล่าสุด",
};

/** Adds a mission when there is no ID. Returns its ID, or an error message. */
export async function saveMission(
  id: string | null,
  input: MissionInput,
  published: boolean,
): Promise<{ id: string } | { error: string }> {
  const parsed = z
    .object({
      id: z.guid().nullable(),
      mission: missionInput,
      published: z.boolean(),
    })
    .safeParse({ id, mission: input, published });
  if (!parsed.success) return { error: invalid };

  const { mission } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_mission", {
    mission_id: parsed.data.id,
    title: mission.title,
    details: mission.details,
    kind: mission.kind,
    week_no: mission.kind === "weekly" ? Number(mission.weekNo) : null,
    starts_on: mission.startsOn,
    ends_on: mission.endsOn,
    published: parsed.data.published,
  });
  if (error) return { error: messages[error.code] ?? failed };
  revalidatePath(page, "layout");
  return { id: z.string().parse(data) };
}

/** Makes yesterday the last day. Returns an error message, or nothing. */
export async function closeMission(id: string) {
  if (!z.guid().safeParse(id).success) return failed;
  const supabase = await createClient();
  const { error } = await supabase.rpc("close_mission", { mission_id: id });
  if (error) return messages[error.code] ?? failed;
  revalidatePath(page, "layout");
}

const rankingMessages: Record<string, string> = {
  "42501": messages["42501"]!,
  "55000": "ยังไม่มีคู่ไหนได้คะแนน จึงยังไม่มีอันดับให้อัปเดต",
};
const rankingFailed = "ทำไม่สำเร็จ ลองอีกครั้ง";

/** What publishLeaderboard would show to Staff now. */
export async function previewLeaderboard(): Promise<
  { rows: PreviewRow[] } | { error: string }
> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("preview_leaderboard");
  if (error) return { error: rankingMessages[error.code] ?? rankingFailed };
  const rows = z.array(previewRow).parse(data);
  return rows.length ? { rows } : { error: rankingMessages["55000"]! };
}

/** Shows the scores of this moment to Staff. Returns an error message, or nothing. */
export async function publishLeaderboard() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_leaderboard");
  if (error) return rankingMessages[error.code] ?? rankingFailed;
  revalidatePath(page, "layout");
  revalidatePath("/buddy/leaderboard");
}
