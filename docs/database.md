# Database Design

How the tables of both systems fit together. The Staff list, the pairs, the missions and the Mental Health tables exist. The other Buddy&Budder tables are a **draft**: each one is created by the card that needs it.

## Rules for Every Table

- Turn on row level security, in `public` and in `private`. A database test checks both.
- Give no direct access. Pages call functions, which check who is asking.
- Functions use `private.my_staff_id()` to find out who that is. They never take a person from the page, or a pair. The chat is the exception: it takes the pair and checks it, because an open page would otherwise send to a new partner after a change.
- Buddy&Budder tables refer to `private.staff`, not to `auth.users`, so people can be paired before they first sign in.
- Anonymous answers never refer to either one, and never hold a time.
- Anonymous rows never show the order they came in, which could be laid next to `auth.sessions`. Whatever adds one deletes the others and inserts them all again with one `insert … order by random()`. Updating each row is not enough, because it stays on its page.

## Staff and Roles

| Table                 | Holds                                                                         |
| --------------------- | ----------------------------------------------------------------------------- |
| `private.staff`       | One row per person on HR's list. `user_id` is filled in at the first sign-in  |
| `private.staff_roles` | `admin`. Ordinary Staff have no row                                           |
| `private.departments` | The departments in the organisation chart, shared with the Mood Check results |

Someone who leaves is turned off with `active`, not deleted, because pairs and scores refer to the row.

The import checks each row before saving it. When a table constraint refuses a row, Postgres writes the whole row to its log, names included.

## Buddy&Budder (Draft)

```mermaid
erDiagram
  staff ||--o{ staff_roles : has
  staff ||--o| buddy_profiles : writes
  staff ||--o{ hints : writes
  pair_members ||--o{ opened_hints : opens
  staff ||--o{ pair_members : "is in"
  pairs ||--|{ pair_members : "has two"
  pair_members ||--o{ messages : sends
  clips |o--o{ messages : "is sent in"
  pair_members ||--o{ letters : sends
  pair_members ||--o{ mission_confirmations : confirms
  missions ||--o{ mission_confirmations : "is confirmed in"
  messages ||--o| message_reports : "is reported in"
  letters ||--o| message_reports : "is reported in"
  pairs ||--o{ leaderboard_snapshots : "is ranked in"

  staff {
    uuid id PK
    text student_id UK
    text email UK
    text favorite_foods "up to five, with commas"
    boolean active
    uuid user_id UK
  }
  staff_roles {
    uuid staff_id PK
    text role PK
  }
  pairs {
    uuid id PK
    timestamptz started_at
    timestamptz ended_at "empty while active"
  }
  pair_members {
    uuid pair_id PK
    uuid staff_id PK
    text role "buddy or budder"
    boolean active
  }
  buddy_profiles {
    uuid staff_id PK
    text alias UK
    text expectation
    date birthday
    bytea photo "a JPEG"
    timestamptz updated_at
  }
  hints {
    uuid staff_id PK
    integer number PK "1 to 4"
    text body
  }
  opened_hints {
    uuid pair_id PK
    uuid reader_id PK
    integer number PK
  }
  messages {
    uuid id PK
    uuid pair_id FK
    uuid sender_id FK
    text body "may be empty with a clip"
    uuid clip_id FK
    timestamptz sent_at
  }
  clips {
    uuid id PK
    text video_id UK "the number at TikTok"
    text caption
    integer position
    boolean hidden
    timestamptz failed_at "when Staff could not open it"
  }
  letters {
    uuid id PK
    uuid pair_id FK
    uuid sender_id FK
    text signed_as
    text body
    boolean show_real_name
    timestamptz sent_at
    timestamptz opened_at
  }
  message_reports {
    uuid id PK
    uuid message_id FK "this or letter_id"
    uuid letter_id FK
    uuid reporter_id FK
    text reason
    text details
    timestamptz reported_at
    text review "hidden or cleared"
    uuid reviewed_by FK
    timestamptz reviewed_at
  }
  missions {
    uuid id PK
    text title
    text details
    text kind "weekly or special"
    integer week_no UK "weekly only"
    date starts_on
    date ends_on
    boolean published
  }
  mission_confirmations {
    uuid mission_id PK
    uuid pair_id PK
    uuid staff_id PK
    timestamptz confirmed_at
  }
  leaderboard_snapshots {
    timestamptz published_at PK
    uuid pair_id PK
    integer score
    integer rank
  }
  announcements {
    uuid id PK
    text kind "news or event"
    text title
    text body
    date day "events only, Thai time"
    time clock "events only, Thai time"
    timestamptz starts_at "from day and clock"
    text place
    text picture "file in announcement-images"
    timestamptz published_at "empty for a draft"
    timestamptz previous_starts_at
    text previous_place
    timestamptz changed_at
    timestamptz cancelled_at
    text cancel_reason
    timestamptz updated_at
  }
  opened_events {
    uuid announcement_id PK
    uuid staff_id PK
  }
  notification_reads {
    uuid staff_id PK
    uuid item_id PK "a pair, a mission or a letter"
    timestamptz read_at
  }
```

