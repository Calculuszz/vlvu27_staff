import type { StaffPerson } from "@/lib/staff/admin";
import { FileProblem, plain, readCells } from "@/lib/staff/import";
import {
  nameOf,
  type Pair,
  type PairRole,
  pairWarnings,
  roleNames,
} from "./pairs";

type ReadPair = {
  number: number;
  buddy: StaffPerson;
  budder: StaffPerson;
  warnings: string[];
};
export type WrongPair = {
  number: number;
  /** What the row says, or the name when it was found. */
  written: Record<PairRole, string>;
  problems: { role: PairRole; message: string }[];
};

const headers: Record<PairRole, string[]> = {
  buddy: ["buddy", "บัดดี้", "คนที่ 1", "คน 1"],
  budder: ["budder", "บัดเดอร์", "คนที่ 2", "คน 2"],
};
const sides = ["buddy", "budder"] as const;

/** The person a cell means, or what is wrong with it. */
function findPerson(written: string, people: StaffPerson[]) {
  const text = written.normalize("NFC").replace(/\s+/g, " ").trim();
  const email = text.toLowerCase();
  const id = email.replace("@student.chula.ac.th", "").replace(/[\s-]/g, "");
  let found: StaffPerson[];
  if (/^\d{10}$/.test(id)) {
    found = people.filter(
      (person) => person.student_id === id || person.email === email,
    );
  } else if (text.includes("@")) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return "อีเมลไม่ครบ";
    found = people.filter((person) => person.email === email);
  } else {
    found = people.filter(
      ({ nickname, full_name }) => nickname === text || full_name === text,
    );
    // Someone who left does not make the name of someone else unclear.
    const active = found.filter((person) => person.active);
    if (active.length > 0) found = active;
  }
  if (found.length > 1) {
    return `มี ${text} ${found.length} คน ใส่รหัสนิสิตหรืออีเมลแทนชื่อ`;
  }
  const [person] = found;
  if (!person) return `ไม่มี ${text} ในรายชื่อ Staff`;
  return person.active ? person : `${nameOf(person)} ถูกปิดไม่ให้เข้าเว็บอยู่`;
}

/**
 * Reads pairs from a file with one column for each role. Runs in the browser.
 * The row numbers are those of the spreadsheet.
 */
export async function readPairFile(
  file: File,
  people: StaffPerson[],
  pairs: Pair[],
) {
  const cells = await readCells(file);
  const filled = (row: string[]) => row.some((cell) => cell.trim());
  const top = cells.findIndex(filled);
  if (top < 0) throw new FileProblem("ไฟล์นี้ว่าง");

  const titles = cells[top]!.map(plain);
  const [buddyColumn, budderColumn] = sides.map((role) =>
    titles.findIndex((title) =>
      headers[role].some((alias) => plain(alias) === title),
    ),
  ) as [number, number];
  if (buddyColumn < 0 || budderColumn < 0) {
    throw new FileProblem(
      "ไม่เจอหัวคอลัมน์ Buddy และ Budder ใส่ไว้ที่แถวแรก แล้วลองอีกครั้ง",
    );
  }

  const rows: ReadPair[] = [];
  const wrong: WrongPair[] = [];
  /** Pairs that are in the web already. */
  let same = 0;
  cells.forEach((row, index) => {
    const written = {
      buddy: row[buddyColumn]?.trim() ?? "",
      budder: row[budderColumn]?.trim() ?? "",
    };
    if (index <= top || !(written.buddy || written.budder)) return;
    const number = index + 1;
    const problems: WrongPair["problems"] = [];
    const found: Partial<Record<PairRole, StaffPerson>> = {};
    for (const role of sides) {
      const person = written[role]
        ? findPerson(written[role], people)
        : `ไม่มี ${roleNames[role]}`;
      if (typeof person === "string") problems.push({ role, message: person });
      else {
        found[role] = person;
        written[role] = nameOf(person);
      }
    }

    const { buddy, budder } = found;
    if (
      buddy &&
      budder &&
      pairs.some(
        (pair) => pair.buddy.id === buddy.id && pair.budder.id === budder.id,
      )
    ) {
      same++;
      return;
    }
    if (buddy && buddy === budder) {
      problems.push({ role: "budder", message: "เป็นคนเดียวกันทั้งสองช่อง" });
    } else {
      for (const role of sides) {
        const person = found[role];
        if (!person) continue;
        const before = rows.find((other) => other[role].id === person.id);
        const taken = pairs.some((pair) => pair[role].id === person.id);
        if (before || taken) {
          problems.push({
            role,
            message: `${nameOf(person)} เป็น ${roleNames[role]} แล้วใน${before ? `แถว ${before.number}` : "เว็บ"}`,
          });
        }
      }
    }
    if (buddy && budder && problems.length === 0) {
      const warnings = pairWarnings(buddy, budder, pairs);
      rows.push({ number, buddy, budder, warnings });
    } else {
      wrong.push({ number, written, problems });
    }
  });
  if (rows.length + wrong.length + same === 0) {
    throw new FileProblem("ไฟล์นี้มีแต่หัวคอลัมน์ ยังไม่มีคู่");
  }
  return { rows, wrong, same };
}
