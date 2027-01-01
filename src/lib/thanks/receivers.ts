import { plain } from "./match";
import type { Person } from "./schema";

const noDepartment = "ยังไม่มีฝ่าย";
export const departmentOf = (person: Person) =>
  person.department ?? noDepartment;

const departmentsOf = (people: Person[]) => [
  ...new Set(people.map(departmentOf)),
];

/** Those on the chart, and one more when someone has no department yet. */
export const withNoDepartment = (departments: string[], people: Person[]) =>
  people.some(({ department }) => !department)
    ? [...departments, noDepartment]
    : departments;

/** The departments that lead a column of the chart. */
const leads = ["อำนวยการ 1", "อำนวยการ 2", "Event", "Public Relation", "Stage"];

/** The departments in the lines of the chart. */
export function inLines(departments: string[]) {
  const lines: string[][] = [];
  for (const name of departments) {
    if (lines.length === 0 || leads.includes(name) || name === noDepartment)
      lines.push([]);
    lines.at(-1)!.push(name);
  }
  return lines;
}

/** What the sender ticked and typed to choose the receivers. */
export type Choice = {
  /** The departments that are ticked. */
  open: string[];
  /** Those ticked all at once, which show nothing more. */
  folded: string[];
  /** Those where everyone gets the message. */
  whole: string[];
  added: Person[];
  /** The name being typed in each department. */
  typed: Record<string, string>;
  /** Where a typed name was tried, so the page says when nobody has it. */
  tried: string[];
};

export const noChoice: Choice = {
  open: [],
  folded: [],
  whole: [],
  added: [],
  typed: {},
  tried: [],
};

/** The people in a department who have exactly this name. */
export function named(people: Person[], department: string, text = "") {
  const wanted = plain(text);
  return people.filter(
    (person) =>
      departmentOf(person) === department && plain(person.name) === wanted,
  );
}

/** A full name that only one person has counts before it is added. */
export function chosenFrom(choice: Choice, people: Person[]) {
  const ids = new Set(choice.added.map(({ id }) => id));
  for (const name of choice.open) {
    const exact = named(people, name, choice.typed[name]);
    if (exact.length === 1) ids.add(exact[0]!.id);
  }
  return people.filter(
    (person) =>
      ids.has(person.id) || choice.whole.includes(departmentOf(person)),
  );
}

/** The departments where the typed name is not exactly one person. */
export const unclearNames = (choice: Choice, people: Person[]) =>
  choice.open.filter(
    (name) =>
      choice.typed[name]?.trim() &&
      named(people, name, choice.typed[name]).length !== 1,
  );

/** "บีม, ต้นข้าว, ฟ้า และอีก 3 คน" */
export const nameSome = (names: string[], total = names.length) => {
  const shown = total > 4 ? names.slice(0, 3) : names;
  const more = total - shown.length;
  if (shown.length === 0) return `${total} คนที่ไม่อยู่ในรายชื่อแล้ว`;
  return shown.join(", ") + (more > 0 ? ` และอีก ${more} คน` : "");
};

/** Says who was chosen, as whole departments where everyone in one was. */
export function describeReceivers(chosen: Person[], people: Person[]) {
  const departments = departmentsOf(people);
  if (departments.length > 1 && chosen.length === people.length)
    return `ทุกฝ่าย (${people.length} คน)`;
  const size = (list: Person[], name: string) =>
    list.filter((person) => departmentOf(person) === name).length;
  const whole = departments.filter(
    (name) =>
      size(people, name) > 1 && size(chosen, name) === size(people, name),
  );
  const others = chosen
    .filter((person) => !whole.includes(departmentOf(person)))
    .map(({ name }) => name);
  const inWhole = chosen.length - others.length;
  return [
    ...(whole.length > 3
      ? [`ทุกคนใน ${whole.length} ฝ่าย (${inWhole} คน)`]
      : whole.map((name) =>
          name === noDepartment
            ? `คนที่${noDepartment} (${size(people, name)} คน)`
            : `ทั้งฝ่าย ${name} (${size(people, name)} คน)`,
        )),
    ...(others.length > 0 ? [nameSome(others)] : []),
  ].join(", ");
}
