import { execFileSync } from "node:child_process";

/** Two Staff who exist only for these tests, so nobody else's data is touched. */
export const people = {
  one: { email: "e2e-one@example.test", alias: "E2E One" },
  two: { email: "e2e-two@example.test", alias: "E2E Two" },
};
export type Person = keyof typeof people;

/** The file with the session of one of them. */
export const sessionOf = (person: Person) =>
  `e2e/database/.auth/${person}.json`;

export const mission = {
  id: "e2e00000-0000-4000-8000-000000000001",
  title: "E2E mission",
  points: 20,
};
const surveyId = "e2e00000-0000-4000-8000-000000000002";
export const survey = { question: "E2E question", answer: "E2E answer" };

export const supabase = (...args: string[]) =>
  execFileSync("pnpm", ["exec", "supabase", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

/** Always the database on this machine: only `--remote` reaches another one. */
const run = (sql: string) =>
  supabase("db", "query", `do $$ begin ${sql} end $$;`);

const both = `(${Object.values(people)
  .map(({ email }) => `'${email}'`)
  .join(", ")})`;

/** Puts both on the Staff list, without a role, once they have an account. */
export function addToStaff() {
  for (const { email, alias } of Object.values(people)) {
    run(`
      insert into private.staff (email, nickname, department, user_id)
      select u.email, '${alias} nickname', 'Workshop', u.id
      from auth.users u where u.email = '${email}'
      on conflict (email) do update set user_id = excluded.user_id, active = true;
      insert into private.buddy_profiles (staff_id, alias)
      select s.id, '${alias}' from private.staff s where s.email = '${email}'
      on conflict (staff_id) do update set alias = excluded.alias;
    `);
  }
}

/** A new pair, with nothing in its chat and no mission done. */
export function startPair() {
  run(`
    delete from private.pairs p using private.pair_members m, private.staff s
    where m.pair_id = p.id and s.id = m.staff_id and s.email in ${both};
    with pair as (insert into private.pairs default values returning id)
    insert into private.pair_members (pair_id, staff_id, role)
    select pair.id, s.id,
      case s.email when '${people.one.email}' then 'buddy' else 'budder' end
    from pair, private.staff s where s.email in ${both};
  `);
}

const today = "(now() at time zone 'Asia/Bangkok')::date";

/** A mission that is open today and that nobody has confirmed. */
export function openMission() {
  run(`
    delete from private.mission_confirmations where mission_id = '${mission.id}';
    insert into private.missions
      (id, title, details, kind, starts_on, ends_on, published)
    values
      ('${mission.id}', '${mission.title}', 'Meet up', 'special', ${today}, ${today} + 1, true)
    on conflict (id) do update
      set starts_on = excluded.starts_on, ends_on = excluded.ends_on;
  `);
}

export function removeMission() {
  run(`
    delete from private.mission_confirmations where mission_id = '${mission.id}';
    delete from private.missions where id = '${mission.id}';
  `);
}

/** Without it, the rounds that were there before are the current ones again. */
const withoutSurvey = [
  "public.survey_responses",
  "public.survey_participants",
  "public.survey_reminders",
  "private.survey_texts",
  "private.survey_summaries",
]
  .map((table) => `delete from ${table} where survey_id = '${surveyId}';`)
  .concat(`delete from public.surveys where id = '${surveyId}';`)
  .join("\n");

/** A round of the Mood Check that nobody has answered. */
export function openSurvey() {
  const questions = JSON.stringify([
    {
      id: "e2e",
      type: "choice",
      prompt: survey.question,
      required: true,
      multiple: false,
      options: [
        { id: "a", label: survey.answer },
        { id: "b", label: "Another one" },
      ],
    },
  ]);
  // The app shows the open round that closes last.
  run(`
    ${withoutSurvey}
    insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
    select '${surveyId}', coalesce(max(s.round), 0) + 1, ${today},
      greatest(${today}, max(s.closes_on)) + 1, '18:00', '${questions}'
    from public.surveys s;
  `);
}

export const removeSurvey = () => run(withoutSurvey);
