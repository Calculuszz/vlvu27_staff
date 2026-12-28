-- C7: Mental Health admins create surveys, set their dates and see how many
-- people answered, never who.

create schema if not exists private;
grant usage on schema private to authenticated;

-- Reads the role from app_metadata, which users cannot change themselves.
-- When the shared roles (A3) land, only this function has to change.
create function private.is_care_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' -> 'roles' ? 'care_admin', false);
$$;
revoke execute on function private.is_care_admin() from public;
grant execute on function private.is_care_admin() to authenticated;

-- Mirrors the rules in src/lib/surveys/schema.ts.
create function private.valid_survey_questions(questions jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  question jsonb;
  choice jsonb;
begin
  if jsonb_typeof(questions) is distinct from 'array'
    or jsonb_array_length(questions) not between 1 and 3 then
    return false;
  end if;

  for question in select value from jsonb_array_elements(questions) loop
    if coalesce(question ->> 'id', '') = ''
      or coalesce(char_length(btrim(question ->> 'prompt')), 0) not between 1 and 200
      or jsonb_typeof(question -> 'required') is distinct from 'boolean' then
      return false;
    end if;

    case question ->> 'type'
      when 'text' then
        null;
      when 'score' then
        if coalesce(question ->> 'max', '') not in ('5', '10') then
          return false;
        end if;
      when 'choice', 'image' then
        if question ->> 'type' = 'choice'
          and jsonb_typeof(question -> 'multiple') is distinct from 'boolean' then
          return false;
        end if;
        if jsonb_typeof(question -> 'options') is distinct from 'array'
          or jsonb_array_length(question -> 'options') not between 2 and 6 then
          return false;
        end if;
        for choice in select value from jsonb_array_elements(question -> 'options') loop
          if coalesce(choice ->> 'id', '') = ''
            or coalesce(char_length(btrim(choice ->> 'label')), 0) not between 1 and 80
            or (question ->> 'type' = 'image' and coalesce(choice ->> 'image', '') = '') then
            return false;
          end if;
        end loop;
      else
        return false;
    end case;
  end loop;

  return true;
end;
$$;

create table public.surveys (
  id uuid primary key default gen_random_uuid(),
  round integer not null unique,
  -- Thai time: open from the start of opens_on until closes_at on closes_on.
  opens_on date not null,
  closes_on date not null,
  closes_at time not null,
  questions jsonb not null check (private.valid_survey_questions(questions)),
  check (closes_on + closes_at > opens_on)
);

create function private.survey_status(survey public.surveys)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when now() at time zone 'Asia/Bangkok' < survey.opens_on then 'scheduled'
    when now() at time zone 'Asia/Bangkok' >= survey.closes_on + survey.closes_at then 'closed'
    else 'open'
  end;
$$;
revoke execute on function private.survey_status(public.surveys) from public;

-- One row per answered survey. It must never hold a user ID or a time (D1, D2).
create table public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  survey_id uuid not null references public.surveys (id),
  answers jsonb not null
);
create index on public.survey_responses (survey_id);

-- No policies on purpose: both tables are reachable only through the functions below.
alter table public.surveys enable row level security;
alter table public.survey_responses enable row level security;

create function public.list_surveys()
returns table (
  id uuid,
  round integer,
  opens_on date,
  closes_on date,
  closes_at time,
  status text,
  question_count integer,
  response_count integer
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
      s.id,
      s.round,
      s.opens_on,
      s.closes_on,
      s.closes_at,
      private.survey_status(s),
      jsonb_array_length(s.questions),
      (select count(*)::integer from public.survey_responses r where r.survey_id = s.id)
    from public.surveys s
    order by s.round desc;
end;
$$;

create function public.get_survey(survey_id uuid)
returns table (
  id uuid,
  round integer,
  opens_on date,
  closes_on date,
  closes_at time,
  status text,
  questions jsonb,
  response_count integer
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
      s.id,
      s.round,
      s.opens_on,
      s.closes_on,
      s.closes_at,
      private.survey_status(s),
      s.questions,
      (select count(*)::integer from public.survey_responses r where r.survey_id = s.id)
    from public.surveys s
    where s.id = get_survey.survey_id;
end;
$$;

-- Creates the next round when survey_id is null, otherwise updates that survey.
create function public.save_survey(
  survey_id uuid,
  opens_on date,
  closes_on date,
  closes_at time,
  questions jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  saved_id uuid;
  current_questions jsonb;
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  if save_survey.survey_id is null then
    insert into public.surveys (round, opens_on, closes_on, closes_at, questions)
    select
      coalesce(max(s.round), 0) + 1,
      save_survey.opens_on,
      save_survey.closes_on,
      save_survey.closes_at,
      save_survey.questions
    from public.surveys s
    returning surveys.id into saved_id;
    return saved_id;
  end if;

  -- The lock also holds back new answers until this change is saved.
  select s.questions into current_questions
  from public.surveys s
  where s.id = save_survey.survey_id
  for update;

  if not found then
    raise exception 'Survey not found' using errcode = 'P0002';
  end if;

  -- Changing a question would change the meaning of the answers already given.
  if current_questions is distinct from save_survey.questions
    and exists (select from public.survey_responses r where r.survey_id = save_survey.survey_id) then
    raise exception 'Questions are locked after the first answer' using errcode = '55000';
  end if;

  update public.surveys s
  set opens_on = save_survey.opens_on,
    closes_on = save_survey.closes_on,
    closes_at = save_survey.closes_at,
    questions = save_survey.questions
  where s.id = save_survey.survey_id;

  return save_survey.survey_id;
end;
$$;

revoke execute on function public.list_surveys() from public, anon;
revoke execute on function public.get_survey(uuid) from public, anon;
revoke execute on function public.save_survey(uuid, date, date, time, jsonb) from public, anon;
grant execute on function public.list_surveys() to authenticated;
grant execute on function public.get_survey(uuid) to authenticated;
grant execute on function public.save_survey(uuid, date, date, time, jsonb) to authenticated;

-- Pictures shown as answer options. Anyone with the address can view one.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'survey-images',
  'survey-images',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
);

create policy "Mental Health admins upload survey images"
on storage.objects for insert to authenticated
with check (bucket_id = 'survey-images' and private.is_care_admin());
