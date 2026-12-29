# Vid Luv Vid U

Vid Luv Vid U (VLVU27) is an internal web application for staff. One Google sign-in gives access to two systems:

- **Buddy&Budder** helps buddy pairs stay in touch and complete weekly missions together.
- **Mental Health** gives staff a private place to check in on how they feel and to ask HR for support.

> **Status:** The project foundation is in place. Sign-in, roles, the Staff list and Mental Health work. A tour teaches the web app on the first visit. In Buddy&Budder, the home, pairs, profiles, the chat, the letters, the missions, the leaderboard and Vid Love Tok work.

## Tech Stack

| Area           | Tools                                              |
| -------------- | -------------------------------------------------- |
| Application    | Next.js 16, React 19, TypeScript 6, Tailwind CSS 4 |
| Backend        | Supabase (Postgres, Auth, Realtime)                |
| Code quality   | ESLint, Prettier, Knip, Husky, commitlint          |
| Testing        | Vitest, Testing Library, MSW, Playwright, pgTAP    |
| Monitoring     | Sentry, Pino                                       |
| Infrastructure | Docker, GitHub Actions, Dependabot                 |

## Getting Started

### Prerequisites

- Node.js 24
- pnpm 12
- Docker Desktop, which runs Supabase on your machine

### Installation

1. Install the dependencies.

   ```bash
   pnpm install
   ```

2. Start Supabase locally. The first run downloads several images and takes a few minutes.

   ```bash
   pnpm db:start
   ```

3. Create your environment file. The default values already work with the local Supabase.

   ```bash
   cp .env.example .env.local
   ```

4. Choose a password for the test users: set `DEV_LOGIN_PASSWORD` in `.env.local`, then create them.

   ```bash
   pnpm db:test-users
   ```

5. Start the development server.

   ```bash
   pnpm dev
   ```

The application runs at <http://localhost:3000>. Sign in at <http://localhost:3000/dev/login> as Staff, as an admin, or as someone who is not on the Staff list. That page and these users exist during development only. API documentation is available at <http://localhost:3000/api/docs> during development only.

### Using a Hosted Supabase Project

Skip step 2, then replace the URL and publishable key in `.env.local` with the values from your Supabase project settings.

## Environment Variables

Variables are validated in `src/env.ts`. The build stops if a required value is missing or invalid.

| Variable                                            | Required | Description                                            |
| --------------------------------------------------- | -------- | ------------------------------------------------------ |
| `NEXT_PUBLIC_SUPABASE_URL`                          | Yes      | Supabase project URL                                   |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`              | Yes      | Supabase publishable key                               |
| `SUPABASE_INTERNAL_URL`                             | No       | Supabase URL used by the server when running in Docker |
| `DEV_LOGIN_PASSWORD`                                | No       | Password of the local test users. Development only     |
| `LOG_LEVEL`                                         | No       | Server log level. Defaults to `info`                   |
| `NEXT_PUBLIC_SENTRY_DSN`                            | No       | Turns on error reporting when set                      |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | No       | Upload source maps to Sentry during the build          |

## Available Commands

| Command              | Description                                                                |
| -------------------- | -------------------------------------------------------------------------- |
| `pnpm dev`           | Start the development server                                               |
| `pnpm build`         | Create a production build                                                  |
| `pnpm check`         | Run linting, formatting, type, unused code and unit test checks            |
| `pnpm test:e2e`      | Run browser tests against the production build                             |
| `pnpm test:e2e:db`   | Run the main paths against the local Supabase. Requires `pnpm db:start`    |
| `pnpm test:db`       | Run database access tests. Requires `pnpm db:start`                        |
| `pnpm db:reset`      | Rebuild the local database from its migrations                             |
| `pnpm db:test-users` | Create the test users in the local database, or put them back as they were |
| `pnpm db:types`      | Generate TypeScript types from the local database                          |

Before running the browser tests for the first time, install the browser with `pnpm exec playwright install chromium`. Run `pnpm build` before each `pnpm test:e2e`, and stop the development server first. The browser tests use a small stand-in for Supabase, `e2e/supabase-stub.mjs`.

`pnpm test:e2e:db` is for what needs a real database, such as two people in a chat. Run `pnpm build` before it too, with the local Supabase in `.env.local`. It makes its own two people, one mission and one Mood Check round, starts them over every time and leaves everyone else's data alone. The two people and their pair stay in the database, so run `pnpm db:reset` before `pnpm test:db`.

Run `pnpm db:reset` before `pnpm test:db` if you have created the test users, because the tests expect an empty database. Then create the users again.

## Running with Docker

The following command builds and runs the production image:

```bash
docker compose --env-file .env.local up --build
```

If Supabase is running on the same machine, first set `SUPABASE_INTERNAL_URL=http://host.docker.internal:54321` in `.env.local`.

