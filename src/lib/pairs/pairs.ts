import type { StaffPerson } from "@/lib/staff/admin";
import type { PairRow } from "./data";

/** Everyone can be in one pair as the buddy and in another as the budder. */
export type PairRole = "buddy" | "budder";
export const roleNames = { buddy: "Buddy", budder: "Budder" };

export type Pair = { id: string } & Record<PairRole, StaffPerson>;
/** Someone who is not in a pair yet with at least one of the roles. */
export type OpenPerson = StaffPerson & { name: string; open: PairRole[] };

export const nameOf = (person: StaffPerson) =>
  person.nickname || person.full_name || person.student_id || person.email;

/** What helps to choose: the department, the faculty and the year. */
export const detailsOf = ({ department, faculty, year }: StaffPerson) =>
  [department, faculty, year && `ปี ${year}`].filter(Boolean).join(" · ") ||
  "ยังไม่รู้ฝ่าย";

export function joinPairs(rows: PairRow[], people: StaffPerson[]): Pair[] {
  const byId = new Map(people.map((person) => [person.id, person]));
  return rows.flatMap(({ id, buddy_id, budder_id }) => {
    const buddy = byId.get(buddy_id);
    const budder = byId.get(budder_id);
    return buddy && budder ? { id, buddy, budder } : [];
  });
}

export function openPeople(people: StaffPerson[], pairs: Pair[]): OpenPerson[] {
  const taken = {
    buddy: new Set(pairs.map(({ buddy }) => buddy.id)),
    budder: new Set(pairs.map(({ budder }) => budder.id)),
  };
  return people
    .filter(({ active }) => active)
    .map((person) => ({
      ...person,
      name: nameOf(person),
      open: (["buddy", "budder"] as const).filter(
        (role) => !taken[role].has(person.id),
      ),
    }))
    .filter(({ open }) => open.length > 0);
}

/** What to think about before pairing these two. It is allowed all the same. */
export function pairWarnings(
  buddy: StaffPerson,
  budder: StaffPerson,
  pairs: Pair[],
) {
  const warnings: string[] = [];
  if (buddy.department && buddy.department === budder.department) {
    warnings.push(`อยู่ฝ่าย ${buddy.department} ทั้งคู่`);
  }
  if (
    pairs.some(
      (pair) => pair.buddy.id === budder.id && pair.budder.id === buddy.id,
    )
  ) {
    warnings.push("สองคนนี้เป็นคู่กันอยู่แล้วอีกทางหนึ่ง");
  }
  return warnings;
}
