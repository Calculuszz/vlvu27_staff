// Creates the users of src/app/dev/login in the local Supabase and puts them on
// the Staff list. Can run again at any time: `pnpm db:test-users`.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const users = JSON.parse(
  readFileSync(new URL("../src/app/dev/login/users.json", import.meta.url)),
);

const password = process.env.DEV_LOGIN_PASSWORD;
if (!password) stop("Set DEV_LOGIN_PASSWORD in .env.local first.");

const supabase = (...args) =>
  execFileSync("pnpm", ["exec", "supabase", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });

const status = JSON.parse(supabase("status", "--output", "json"));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
// These accounts share a password and have every role, so never anywhere else.
for (const address of [url, status.API_URL]) {
  if (!["127.0.0.1", "localhost"].includes(URL.parse(address)?.hostname)) {
    stop("This only works with the Supabase on this machine.");
  }
}

const { auth } = createClient(status.API_URL, status.SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
for (const { login } of users) {
  const { error } = await auth.admin.createUser({
    email: `${login}@example.test`,
    password,
    email_confirm: true,
  });
  if (error && error.code !== "email_exists") stop(error.message);
}

// The tables of the Staff list cannot be reached through the API.
const list = JSON.stringify(users).replaceAll("'", "''");
supabase(
  "db",
  "query",
  `do $$
  declare
    test_user record;
    account uuid;
    person uuid;
  begin
    for test_user in
      select * from jsonb_to_recordset('${list}')
        as t (login text, name text, department text, role text, answers text, deletes text)
      -- The guest is there to see what people who are not on the list see.
      where department is not null
    loop
      select id into account from auth.users where email = test_user.login || '@example.test';
      insert into private.staff (email, nickname, department, user_id)
      values (test_user.login || '@example.test', test_user.name, test_user.department, account)
      on conflict (email) do update
        set nickname = excluded.nickname, department = excluded.department,
          user_id = excluded.user_id, active = true
      returning id into person;
      delete from private.staff_roles where staff_id = person;
      if test_user.role is not null then
        insert into private.staff_roles (staff_id, role) values (person, test_user.role);
      end if;
      if test_user.answers is not null then
        insert into private.support_handlers (duty, user_id, name)
        values (test_user.answers, account, test_user.name)
        on conflict (duty) do update set user_id = excluded.user_id, name = excluded.name;
      end if;
      if test_user.deletes is not null then
        insert into private.data_keepers (duty, user_id, name)
        values (test_user.deletes, account, test_user.name)
        on conflict (duty) do update set user_id = excluded.user_id, name = excluded.name;
      end if;
    end loop;
  end $$;`,
);
console.log(`Ready: ${users.length} test users. Open /dev/login to use them.`);

function stop(message) {
  console.error(message);
  process.exit(1);
}