## Database Migrations

Every database change is a migration file in `supabase/migrations`.

1. Create a file with `pnpm exec supabase migration new <name>` and write the SQL in it.
2. Test it locally with `pnpm db:reset` and `pnpm test:db`.
3. Open a pull request. CI applies all migrations to a temporary database and runs the access tests.
4. After the merge into `main`, CI applies new migrations to production once every other check has passed.

Step 4 needs the following values under **Settings > Secrets and variables > Actions** in GitHub. The step is skipped until `SUPABASE_PROJECT_ID` is set.

| Name                    | Type     | Description                                 |
| ----------------------- | -------- | ------------------------------------------- |
| `SUPABASE_PROJECT_ID`   | Variable | Project ID from the Supabase dashboard URL  |
| `SUPABASE_ACCESS_TOKEN` | Secret   | Supabase personal access token              |
| `SUPABASE_DB_PASSWORD`  | Secret   | Database password of the production project |

Do not edit a migration after it has been merged. Add a new one instead.

See [Database Design](docs/database.md) for how the tables fit together.

## Deployment

The app runs on Vercel, in the project `vlvu27-staff`. Every merge into `main` builds and releases it, with no token in GitHub. Pull requests get no preview, because a preview would use the production database.

- The functions run in Singapore (`sin1`), next to the database. Keep both in the same region: every page asks the database several times.
- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are set for production in Vercel. Never set `DEV_LOGIN_PASSWORD` there.
- A release has to wait for the database. In Vercel, under **Settings > Build and Deployment > Deployment Checks**, require the GitHub check **Apply migrations to production**. Without it, new code can go live a few minutes before its migrations, and also when a test fails.
- To go back to the version before, use **Instant Rollback** in Vercel. It does not undo migrations, and new merges stay offline until a deployment is promoted again.

## Signing In with Google

People sign in with Google, and only those on the Staff list get in. A student email is matched by the student ID before the @, any other account by its whole email.

