/**
 * Questions to start with. None of them asks for something that tells who the
 * partner is, such as a department, a name, a year or an Instagram account.
 */
export const starters = [
  "ชอบกินอะไร",
  "เพลงที่ฟังวนอยู่",
  "วันนี้เป็นไงบ้าง",
  "ชาหรือกาแฟ",
  "ขนมที่กินได้ทุกวัน",
  "ดูหนังแนวไหน",
  "ซีรีส์ที่อยากให้ดู",
  "ทะเลหรือภูเขา",
  "หมาหรือแมว",
  "ตื่นเช้าหรือนอนดึก",
  "วันหยุดชอบทำอะไร",
  "เรื่องที่ทำให้ยิ้มวันนี้",
  "อยากไปเที่ยวที่ไหน",
  "ของหวานที่ชอบ",
  "เผ็ดได้แค่ไหน",
  "เพลงที่ร้องได้ทั้งเพลง",
  "คอนเสิร์ตที่อยากไป",
  "เกมที่เล่นบ่อย",
  "สีที่ชอบ",
  "ฝนตกชอบทำอะไร",
  "หนังสือหรือการ์ตูนที่ชอบ",
  "เมนูที่ทำเองได้",
  "อยากมีพลังวิเศษอะไร",
  "ช่วงนี้อินกับอะไร",
  "เหนื่อย ๆ พักใจยังไง",
  "เรื่องเล็ก ๆ ที่ชอบ",
];

const SHOWN = 3;

export const firstStarters = starters.slice(0, SHOWN);

/** The same one for everyone, all day. Takes a day such as "2027-01-11". */
export const starterOf = (day: string) =>
  starters[(Date.parse(day) / 86_400_000) % starters.length]!;

/** Three others, none of which is there now. */
export function otherStarters(shown: string[], random = Math.random) {
  const left = starters.filter((starter) => !shown.includes(starter));
  return Array.from(
    { length: SHOWN },
    () => left.splice(Math.floor(random() * left.length), 1)[0]!,
  );
}

/** Puts a question in the box. What someone wrote themselves always stays. */
export function withStarter(draft: string, starter: string) {
  const written = draft.trimEnd();
  if (!written || starters.includes(written)) return starter;
  return `${written} ${starter}`;
}
