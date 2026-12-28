-- C8: splits the results by department as well, without pointing to anyone.

-- The departments in the VLVU27 organisation chart, in its order. Those too
-- small to ever reach 5 answers are counted together, as part of one group.
create table private.departments (
  name text primary key,
  position integer not null unique,
  part_of text references private.departments (name) on update cascade
);
insert into private.departments (position, name) values
  (0, 'ทีมบริหาร'),
  (1, 'ประธานโครงการ'),
  (2, 'รองประธานโครงการ'),
  (3, 'ที่ปรึกษาโครงการ'),
  (4, 'HR'),
  (5, 'เลขานุการ'),
  (6, 'VR'),
  (7, 'เหรัญญิก'),
  (8, 'Sponsor'),
  (9, 'อำนวยการ 1'),
  (10, 'ทะเบียนบัตร และ Lost & Found'),
  (11, 'สวัสดิการ'),
  (12, 'พยาบาล'),
  (13, 'พัสดุ'),
  (14, 'Merch'),
  (15, 'อำนวยการ 2'),
  (16, 'ประสานร้านค้า'),
  (17, 'สถานที่ และกายภาพ'),
  (18, 'Green Guide'),
  (19, 'Event'),
  (20, 'Workshop'),
  (21, 'Blind Date'),
  (22, 'Wellness & Exhibition'),
  (23, 'Fortune Booth'),
  (24, 'Prop & Decoration'),
  (25, 'Public Relation'),
  (26, 'Graphic Design'),
  (27, 'Production'),
  (28, 'Content Creator & Admin'),
  (29, 'Web Development'),
  (30, 'Photography'),
  (31, 'Stage'),
  (32, 'Show Director'),
  (33, 'MC Manager'),
  (34, 'แสงเสียง');
update private.departments
set part_of = 'ทีมบริหาร'
where name in (
  'ประธานโครงการ',
  'รองประธานโครงการ',
  'ที่ปรึกษาโครงการ',
  'HR',
  'เลขานุการ',
  'เหรัญญิก',
  'อำนวยการ 1',
  'อำนวยการ 2',
  'Event',
  'Public Relation',
  'Stage'
);

-- Which department, or group of small ones, an answer came from, when known. In a small department this
-- could point to one person, so it is only shown through shown_departments and
-- clear_small_departments deletes the rest.
alter table public.survey_responses
  add column department text references private.departments (name) on update cascade;

-- Reads the department from app_metadata, which users cannot change themselves,
-- and ignores names that are not in the list. Returns the group for a small
-- department, so the answer never stores which one it was. When the shared Staff list (B10)
-- lands, only this function has to change.
create function private.my_department()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(d.part_of, d.name)
  from private.departments d
  where d.name = btrim(auth.jwt() -> 'app_metadata' ->> 'department');
$$;
revoke execute on function private.my_department() from public;

-- Unchanged from 20261228160000_mood_check.sql, except that it adds the department.
create or replace function public.submit_survey(survey_id uuid, answers jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  survey public.surveys;
  people uuid[];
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

  -- The first round is never split by department, so it does not store one.
  insert into public.survey_responses (survey_id, answers, department)
  values (
    survey.id,
    submit_survey.answers,
    case when survey.round > 1 then private.my_department() end
  );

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

-- The departments whose results can be shown: at least 5 answers each. If the
-- answers left over are fewer than 5, subtracting would reveal them, so the
-- smallest department that qualifies is hidden along with them.
create function private.shown_departments(survey public.surveys)
returns table (name text, response_count integer)
language sql
stable
set search_path = ''
as $$
  with large as (
    select
      r.department,
      count(*)::integer as size,
      row_number() over (order by count(*), r.department) as size_rank
    from public.survey_responses r
    where r.survey_id = survey.id and r.department is not null
    group by r.department
    having count(*) >= 5
  ),
  rest as (
    select
      (select count(*) from public.survey_responses r where r.survey_id = survey.id)
        - (select coalesce(sum(size), 0) from large) as size
  )
  select large.department, large.size
  from large, rest
  where private.results_ready(survey)
    and not (rest.size between 1 and 4 and large.size_rank = 1);
$$;
revoke execute on function private.shown_departments(public.surveys) from public;

-- Forgets the department of every answer in a closed round that cannot be shown.
create function private.clear_small_departments()
returns void
language sql
set search_path = ''
as $$
  update public.survey_responses r
  set department = null
  from public.surveys s
  where s.id = r.survey_id
    and r.department is not null
    and private.survey_status(s) = 'closed'
    and r.department not in (select shown.name from private.shown_departments(s) shown);
$$;
revoke execute on function private.clear_small_departments() from public;

-- 17:10 UTC is 00:10 in Thailand.
select cron.schedule('clear-small-departments', '10 17 * * *', 'select private.clear_small_departments()');

-- Both are replaced below to add the departments.
drop function public.survey_results();
drop function private.question_tally(uuid, jsonb);

-- {"answered": 9, "counts": {"<option ID or score>": 4}}, or "texts" in place
-- of "counts" for a short text. Each question is counted on its own and texts
-- are sorted, so nothing shows which answers one person gave together. Counts
-- everyone when department is null.
create function private.question_tally(survey_id uuid, question jsonb, department text default null)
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
  )
  select case
    when question ->> 'type' = 'text' then (
      select jsonb_build_object(
        'answered', count(*),
        'texts', coalesce(jsonb_agg(btrim(answer #>> '{}') order by btrim(answer #>> '{}')), '[]')
      )
      from given
    )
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
    )
  end;
$$;
revoke execute on function private.question_tally(uuid, jsonb, text) from public;

-- Every closed round, newest first. results is null, and the number of answers
-- is left out, when fewer than 5 people answered. departments looks like
-- [{"name": "...", "responses": 7, "results": {...}}] without short texts, which
-- could give away who wrote them.
create function public.survey_results()
returns table (
  round integer,
  response_count integer,
  questions jsonb,
  results jsonb,
  departments jsonb
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  return query
    select
      s.round,
      case when ready.yes then
        (select count(*)::integer from public.survey_responses r where r.survey_id = s.id)
      end,
      s.questions,
      case when ready.yes then
        (
          select jsonb_object_agg(question ->> 'id', private.question_tally(s.id, question))
          from jsonb_array_elements(s.questions) as list (question)
        )
      end,
      (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'name', shown.name,
              'responses', shown.response_count,
              'results', (
                select coalesce(
                  jsonb_object_agg(question ->> 'id', private.question_tally(s.id, question, shown.name)),
                  '{}'
                )
                from jsonb_array_elements(s.questions) as list (question)
                where question ->> 'type' <> 'text'
              )
            )
            order by department.position
          ),
          '[]'
        )
        from private.shown_departments(s) shown
        join private.departments department on department.name = shown.name
      )
    from public.surveys s
    cross join lateral (select private.results_ready(s) as yes) ready
    where private.survey_status(s) = 'closed'
    order by s.round desc;
end;
$$;
revoke execute on function public.survey_results() from public, anon;
grant execute on function public.survey_results() to authenticated;
