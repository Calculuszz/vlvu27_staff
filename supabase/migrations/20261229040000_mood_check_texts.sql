-- C2, C8, D2: what people type in a Mood Check is kept apart from their other
-- answers and their department. Until now it sat in the same row, so someone who
-- can open the database could see which department a text came from.

-- The Supabase CLI runs each statement on its own. In one transaction, the answers
-- are either all moved or not touched, and nobody can answer halfway through.
begin;

-- One row for each text. Nothing here says which answer or department it belongs
-- to, or which texts one person typed.
create table private.survey_texts (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id),
  question_id text not null,
  body text not null
);
create index on private.survey_texts (survey_id);
alter table private.survey_texts enable row level security;

-- Where the answers someone sends hold the text for a question: under its ID for
-- a short text, and next to it for "อื่น ๆ" in a choice.
create function private.text_key(question jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select question ->> 'id' || case question ->> 'type' when 'text' then '' else ':other' end;
$$;
revoke execute on function private.text_key(jsonb) from public;

-- Moves the texts sent so far. The answers are written again in a random order,
-- and truncate leaves no old copy with the text behind in the files of the table.
lock table public.survey_responses in access exclusive mode;
insert into private.survey_texts (survey_id, question_id, body)
select r.survey_id, question ->> 'id', btrim(r.answers ->> private.text_key(question))
from public.survey_responses r
join public.surveys s on s.id = r.survey_id
cross join lateral jsonb_array_elements(s.questions) as list (question)
where r.answers ? private.text_key(question)
order by random();

create temporary table moved_responses on commit drop as
select r.id, r.survey_id, r.department,
  r.answers - array(
    select private.text_key(question) from jsonb_array_elements(s.questions) as list (question)
  ) as answers
from public.survey_responses r
join public.surveys s on s.id = r.survey_id;
truncate public.survey_responses;
insert into public.survey_responses (id, survey_id, answers, department)
select m.id, m.survey_id, m.answers, m.department from moved_responses m order by random();
drop table moved_responses;

-- Deleting every answer at the end of the project (D6) empties
-- public.survey_responses, and the texts have to go with it.
create function private.clear_survey_texts()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  truncate private.survey_texts;
  return null;
end;
$$;
revoke execute on function private.clear_survey_texts() from public;

create trigger clear_survey_texts
after truncate on public.survey_responses
for each statement execute function private.clear_survey_texts();

-- Unchanged from 20261228190000_mood_check_departments.sql, except that the texts
-- go to their own table.
create or replace function public.submit_survey(survey_id uuid, answers jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  survey public.surveys;
  people uuid[];
  text_keys text[];
  texts jsonb;
begin
  if auth.uid() is null then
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

  -- Written again in a random order every time, even when nothing was typed,
  -- for the same reason as the list of people below.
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

-- Unchanged from 20261228240000_mood_check_other.sql, except that the texts come
-- from their own table.
create or replace function private.question_tally(survey_id uuid, question jsonb, department text default null)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with given as (
    select r.answers -> (question ->> 'id') as answer
    from public.survey_responses r
    where r.survey_id = question_tally.survey_id
      and r.answers ? (question ->> 'id')
      and (question_tally.department is null or r.department = question_tally.department)
  ),
  typed as (
    select count(*) as total, coalesce(jsonb_agg(t.body order by t.body), '[]') as texts
    from private.survey_texts t
    where t.survey_id = question_tally.survey_id
      and t.question_id = question ->> 'id'
      and question_tally.department is null
  )
  select case
    when question ->> 'type' = 'text' then
      jsonb_build_object('answered', typed.total, 'texts', typed.texts)
    else jsonb_build_object(
      'answered', (select count(*) from given),
      'counts', (
        select coalesce(jsonb_object_agg(picked.key, picked.total), '{}')
        from (
          select choice #>> '{}' as key, count(*) as total
          from given
          cross join lateral jsonb_array_elements(
            case jsonb_typeof(answer) when 'array' then answer else jsonb_build_array(answer) end
          ) as choices (choice)
          group by 1
        ) picked
      )
    ) || case when typed.total > 0 then jsonb_build_object('texts', typed.texts) else '{}' end
  end
  from typed;
$$;

-- Unchanged from 20261229030000_changes.sql, except where the Mood Check texts
-- come from.
create or replace function private.copies_staff_text(summary text)
returns boolean
language sql
stable
set search_path = ''
as $$
  with typed (body) as (
    select f.message from public.feedback f
    union all
    select f.topic from public.feedback f
    union all
    select t.body from private.survey_texts t
    union all
    select r.details from public.support_requests r
    union all
    select t.message from public.thanks t
  ),
  message as materialized (
    select regexp_replace(lower(t.body), '\s+', '', 'g') as body
    from typed t
    where t.body is not null
  )
  select exists (
    select
    from message m
    cross join lateral generate_series(1, greatest(char_length(m.body) - 29, 1)) as start (at)
    where char_length(m.body) >= 20
      and strpos(regexp_replace(lower(summary), '\s+', '', 'g'), substr(m.body, start.at, 30)) > 0
  );
$$;

commit;
