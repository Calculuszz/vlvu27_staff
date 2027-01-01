/** Anyone who can be looked up, such as a Person. */
type Named = { name: string; department?: string | null };

/** A name without what people type differently. */
export const plain = (text: string) =>
  text.normalize("NFC").toLowerCase().replace(/\s+/g, "");

/** How many characters in a row two words have in common. */
function shared(a: string, b: string) {
  let longest = 0;
  for (let from = 0; from < a.length; from++) {
    while (b.includes(a.slice(from, from + longest + 1))) {
      if (from + longest + 1 > a.length) break;
      longest++;
    }
  }
  return longest;
}

/** People whose name or department contains the text, names first. */
export function findPeople<T extends Named>(people: T[], text: string) {
  const wanted = plain(text);
  if (!wanted) return [];
  const byName = people.filter(({ name }) => plain(name).includes(wanted));
  const byDepartment = people.filter(
    (entry) =>
      !byName.includes(entry) && plain(entry.department ?? "").includes(wanted),
  );
  return [...byName, ...byDepartment];
}

/** Up to three people whose name looks like the text. */
export function similarPeople<T extends Named>(people: T[], text: string) {
  const wanted = plain(text);
  return people
    .map((entry) => {
      const name = plain(entry.name);
      const score = shared(wanted, name);
      const shorter = Math.min(wanted.length, name.length);
      const enough = Math.min(name.length, Math.max(3, shorter / 2));
      return { entry, score: score >= enough ? score : 0 };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ entry }) => entry);
}