1. In the [Google Cloud console](https://console.cloud.google.com/auth/clients), create an OAuth client of the type **Web application**. Its redirect URI is `https://<project-id>.supabase.co/auth/v1/callback`. The app only asks for the name and email.
2. In the Supabase dashboard, open **Authentication > Sign In / Providers**. Turn on **Google** with the client ID and secret, and turn off **Email**, so nobody can make an account another way.
3. Under **Authentication > URL Configuration**, set the site URL to the address of the app and add that address followed by `/**` to the redirect URLs.

To try Google on your own machine, add `http://127.0.0.1:54321/auth/v1/callback` to the client's redirect URIs. Set `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` in your terminal, set `enabled` to `true` for Google in `supabase/config.jsonc` without committing it, and restart Supabase.

Google does not allow signing in inside the browser of LINE, Instagram and similar apps. `/login` finds out and shows how to open a real browser.

## The Staff List and Roles

There is one role. An admin opens every admin page from `/admin`: the pairs, the missions and the ranking, who takes part, announcements, the clips, the Staff list, Mental Health, and who else is an admin. Everyone else on the list is ordinary Staff. Admins are Staff too.

Requests to HR and deleting Mental Health data are not part of the role. They belong to the people named for them, as described below.

The first admin is added in the SQL editor of the Supabase dashboard. Everyone else is added in the app. Never commit a real student ID, name or email.

```sql
with person as (
  insert into private.staff (student_id, nickname) values ('0000000000', 'Name to show')
  on conflict (student_id) do update set active = true
  returning id
)
insert into private.staff_roles select id, 'admin' from person
on conflict do nothing;
```

Admins import the list from HR at `/buddy/admin/staff`, as `.xlsx` or `.csv` (UTF-8). The first row holds the names of the columns, in Thai or English, in any order:

| Column           | Needed                    | Notes                                                                 |
| ---------------- | ------------------------- | --------------------------------------------------------------------- |
| รหัสนิสิต           | Yes, or a student email   | 10 digits                                                             |
| อีเมล             | Only without a student ID | For people who sign in with another Google account                    |
| ชื่อ-นามสกุล        | No                        | Or ชื่อ and นามสกุล in two columns                                       |
| ชื่อเล่น            | No                        | Without it, nobody can thank this person                              |
| ฝ่าย              | No                        | Has to be in `private.departments`                                    |
| คณะ, ภาควิชา, ชั้นปี | No                        |                                                                       |
| ของที่ชอบกิน        | No                        | Up to five with commas between them, or in columns that end in 1 to 5 |

Staff can also write their favorite foods themselves, at `/profile/foods`. A file that has them replaces what someone wrote, so leave that column out unless HR asked for them.

Nothing is saved before the admin has seen what will change. A blank cell keeps what is there, and someone who is missing from the file stays on the list. Turn people off one at a time: they are out at once, and nothing they wrote is lost.

## Buddy&Budder Pairs

Admins make pairs at `/buddy/admin/pairs`: two people at a time, or many from an `.xlsx` or `.csv` file with the columns Buddy and Budder. Each cell holds a student ID, an email, or a nickname that only one person has. The admin sees which rows are wrong before anything is saved, and importing the same file twice adds nothing twice.

Everyone can be the buddy in one pair and the budder in another. The members of a pair never change: a change ends the pair and starts a new, empty one.

## Scores and the Ranking

A mission that both of a pair have confirmed gives 10 points, and 5 more when they also did the week before. A special mission gives 20. Staff see the first ten pairs at `/buddy/leaderboard`, by alias, and always where their own pairs are. Below it is a star for each week that the pair has done, with the points and the streak of this moment.

The ranking does not move by itself. After each regular meeting, an admin presses "อัปเดตอันดับ" at `/buddy/admin/missions`, looks at the preview and confirms. Before the first time, Staff see the day of the next event whose name has "ประชุมสามัญ" in it.

Write what the first place wins in `src/lib/leaderboard/prize.ts` once HR has decided.

## Vid Love Tok

Admins choose TikTok clips for Staff at `/buddy/admin/clips`. They paste the full link of a clip, see it play and give it a name. A short link such as `vt.tiktok.com` does not hold the number of the clip: open it in a browser first and copy the link from there. Only that number is stored, so the link does not say who shared it.

Staff watch the clips one at a time at `/buddy/tok`, in TikTok's own player, and can send one into the chat with their partner. TikTok sees that someone watches, and the page says so. While there is no clip to show, the menu leaves the page out.

When TikTok says that a clip is gone, Staff can go on to the next one, and the clip is marked in the list of the admins. They hide it, or keep it when it still opens. Hiding a clip also takes it out of the chats it was sent to.

## Announcements

Admins write news and onsite events at `/buddy/admin/announcements`. An event needs a name, a day, a time and a place before Staff can see it; until then it is a draft. Staff read them at `/news`, and the pager on the Overview shows the next event. A hand points at the pager until the person has opened that event.

When the day, time or place of a published event changes, Staff see the old one crossed out. A published event is cancelled, not deleted, so its link keeps working and says so.

## Chat

Staff write to their buddy and their budder at `/buddy/messages`. They see each other's alias and never a real name or a Staff ID. After a pair ends, both can still read the chat, but nobody can write in it.

Only the two of them can read a chat. Admins see how many messages a pair has, and the messages that were reported. The person who wrote a reported message is not told.

A new message sends an empty signal through Supabase Realtime, and the browser then asks the database for the messages. When Realtime does not work, the browser asks every five seconds. What someone is writing, and messages that could not be sent, stay in that browser tab until they are sent or the person signs out.

### Secret Letters

At `/buddy/messages/letters`, Staff write longer letters to their partner, at most 5 a day to each. A letter is signed with the alias or with a name made up for that letter. The partner opens the envelope by pressing it, and only then does the text leave the database. The sender is not told when it is opened.

Whoever writes can tick a box to show their real name too. It has no effect until the reveal, and before that the name does not leave the database either.

A letter that was not sent yet stays in the browser of the one who writes it, separately for each account, until it is sent or thrown away or the account signs out.

### Hints

Everyone writes four hints about themselves at `/buddy/setup/hints`, one for each question in `src/lib/hints/schema.ts`. Their partner reads them at `/buddy/partner/hints`: the first comes with the pair, and one more every Monday after that. A hint that has come out can no longer be changed, but one that is still empty can be written late. After the reveal, all four are open.

If pairs are made before the project starts, set the day of the first hint in the SQL editor of the Supabase dashboard. It counts at once.

```sql
insert into private.project (hints_from) values ('2099-12-31')
on conflict (only_row) do update set hints_from = excluded.hints_from;
```

### The Reveal

At `/buddy/partner`, Staff see their partner's alias, hints and favorite foods. The names and the rest stay in the database until the reveal, and nothing is revealed before there is a date. Set it, or take it away again with `null`, in the SQL editor of the Supabase dashboard. It counts at once.

```sql
insert into private.project (reveal_at) values ('2099-12-31 18:00+07')
on conflict (only_row) do update set reveal_at = excluded.reveal_at;
```

At `/buddy/reveal`, a ticket for each partner counts down to that moment, and then Staff tear it to see who it was. The home of Buddy&Budder leads there. The countdown follows the clock of the device, but the names only come once the database says that it is time. Which tickets someone has torn is only kept in their browser. The partner's page has the names from the reveal on, whether or not the ticket was torn.

`private.partner_fields` says when a partner sees each of the other things: `always`, `after_reveal` or `never`. HR has not decided yet, so it shows the least, and what someone expects of the project and their birthday are on `never`. The names always wait for the reveal.

```sql
update private.partner_fields set shown = 'always' where field = 'faculty';
```

## Notifications

The photo of the visitor on the Overview and the home of Buddy&Budder shows how many things are new: a message from their partner, a mission that began, or a letter. It opens a menu with `/notifications`, where all of them are, and the profile. When something new comes in while the web is open, a dark pill at the top of the page also stretches into a slip about it, once. It goes away after ten seconds, or when it is thrown up or to a side. Nothing is sent by email or to the phone.

A notification names the partner by alias and never shows what a message or a letter says. Opening the chat, the mission or the letter marks it as read. Slips never come up in Mental Health, because those pages are anonymous.

## Reported Messages

Admins decide about reported messages and letters at `/buddy/admin/reports`. They read the message, the reason and what the reporter added, but nothing around it. Hiding a message takes it away from both people, and clearing it gives it back to the one who reported it. Both can be changed later, and the database keeps who made the last decision.

The list does not say who sent a message. An admin can ask for the alias, never the real name, also when a letter was signed with another name, and the database records who asked in `private.report_views`. Admins do not see reports about messages they sent themselves, so there should be at least two admins.

Admins see a notice on the home page while something waits. Nothing is sent by email, and nothing is passed on to HR by the app.

## Participation and Export

Admins see how each pair takes part at `/buddy/admin/participation`: the missions it has done, its points and when one of the two last used the app. Of the chat they only see whether there is one. The list can show only the pairs that have done nothing, that are not both on the web yet, or where nobody confirmed or wrote anything for two weeks.

**Export** makes a `.csv` file of every pair, for Excel. The database records who took it and when, in `private.exports`. The file leaves out the last visit, because next to the day an anonymous message came in it could tell who wrote it. Never add anything from Mental Health to this page or the file.

## Who Answers Requests to HR

Staff can only send a request to HR once two people are set up to answer it: one main person and one backup. Only these two can open `/care/admin/support`. Other admins cannot. Each time one of them opens a contact, the database records it.

Both people need to be on the Staff list and to have signed in once. Someone who is turned off there can no longer answer. Then run this in the SQL editor of the Supabase dashboard, with their real details. Never commit those.

```sql
begin;
delete from private.support_handlers;
insert into private.support_handlers (duty, user_id, name)
select 'main', id, 'Name to show' from auth.users where email = 'main@example.com';
insert into private.support_handlers (duty, user_id, name)
select 'backup', id, 'Name to show' from auth.users where email = 'backup@example.com';
commit;
```

The backup sees a notice on the home page when a request has waited more than two working days. Public holidays count as working days. Nothing is sent by email or LINE.

## Who Can Be Thanked

Staff can only thank people who are on the Staff list with a nickname, are not turned off, and have signed in once. The nickname is also what a signed message shows.

A message without a name does not store who sent it, so nobody can look that up later. Admins see the total and the reported messages at `/care/admin/thanks`, without who wrote or received them.

A message can go to several people, to a whole department or to everyone. The sender ticks departments from the chart and types nicknames, and nothing is sent while a typed name is not exactly one person. Each receiver gets a copy of their own and is not told about the others. The copies share a random key, so a sender takes them all back at once, and hiding one reported copy hides the rest. A message with a picture goes to 20 people at most, because every copy stores the picture.

Senders can take a message back at `/care/thanks/sent`. For a message without a name, the only key is in the browser that sent it, so it cannot be taken back from anywhere else. Taking a message back deletes it with its picture, unless it was reported and an admin has not cleared it. Admins then still see it, and the receiver does not.

Pictures are drawn again in the browser before sending, which removes the place, time and phone model from a photo. They are stored in the `thanks` table and not in Supabase Storage, which records who uploads. Song links are rebuilt from the ID of the song, because copied links can tell who shared them.

## Who Deletes Mental Health Data

Nothing is deleted by itself. The head of HR approves each set of data at `/admin/deletion` once it is due, then the system admin named below deletes it there. Approving the requests left after the project covers only those from before the approval. Only these two see a link to it in the Mental Health menu. Both see a notice on the home page when something waits for them, and the database records every deletion. Deleted data cannot be brought back from the app.

| Data                                      | Due                                                                    |
| ----------------------------------------- | ---------------------------------------------------------------------- |
| Who answered a Mood Check round           | When the round closes                                                  |
| Requests to HR                            | 30 days after closing, at most 30 days after the project               |
| Mood Check answers and anonymous messages | Within 30 days after the project. Only the number of each answer stays |
| Thank-you messages and their pictures     | Together with the answers                                              |
| Questions about data, with their answers  | Together with the answers                                              |
| "You Said, We Did" drafts                 | Together with the answers. Published summaries stay                    |

Set the two people and the last day of the project in the SQL editor of the Supabase dashboard. Both people need to be on the Staff list and to have signed in once, and they cannot be the same person. Never commit their details.

```sql
begin;
delete from private.data_keepers;
insert into private.data_keepers (duty, user_id, name)
select 'approver', id, 'Name to show' from auth.users where email = 'head-of-hr@example.com';
insert into private.data_keepers (duty, user_id, name)
select 'admin', id, 'Name to show' from auth.users where email = 'admin@example.com';
insert into private.project (ends_on) values ('2099-12-31')
on conflict (only_row) do update set ends_on = excluded.ends_on;
commit;
```

No new Mood Check round opens after the last day. The record of who opened a contact stays, without saying whose it was. Backups made by Supabase are not covered. Published "You Said, We Did" summaries stay too: they hold no link to the messages they sum up. A summary cannot be published while it repeats a long piece of something Staff typed. Admins can delete drafts at `/care/admin/changes` at any time. The beginning of a thank-you message without a name also stays in the browser that sent it, where only its sender sees it.

## Project Structure

```text
src/app/          Pages and API routes
src/components/   Buttons, forms, pages and states that both systems use
src/lib/          Supabase clients, logging, and shared code
src/env.ts        Environment variable validation
src/test/         Unit test setup
e2e/              Browser tests
docs/             Database design
supabase/         Local Supabase configuration and database tests
```

Import buttons, forms and pages from `src/components/ui.tsx`. A Buddy&Budder page is a `BuddyPage`, which sets `data-system="buddy"`, and the bar, the main button and the paper take the colors of that system. `TabBar` is its menu at the bottom, `SendButton` the button of a form, and `state-screen.tsx` has what to show while something loads.

## Contributing

1. Create a branch from `main`.
2. Run `pnpm check` before opening a pull request.
3. Write commit messages in the [Conventional Commits](https://www.conventionalcommits.org) format, such as `feat: add the missions page`.

Git hooks check changed files and the commit message on every commit, and check types on every push.

## Privacy and Security

Anonymous answers must stay anonymous, including in the database and logs. Please follow these rules:

- Enable row level security on every table in the `public` and `private` schemas. A database test checks this.
- Never log what a person writes. Never log a user ID alongside Mood Check or Anonymous Feedback activity.
- Keep what people type in a Mood Check in `private.survey_texts`, never next to their department or their other answers.
- Requests to talk to HR name the person. Never link one to a Mood Check answer or an anonymous message, not even by saying which page the person came from.
- Questions about data (`/care/data-questions`) keep the account, only to bring the answer back. Admins never see it. Never store which page the person came from.
- The notice above each form (`src/app/care/privacy.tsx`) says what is kept, who sees it and for how long. Change it together with the code it describes, and have HR approve the text.
- A page that sends something without a name belongs in `anonymousForms` in `src/proxy.ts`. Checking the session there would make Supabase log the person next to what they send.
- Keep Sentry limited to errors and stack traces. The settings are in `src/lib/sentry-options.ts`.
- Never commit `.env.local` or any secret key.