| Table                                   | Created in                                                                                                 |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `pairs`, `pair_members`                 | [VLV-99](https://linear.app/vlvu2027/issue/VLV-99)                                                         |
| `buddy_profiles`                        | [VLV-102](https://linear.app/vlvu2027/issue/VLV-102)                                                       |
| `messages`, `message_reports`           | [VLV-108](https://linear.app/vlvu2027/issue/VLV-108), [VLV-112](https://linear.app/vlvu2027/issue/VLV-112) |
| `report_views`                          | [VLV-128](https://linear.app/vlvu2027/issue/VLV-128)                                                       |
| `letters`                               | [VLV-121](https://linear.app/vlvu2027/issue/VLV-121)                                                       |
| `missions`                              | [VLV-114](https://linear.app/vlvu2027/issue/VLV-114)                                                       |
| `mission_confirmations`                 | [VLV-116](https://linear.app/vlvu2027/issue/VLV-116)                                                       |
| `leaderboard_snapshots`                 | [VLV-126](https://linear.app/vlvu2027/issue/VLV-126)                                                       |
| `announcements`                         | [VLV-138](https://linear.app/vlvu2027/issue/VLV-138)                                                       |
| `opened_events`                         | The new Overview                                                                                           |
| `notification_reads`                    | [VLV-38](https://linear.app/vlvu2027/issue/VLV-38)                                                         |
| `clips`, `clip_id` in `messages`        | [VLV-143](https://linear.app/vlvu2027/issue/VLV-143), [VLV-145](https://linear.app/vlvu2027/issue/VLV-145) |
| `exports`                               | [VLV-131](https://linear.app/vlvu2027/issue/VLV-131)                                                       |
| `reveal_at`, added to `private.project` | [VLV-105](https://linear.app/vlvu2027/issue/VLV-105)                                                       |
| `hints`, `opened_hints`                 | The hints of every week                                                                                    |
| `partner_fields`                        | [VLV-105](https://linear.app/vlvu2027/issue/VLV-105)                                                       |

### Rules the Tables Enforce

- `messages`, `letters` and `mission_confirmations` refer to `pair_members` by pair **and** person, so nobody can write in a pair they are not in.
- A pair has at most one buddy and one budder: `pair_members` is unique on `(pair_id, role)`.
- A mission is a draft, not open yet, open or closed. `private.mission_status()` works that out from its dates, and pages for Staff must only show the last two. Closing one early makes yesterday its last day.
- Once someone has confirmed a mission, its kind and week are locked and it cannot be hidden. [VLV-116](https://linear.app/vlvu2027/issue/VLV-116) has to replace `private.mission_is_confirmed()`, which says no until then.
- Scores are not stored. `private.pair_score()` counts them from `mission_confirmations`, and only the published ranking is kept.
- A message or a letter is hidden when its report says so. The row itself does not change.
- A clip that was sent in a chat stays in its row when it is hidden, but `list_messages` leaves out its caption, and nobody can send it again. The video of a clip never changes, so a chat cannot turn into another clip later.
- Admins reach reported messages and letters only through `private.reports_for_me()`, so the list, the count and the decisions cover both. For a letter, `open_report_sender()` adds the name it was signed with when that is not the alias.
- `messages` needs no read policy. A new message sends an empty signal, and the page then calls `list_messages` ([VLV-110](https://linear.app/vlvu2027/issue/VLV-110)). Only `realtime.messages` gets a policy. A report sends no signal, because the partner would get it too.

### A Buddy and a Budder

HR decided that everyone has both, so everyone is in two pairs: the buddy in one, the budder in the other. The unique index on active rows is therefore on `(staff_id, role)`, and `private.my_pair_id(role)` and `private.my_partner(role)` take the role that the signed-in person has in the pair. Pages for Staff need a way to switch between the two.

`my_partner()` returns a Staff ID. Never send it to the browser before the reveal.

### Aliases

An alias stands in for the real name until the reveal. `private.alias_of(staff_id)` returns it, or null for someone who has not chosen one. Ask every time instead of keeping a copy, because an alias can change.

Two aliases are the same when `private.alias_key()` returns the same for both, so "Mango", "mango" and "man go" cannot all be taken. Rude words are in `private.blocked_words`; add a row there to refuse another one. The favorite foods stay in `private.staff`, because HR can fill those in too.

A name for one letter follows the same rules, in `private.checked_name()`, and cannot be the alias of someone else.

### Letters

`my_letters()` lists the envelopes and never what is inside. `read_letter()` returns the text only once the letter is open, and never opens one itself, because Next.js may load a page before anyone looks at it. `open_letter()` does that, for the one who got it, and keeps the first time.

The page makes up the ID of a letter, like that of a message, so sending the same one again saves it once. The limit of 5 a day counts for each pair and starts again at midnight in Thailand.

`letters.show_real_name` is only a wish. `private.letters_for_me()` returns the real name when that is set and `private.revealed()` is true. `reveal_date()` tells the page which day to mention.

### Hints

`partner_hints()` returns the four hints of one partner with a state: `locked`, `empty`, `new` or `read`. The text comes only with `read`, and `open_hint()` is what makes a hint that. The day of each is not stored: `private.hint_opens_on()` counts it from the start of the pair, or from `private.project.hints_from` when that is later. `private.hint_is_out()` is also true for all of them after the reveal.

Someone with two partners writes one set for both. `save_hints()` refuses to change a hint once it is out for either of them.

### The Reveal

`public.my_partner_profiles()` returns up to two partners, one for each role, and never an ID of theirs. `private.revealed()` compares `private.project.reveal_at` with the time, and without a date it is false. `private.partner_fields` says when a partner sees the rest: `always`, `after_reveal` or `never`. The names are not in that table, so no setting can open them early.

What is still secret comes back as null, with its name in `locked`. That is how the page tells it apart from what was never filled in. A pair that ended and a partner who was turned off both come back as `left`, so nobody can tell why.

### Changing a Pair

Messages, letters and confirmations belong to the pair, not to the person. `change_pair()` ends the old pair and starts a new one, both or neither, and never edits the members. The new pair starts empty and cannot read what the old one wrote. The old members can still read it, but not add to it: writing needs `my_pair_id()`, and reading a row in `pair_members`.

### Missions

Each pair does the missions for itself, so someone with two pairs confirms twice. `mission_confirmations` holds one row for each person who confirmed, and a mission is done when a pair has two. Nothing stores "done". `private.pair_missions(pair_id)` counts it, together with the points: 10 for a week, 5 more when the pair also did the week before, 20 for a special mission. `private.pair_score(pair_id)` adds those up.

`confirm_mission()` takes the pair from the page and checks it, like `send_message()`, so a page that was open while an admin changed the pair does not confirm for the new one. The last day ends at midnight in Thailand. Until a mission opens, Staff only see its week and its first day.

When someone is turned off, `my_pair_id()` is empty for both until they are turned on again or an admin changes the pair at `/buddy/admin/pairs`.

Before a change, admins see what `pair_impact()` counts. It counts the messages, the letters, the missions and the points.

### The Ranking

`publish_leaderboard()` copies the scores of that moment into `leaderboard_snapshots`, and `leaderboard()` only reads the latest copy, so the ranking stands still between two meetings. Aliases are not copied. Pairs without points and pairs that have ended are left out; one that ends later disappears at once, and the others keep their rank.

`leaderboard()` never returns a pair ID, a Staff ID or a department. `my_role` marks the visitor's own pairs. Both aliases of a pair are in one row, so everyone can see which aliases belong together.

### Progress

`my_progress(pair_id)` lists what a pair got for each mission that has begun, with a running total. It takes the points from `private.pair_missions()` too, so its last total is always `private.pair_score()`. That can be more than the published ranking says, because it does not wait for the meeting.

### Participation

`pair_participation()` and `week_participation()` count what is already there, so nothing new is stored about a pair. The missions of a pair are those that `my_missions()` shows it. The last visit comes from `auth.users` and `auth.sessions`, and is only a day, for the pair and not for one of the two.

`export_participation()` returns what goes into the file and writes a row in `private.exports` in the same transaction, so there is no file without a record. None of the three reads a Mental Health table.

### Notifications

`my_notifications()` works the list out from the chats, missions and letters that are there, so nothing is stored about a notification itself. `notification_reads` only keeps when someone last looked at one. It never returns a real name, a Staff ID or a word of a message or a letter, only the alias of the partner.

A new message or letter sends an empty signal to `person:<user id>`, which only that person may listen to. The browser then calls `my_notifications()`. A mission begins on a date, so it sends no signal.

### When Data Is Deleted

This is a proposal, for HR to confirm in [VLV-39](https://linear.app/vlvu2027/issue/VLV-39).

| Data                              | Deleted                                       |
| --------------------------------- | --------------------------------------------- |
| Messages, letters and reports     | Within 30 days after the project              |
| Which notifications were read     | Within 30 days after the project              |
| Profiles                          | Within 30 days after the project              |
| Pairs, confirmations and rankings | Within 30 days after the project              |
| Staff list and roles              | Last, because everything above refers to them |

## Mental Health

Who may do what comes from the Staff list. Nothing reads `app_metadata`.

| Function                   | Reads                 |
| -------------------------- | --------------------- |
| `private.has_role(wanted)` | `private.staff_roles` |
| `private.is_admin()`       | `private.staff_roles` |
| `private.my_department()`  | `private.staff`       |
| `private.staff_people()`   | `private.staff`       |

`private.support_handlers` and `private.data_keepers` still name two people each, who also have to be on the Staff list and not turned off.

Who answered and what they answered are kept apart:

| Data                    | Table                        | Person                  | Time         |
| ----------------------- | ---------------------------- | ----------------------- | ------------ |
| Mood Check answers      | `public.survey_responses`    | No                      | No           |
| What people typed in it | `private.survey_texts`       | No                      | No           |
| Who has answered        | `public.survey_participants` | Yes                     | No           |
| Anonymous messages      | `public.feedback`            | No                      | No           |
| Requests to talk to HR  | `public.support_requests`    | Yes                     | Yes          |
| Questions about data    | `public.data_questions`      | Yes, hidden from admins | Only the day |
