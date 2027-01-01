import type { Person } from "./schema";

const noDepartment = "ยังไม่มีฝ่าย";
export const departmentOf = (person: Person) =>
  person.department ?? noDepartment;

/** By name, with the people who have no department last. */
export const departmentsOf = (people: Person[]) =>
  [...new Set(people.map(departmentOf))].sort((a, b) =>
    a === noDepartment ? 1 : b === noDepartment ? -1 : a.localeCompare(b, "th"),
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
  return [
    ...whole.map((name) =>
      name === noDepartment
        ? `คนที่${noDepartment} (${size(people, name)} คน)`
        : `ทั้งฝ่าย ${name} (${size(people, name)} คน)`,
    ),
    ...(others.length > 0 ? [nameSome(others)] : []),
  ].join(", ");
}
