-- VLV-135: nothing in the tables may show the order in which anonymous messages
-- came in. Someone who can open the database could lay that order next to
-- auth.sessions, which knows who signed in and when.
--
-- The answers of the Mood Check were never mixed. The anonymous messages and the
-- thank-you messages were, by updating each row in turn, but Postgres writes the
-- new version of a row to the same page when it fits, so older ones stayed in
-- front. Now the rows are deleted and written again by one statement.

begin;

-- Unchanged from 20261229040000_mood_check_texts.sql and
-- 20261229210000_staff_access.sql, except that the answers are mixed too.
create or replace function public.submit_survey(survey_id uuid, answers jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  survey public.surveys;
  people uuid[];
  given public.survey_responses[];
  text_keys text[];
  texts jsonb;
begin
  if private.my_staff_id() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  -- One at a time per round, and never while an admin changes the questions.
  select * into survey
  from public.surveys s
  where s.id = submit_survey.survey_id
  for update;

  if not found or private.survey_status(survey) <> 'open' then
    raise exception 'This round is not open' using errcode = '55000';
  end if;
  if not private.valid_survey_answers(survey.questions, submit_survey.answers) then
    raise exception 'Invalid answers' using errcode = '22023';
  end if;
  if exists (
    select from public.survey_participants p
    where p.survey_id = survey.id and p.user_id = auth.uid()
  ) then
    raise exception 'Already answered' using errcode = '23505';
  end if;

  -- What someone typed goes to its own table, without the department.
  select coalesce(array_agg(key.name), '{}') into text_keys
  from jsonb_array_elements(survey.questions) as list (question)
  cross join lateral private.text_key(question) as key (name)
  where submit_survey.answers ? key.name;

  -- The first round is never split by department, so it does not store one.
  insert into public.survey_responses (survey_id, answers, department)
  values (
    survey.id,
    submit_survey.answers - text_keys,
    case when survey.round > 1 then private.my_department() end
  );

  -- In the order they arrived, the answers could be laid next to the times
  -- people signed in, which auth.sessions keeps.
  select array_agg(r) into given
  from public.survey_responses r
  where r.survey_id = survey.id;

  delete from public.survey_responses r where r.survey_id = survey.id;
  insert into public.survey_responses
  select answer.* from unnest(given) answer order by random();

  -- Written again in a random order every time, even when nothing was typed,
  -- for the same reason as the answers above.
  with gone as (
    delete from private.survey_texts t where t.survey_id = survey.id
    returning t.question_id, t.body
  )
  select coalesce(jsonb_agg(to_jsonb(gone)), '[]') into texts from gone;

  insert into private.survey_texts (survey_id, question_id, body)
  select survey.id, typed.question_id, typed.body
  from (
    select kept.question_id, kept.body
    from jsonb_to_recordset(texts) as kept (question_id text, body text)
    union all
    select question ->> 'id', btrim(submit_survey.answers ->> private.text_key(question))
    from jsonb_array_elements(survey.questions) as list (question)
    where submit_survey.answers ? private.text_key(question)
  ) typed
  order by random();

  -- Postgres keeps rows in the order they arrive and marks each with its
  -- transaction, which would pair people with answers. Writing the whole list
  -- again in a random order leaves neither to compare.
  select array_agg(p.user_id) || auth.uid() into people
  from public.survey_participants p
  where p.survey_id = survey.id;

  delete from public.survey_participants p where p.survey_id = survey.id;
  insert into public.survey_participants (survey_id, user_id)
  select survey.id, person from unnest(people) person order by random();

  delete from public.survey_reminders r
  where r.survey_id = survey.id and r.user_id = auth.uid();
end;
$$;

-- Unchanged from 20261228210000_feedback_review.sql, except for how it mixes.
create or replace function public.submit_feedback(
  pass uuid,
  feedback_id uuid,
  message text,
  category text default null,
  topic text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  kept public.feedback[];
begin
  -- Yesterday's pass still works, for a page that was open past midnight.
  if not exists (
    select from private.feedback_passes p
    where p.pass = submit_feedback.pass
      and p.day >= (now() at time zone 'Asia/Bangkok')::date - 1
  ) then
    raise exception 'Open the page again' using errcode = '42501';
  end if;

  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if feedback_id is null
    or coalesce(char_length(btrim(submit_feedback.message, E' \t\r\n')), 0) not between 1 and 1000
    or submit_feedback.category not in ('work', 'people', 'place', 'other')
    or not private.valid_feedback_topic(submit_feedback.category, submit_feedback.topic) then
    raise exception 'Invalid feedback' using errcode = '22023';
  end if;

  -- One at a time, so that two messages cannot block each other below.
  lock table public.feedback in share row exclusive mode;

  insert into public.feedback (id, message, category, topic)
  values (
    feedback_id,
    btrim(submit_feedback.message, E' \t\r\n'),
    submit_feedback.category,
    nullif(btrim(submit_feedback.topic, E' \t\r\n'), '')
  )
  on conflict do nothing;

  -- Postgres keeps rows in the order they arrive and marks each with its
  -- transaction, which could be compared with the times in a log. Writing every
  -- row again in a random order leaves neither to compare.
  select array_agg(f) into kept from public.feedback f;
  -- The API refuses a delete without a condition.
  delete from public.feedback where true;
  insert into public.feedback
  select message.* from unnest(kept) message order by random();
end;
$$;

-- Unchanged from 20261229020000_thanks.sql, except for how it mixes.
create or replace function private.add_thanks(
  thanks_id uuid,
  recipient_id uuid,
  message text,
  song text,
  picture text,
  sender_id uuid,
  sender_name text,
  takeback_key uuid
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  given_message text := coalesce(btrim(add_thanks.message, E' \t\r\n'), '');
  given_picture bytea := decode(add_thanks.picture, 'base64');
  today date := private.bangkok_day(now());
  kept public.thanks[];
begin
  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if add_thanks.thanks_id is null
    or char_length(given_message) > 500
    or (given_message = '' and add_thanks.song is null and given_picture is null) then
    raise exception 'Invalid message' using errcode = '22023';
  end if;
  -- The forms that songLink in src/lib/thanks/song.ts makes. Anything more in a
  -- link could tell who shared it.
  if add_thanks.song !~ ('^https://(www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}'
    || '|open\.spotify\.com/track/[A-Za-z0-9]{22}'
    || '|music\.apple\.com/[a-z]{2}/(album/[0-9]{1,20}\?i=[0-9]{1,20}|song/[0-9]{1,20}))$') then
    raise exception 'Invalid song' using errcode = '22023';
  end if;
  if octet_length(given_picture) > 400000
    or substring(given_picture from 1 for 3) <> '\xffd8ff'::bytea then
    raise exception 'Invalid picture' using errcode = '22023';
  end if;
  if not exists (select from private.staff_people() p where p.id = add_thanks.recipient_id) then
    raise exception 'Receiver not found' using errcode = 'P0002';
  end if;

  -- One at a time, so that two messages cannot block each other below.
  lock table public.thanks in share row exclusive mode;

  insert into public.thanks (id, recipient_id, message, song, picture, sender_id, sender_name, takeback_key)
  values (add_thanks.thanks_id, add_thanks.recipient_id, given_message, add_thanks.song, given_picture,
    add_thanks.sender_id, add_thanks.sender_name, add_thanks.takeback_key)
  on conflict do nothing;

  -- As for the anonymous messages, with the pictures, which Postgres stores apart.
  select array_agg(t) into kept from public.thanks t where t.sent_on = today;
  delete from public.thanks t where t.sent_on = today;
  insert into public.thanks
  select thank.* from unnest(kept) thank order by random();

  -- Older ones were mixed on their own day, and sent_on tells that day anyway.
  -- This only renews the mark of the transaction, which would tell when the last
  -- one of a day came in. It leaves the pictures, which are large, where they are.
  update public.thanks t set message = t.message where t.sent_on <> today;
end;
$$;

-- Mixes what has been sent so far.
lock table public.survey_responses, public.feedback, public.thanks in access exclusive mode;

create temporary table mixed_responses on commit drop as select * from public.survey_responses;
delete from public.survey_responses;
insert into public.survey_responses select * from mixed_responses order by random();

create temporary table mixed_feedback on commit drop as select * from public.feedback;
delete from public.feedback;
insert into public.feedback select * from mixed_feedback order by random();

create temporary table mixed_thanks on commit drop as select * from public.thanks;
delete from public.thanks;
insert into public.thanks select * from mixed_thanks order by random();

commit;
