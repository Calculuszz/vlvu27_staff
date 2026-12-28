import "server-only";
import { io } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { moment, shortDay } from "@/lib/support/days";
import { itemKind } from "./schema";

const duty = z.object({
  duty: z.enum(["approver", "admin"]),
  todo: z.number(),
});

export type DeletionDuty = z.infer<typeof duty>["duty"];

const item = z
  .object({
    kind: itemKind,
    ref: z.string(),
    round: z.number().nullable(),
    requests: z.number().nullable(),
    open_requests: z.number().nullable(),
    from_day: z.string().nullable(),
    by_day: z.string().nullable(),
    overdue: z.boolean(),
    status: z.enum(["early", "unfinished", "waiting", "approved"]),
  })
  .transform(({ kind, ref, round, requests, overdue, status, ...rest }) => {
    const by = rest.by_day && shortDay(rest.by_day);
    const names = {
      participants: `รายการว่าใครตอบ Mood Check รอบที่ ${round}`,
      requests: `คำขอคุยกับ HR ที่ปิดเรื่องแล้ว ${requests} เรื่อง`,
      leftovers: `คำขอคุยกับ HR ที่เหลือ ${requests} เรื่อง`,
      project:
        "คำตอบ Mood Check ความเห็นนิรนาม คำขอบคุณ คำถามเรื่องข้อมูล และร่าง You Said, We Did",
    };
    const open = rest.open_requests;
    const notes = {
      participants: "ผลสรุปของรอบยังอยู่",
      requests: "รวมช่องทางติดต่อและรายละเอียด",
      leftovers: open
        ? `ในนี้มี ${open} เรื่องที่ยังไม่ปิด HR จะดูช่องทางติดต่อไม่ได้อีก`
        : "รวมช่องทางติดต่อและรายละเอียด",
      project:
        "ทุกรอบและทุกข้อความ รวมข้อความที่พิมพ์ตอบ และรูปในคำขอบคุณ เหลือแค่ตัวเลขผลสรุปของแต่ละรอบ กับ You Said, We Did ที่ลงแล้ว ร่างที่อยากเก็บต้องลงก่อน",
    };
    const due = {
      participants: "ปิดรอบแล้ว",
      requests: by,
      leftovers: `ภายใน ${by}`,
      project: by ? `ภายใน ${by}` : "ภายใน 30 วันหลังจบโครงการ",
    };
    return {
      kind,
      ref,
      status,
      overdue,
      name: names[kind],
      note: notes[kind],
      due: due[kind],
    };
  });

export type DeletionItem = z.infer<typeof item>;

const record = z
  .object({
    id: z.number(),
    kind: itemKind,
    round: z.number().nullable(),
    counts: z.record(z.string(), z.number()),
    approver: z.string(),
    deleter: z.string(),
    deleted_at: z.string(),
  })
  .transform(({ id, kind, round, counts, approver, deleter, deleted_at }) => ({
    id,
    what: {
      participants: `รายการว่าใครตอบ Mood Check รอบที่ ${round} (${counts.people} คน)`,
      requests: `คำขอคุยกับ HR ${counts.requests} เรื่อง`,
      leftovers: `คำขอคุยกับ HR ที่เหลือ ${counts.requests} เรื่อง`,
      // Deletions before 20261229070000 lack some of the later counts.
      project: `คำตอบ Mood Check ${counts.answers} ชุด ความเห็นนิรนาม ${counts.messages} ข้อความ คำขอบคุณ ${counts.thanks ?? 0} ข้อความ (${counts.pictures ?? 0} รูป) คำถามเรื่องข้อมูล ${counts.questions ?? 0} ข้อ และร่าง You Said, We Did ${counts.drafts ?? 0} ร่าง`,
    }[kind],
    approver,
    deleter,
    at: moment(deleted_at),
  }));

export type DeletionRecord = z.infer<typeof record>;

async function rows<T>(name: string, row: z.ZodType<T>) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name);
  if (error) throw new Error(`${name} failed: ${error.code}`);
  const parsed = z.array(row).safeParse(data);
  if (!parsed.success) throw new Error(`${name} returned unknown data`);
  return parsed.data;
}

/** What waits for one of the two people, or null for everyone else. */
export async function getDeletionDuty() {
  // Supabase compares the session's expiry with the clock.
  await io();
  const supabase = await createClient();
  const { data: session } = await supabase.auth.getClaims();
  if (!session) return null;
  return (await rows("my_deletion_duty", duty))[0] ?? null;
}

export const listDeletionItems = () => rows("list_deletion_items", item);

export const listDeletions = () => rows("list_deletions", record);
