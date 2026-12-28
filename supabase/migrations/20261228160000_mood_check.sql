-- C2: Staff answer the open survey once per round. Who has answered and what
-- was answered are kept in separate tables with nothing that links them (D2).

-- Who has answered. No time and no ID that also appears on an answer.
create table public.survey_participants (
  survey_id uuid not null references public.surveys (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (survey_id, user_id)
);

-- When the pop-up was last shown to someone who has not answered yet. The row
-- is deleted when they answer, so its date never hints at when that was.
create table public.survey_reminders (
  survey_id uuid not null references public.surveys (id),
  user_id uuid not null references auth.users (id) on delete cascade,
  shown_on date not null,
  shown_again boolean not null default false,
  primary key (survey_id, user_id)
);

-- No policies on purpose: both tables are reachable only through the functions below.
alter table public.survey_participants enable row level security;
alter table public.survey_reminders enable row level security;

-- answers looks like {"<question id>": answer}. A score is a number, a picture
-- or single choice is an option ID, a multiple choice is a list of option IDs,
-- and a short text is a string. Skipped questions are left out.
create function private.valid_survey_answers(questions jsonb, answers jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  question jsonb;
  answer jsonb;
  option_ids jsonb;
  answered integer := 0;
begin
  if jsonb_typeof(answers) is distinct from 'object' then
    return false;
  end if;

  for question in select value from jsonb_array_elements(questions) loop
    answer := answers -> (question ->> 'id');
    if answer is null then
      if (question -> 'required')::boolean then
        return false;
      end if;
      continue;
    end if;
    answered := answered + 1;

    if question ->> 'type' = 'score' then
      if jsonb_typeof(answer) <> 'number'
        or answer::text !~ '^([1-9]|10)$'
        or answer::text::integer > (question ->> 'max')::integer then
        return false;
      end if;
    elsif question ->> 'type' = 'text' then
      if jsonb_typeof(answer) <> 'string'
        or char_length(btrim(answer #>> '{}')) not between 1 and 500 then
        return false;
      end if;
    else
      select jsonb_agg(value -> 'id') into option_ids
      from jsonb_array_elements(question -> 'options');

      if coalesce((question -> 'multiple')::boolean, false) then
        if jsonb_typeof(answer) <> 'array' then
          return false;
        end if;
        if jsonb_array_length(answer) = 0
          or not option_ids @> answer
          or (select count(distinct value) from jsonb_array_elements(answer))
            <> jsonb_array_length(answer) then
          return false;
        end if;
      elsif jsonb_typeof(answer) <> 'string' or not option_ids @> answer then
        return false;
      end if;
    end if;
  end loop;

  -- Anything left over does not belong to a question.
  return answered = (select count(*) from jsonb_object_keys(answers));
end;
$$;
revoke execute on function private.valid_survey_answers(jsonb, jsonb) from public;

-- The open round, or the last one that closed. Empty before the first round.
create function public.current_survey()
returns table (
  id uuid,
  round integer,
  closes_on date,
  closes_at time,
  status text,
  questions jsonb,
  answered boolean,
  remind boolean,
  next_opens_on date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  return query
    select
      s.id,
      s.round,
      s.closes_on,
      s.closes_at,
      state.status,
      s.questions,
      state.answered,
      state.status = 'open' and not state.answered and not exists (
        select from public.survey_reminders r
        where r.survey_id = s.id
          and r.user_id = auth.uid()
          and (r.shown_again or r.shown_on >= (now() at time zone 'Asia/Bangkok')::date)
      ),
      (
        select min(next.opens_on) from public.surveys next
        where private.survey_status(next) = 'scheduled'
      )
    from public.surveys s
    cross join lateral (
      select
        private.survey_status(s) as status,
        exists (
          select from public.survey_participants p
          where p.survey_id = s.id and p.user_id = auth.uid()
        ) as answered
    ) state
    where state.status <> 'scheduled'
    order by state.status = 'open' desc, s.closes_on + s.closes_at desc, s.round desc
    limit 1;
end;
$$;

-- Records that the pop-up was shown: once, then once more on a later day.
create function public.survey_reminder_shown(survey_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  insert into public.survey_reminders as r (survey_id, user_id, shown_on)
  select s.id, auth.uid(), today
  from public.surveys s
  where s.id = survey_reminder_shown.survey_id
    and private.survey_status(s) = 'open'
    and not exists (
      select from public.survey_participants p
      where p.survey_id = s.id and p.user_id = auth.uid()
    )
  on conflict on constraint survey_reminders_pkey do update
  set shown_on = excluded.shown_on, shown_again = true
  where r.shown_on < excluded.shown_on and not r.shown_again;
end;
$$;

create function public.submit_survey(survey_id uuid, answers jsonb)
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

  insert into public.survey_responses (survey_id, answers)
  values (survey.id, submit_survey.answers);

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

revoke execute on function public.current_survey() from public, anon;
revoke execute on function public.survey_reminder_shown(uuid) from public, anon;
revoke execute on function public.submit_survey(uuid, jsonb) from public, anon;
grant execute on function public.current_survey() to authenticated;
grant execute on function public.survey_reminder_shown(uuid) to authenticated;
grant execute on function public.submit_survey(uuid, jsonb) to authenticated;
