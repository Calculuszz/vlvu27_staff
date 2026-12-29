import type { ExportedPair } from "./schema";

const columns: [title: string, value: (pair: ExportedPair) => unknown][] = [
  ["Buddy", (pair) => pair.buddy],
  ["ฝ่ายของ Buddy", (pair) => pair.buddy_department],
  ["Budder", (pair) => pair.budder],
  ["ฝ่ายของ Budder", (pair) => pair.budder_department],
  ["เข้าเว็บแล้ว (คน)", (pair) => pair.signed_in],
  ["ภารกิจที่สำเร็จ", (pair) => pair.missions_done],
  ["ภารกิจทั้งหมด", (pair) => pair.missions_total],
  ["คะแนน", (pair) => pair.score],
  ["สัปดาห์ล่าสุดที่ทำสำเร็จ", (pair) => pair.last_week],
  ["เคยคุยกันในแชท", (pair) => (pair.has_talked ? "เคย" : "ยังไม่เคย")],
];

/** One cell. A name that starts like a formula must not run in Excel. */
export function cell(value: unknown) {
  const text = String(value ?? "");
  const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** The file for Excel, which needs the mark at the start to read Thai. */
export function participationCsv(pairs: ExportedPair[]) {
  const rows = [
    columns.map(([title]) => title),
    ...pairs.map((pair) => columns.map(([, value]) => value(pair))),
  ];
  return `\uFEFF${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
