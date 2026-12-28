import { similarPeople } from "@/lib/thanks/match";
import {
  fieldNames,
  type StaffField,
  staffFields,
  staffInput,
  type StaffInput,
} from "./schema";

export type StaffRow = { number: number; person: StaffInput };
export type RowProblem = {
  number: number;
  /** What the row says, to find the person again. */
  written: Record<StaffField, string>;
  problems: { field: StaffField; message: string }[];
};

/** Something wrong with the whole file. The message is for the person. */
export class FileProblem extends Error {}

const headers: Record<StaffField | "first_name" | "last_name", string[]> = {
  student_id: [
    "รหัสนิสิต",
    "เลขประจำตัว",
    "เลขประจำตัวนิสิต",
    "รหัสประจำตัว",
    "รหัสประจำตัวนิสิต",
    "รหัส",
    "student id",
    "id",
  ],
  email: ["อีเมล", "อีเมล์", "เมล", "email", "e-mail", "email address", "gmail"],
  full_name: [
    "ชื่อ-นามสกุล",
    "ชื่อ-สกุล",
    "ชื่อนามสกุล",
    "ชื่อจริง-นามสกุล",
    "full name",
    "name",
  ],
  first_name: ["ชื่อ", "ชื่อจริง", "first name"],
  last_name: ["นามสกุล", "สกุล", "last name", "surname"],
  nickname: ["ชื่อเล่น", "nickname"],
  department: ["ฝ่าย", "department", "team"],
  faculty: ["คณะ", "faculty"],
  major: ["ภาควิชา", "ภาค", "สาขา", "major"],
  year: ["ชั้นปี", "ปี", "ชั้นปีที่", "year"],
  favorite_foods: [
    "ของที่ชอบกิน",
    "ของกินที่ชอบ",
    "อาหารที่ชอบ",
    "อาหารโปรด",
    "ของโปรด",
    "favorite foods",
    "favorite food",
  ],
};

/** A title without spaces and signs, to compare it with an alias. */
export const plain = (header: string) =>
  header
    .normalize("NFC")
    .toLowerCase()
    .replace(/\(.*?\)|[\s_\-–.:*]/g, "");

/** Which column holds what. The first of two columns with one meaning counts. */
function findColumns(titles: string[]) {
  const names = titles.map(plain);
  const find = (field: keyof typeof headers) =>
    names.findIndex((name) =>
      headers[field].some((alias) => plain(alias) === name),
    );
  return Object.fromEntries(
    Object.keys(headers).map((field) => [
      field,
      find(field as keyof typeof headers),
    ]),
  ) as Record<keyof typeof headers, number>;
}

/** The food can be in one column, or in one each with a number at the end. */
const findFoodColumns = (titles: string[]) =>
  titles.flatMap((title, index) => {
    const name = plain(title).replace(/\d+$/, "");
    return headers.favorite_foods.some((alias) => plain(alias) === name)
      ? index
      : [];
  });

/** The cells of a file, always as text. */
export async function readCells(file: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } =
      await import("read-excel-file/universal-single-thread");
    try {
      const rows = await readSheet(file);
      return rows.map((row) => row.map((cell) => String(cell ?? "")));
    } catch {
      throw new FileProblem(
        "เปิดไฟล์นี้ไม่ได้ บันทึกใหม่เป็น .xlsx หรือ .csv แล้วลองอีกครั้ง",
      );
    }
  }
  if (!/\.csv$/i.test(file.name)) {
    throw new FileProblem("ใช้ได้เฉพาะไฟล์ .xlsx หรือ .csv");
  }

  let content: string;
  try {
    // This also leaves out the mark that Excel puts at the start.
    content = new TextDecoder("utf-8", { fatal: true }).decode(
      await file.arrayBuffer(),
    );
  } catch {
    throw new FileProblem(
      "ตัวอักษรไทยในไฟล์นี้อ่านไม่ออก ใน Excel ให้บันทึกเป็น CSV UTF-8 หรือ .xlsx แล้วลองอีกครั้ง",
    );
  }
  const { default: Papa } = await import("papaparse");
  // Blank lines stay, so the numbers match what a spreadsheet shows.
  return Papa.parse<string[]>(content).data;
}

/**
 * Reads the list from HR. Runs in the browser, so rows that turn out to be wrong
 * never leave it. The row numbers are those of the spreadsheet.
 */
export async function readStaffFile(file: File, departments: string[]) {
  const cells = await readCells(file);
  const filled = (row: string[]) => row.some((cell) => cell.trim());
  const top = cells.findIndex(filled);
  if (top < 0) throw new FileProblem("ไฟล์นี้ว่าง");

  const columns = findColumns(cells[top]!);
  const foodColumns = findFoodColumns(cells[top]!);
  if (columns.student_id < 0 && columns.email < 0) {
    throw new FileProblem(
      "ไม่เจอหัวคอลัมน์รหัสนิสิตหรืออีเมล ใส่หัวคอลัมน์ไว้ที่แถวแรก แล้วลองอีกครั้ง",
    );
  }

  const rows: StaffRow[] = [];
  const wrong: RowProblem[] = [];
  cells.forEach((row, index) => {
    if (index <= top || !filled(row)) return;
    const cell = (column: number) => row[column]?.trim() ?? "";
    const written = Object.fromEntries(
      staffFields.map((field) => [field, cell(columns[field])]),
    ) as RowProblem["written"];
    written.full_name ||=
      `${cell(columns.first_name)} ${cell(columns.last_name)}`.trim();

    written.favorite_foods = foodColumns.map(cell).filter(Boolean).join(", ");

    const number = index + 1;
    const { data: person, error } = staffInput.safeParse(written);
    const problems = (error?.issues ?? []).map(({ path, message }) => ({
      field: path[0] as StaffField,
      message,
    }));

    const department = person?.department ?? written.department;
    if (department && !departments.includes(department)) {
      const [similar] = similarPeople(
        departments.map((name) => ({ name })),
        department,
      );
      problems.push({
        field: "department",
        message: `ไม่มีฝ่ายนี้${similar ? ` หมายถึง ${similar.name} หรือเปล่า` : ""}`,
      });
    }
    if (person && problems.length === 0) rows.push({ number, person });
    else wrong.push({ number, written, problems });
  });
  if (rows.length + wrong.length === 0) {
    throw new FileProblem("ไฟล์นี้มีแต่หัวคอลัมน์ ยังไม่มีรายชื่อ");
  }

  // Every row of someone who is there twice is wrong, since only HR knows which
  // of them is right.
  const right = rows.filter((row) => {
    const problems = (["student_id", "email"] as const).flatMap((field) => {
      const others = rows.filter(
        (other) =>
          other !== row &&
          row.person[field] &&
          other.person[field] === row.person[field],
      );
      if (others.length === 0) return [];
      return {
        field,
        message: `${fieldNames[field]}ซ้ำกับแถว ${others.map(({ number }) => number).join(", ")}`,
      };
    });
    if (problems.length === 0) return true;
    wrong.push({ number: row.number, written: row.person, problems });
    return false;
  });
  return {
    rows: right,
    wrong: wrong.sort((a, b) => a.number - b.number),
  };
}
