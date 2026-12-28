-- D5: Staff ask the Mental Health admins about their data, and read the answer on
-- the same page. The account is kept only to bring the answer back: the admins
-- get the question without it.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Never add which page someone came from. That could tie an account to an
-- anonymous message or a Mood Check answer sent around the same time, and so
-- could the exact time, so only the day is kept.
create table public.data_questions (
  -- Made up by the browser, so sending again after a lost connection does not
  -- leave the same question twice.
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  question text not null,
  asked_on date not null default private.bangkok_today(),
  answer text,
  answered_on date
);
create index on public.data_questions (user_id);

-- No policies on purpose: the table is reachable only through the functions below.
alter table public.data_questions enable row level security;

create function public.ask_data_question(question_id uuid, question text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if question_id is null
    or coalesce(char_length(btrim(ask_data_question.question, E' \t\r\n')), 0) not between 1 and 1000 then
    raise exception 'Invalid question' using errcode = '22023';
  end if;

  -- One at a time per person, so the limit below holds.
  perform pg_advisory_xact_lock(hashtextextended('data_questions ' || auth.uid(), 0));
  if exists (
    select from public.data_questions q
    where q.id = question_id and q.user_id = auth.uid()
  ) then
    return;
  end if;
  if (
    select count(*) from public.data_questions q
    where q.user_id = auth.uid() and q.answer is null
  ) >= 5 then
    raise exception 'Too many questions are waiting' using errcode = '54000';
  end if;

  insert into public.data_questions (id, user_id, question)
  values (question_id, auth.uid(), btrim(ask_data_question.question, E' \t\r\n'))
  on conflict do nothing;
end;
$$;

-- Newest first.
create function public.my_data_questions()
returns table (id uuid, question text, asked_on date, answer text, answered_on date)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.question, q.asked_on, q.answer, q.answered_on
  from public.data_questions q
  where q.user_id = auth.uid()
  order by q.asked_on desc, q.id;
$$;

-- Those without an answer first, the longest waiting on top. Says nothing about
-- who asked, nor whether two questions came from the same person.
create function public.list_data_questions()
returns table (id uuid, question text, asked_on date, answer text, answered_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Only Mental Health admins read questions' using errcode = '42501';
  end if;
  return query
    select q.id, q.question, q.asked_on, q.answer, q.answered_on
    from public.data_questions q
    order by q.answer is not null,
      case when q.answer is null then q.asked_on end,
      q.answered_on desc, q.id;
end;
$$;

-- Answering again replaces the answer.
create function public.answer_data_question(question_id uuid, answer text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Only Mental Health admins answer questions' using errcode = '42501';
  end if;
  if coalesce(char_length(btrim(answer_data_question.answer, E' \t\r\n')), 0) not between 1 and 2000 then
    raise exception 'Invalid answer' using errcode = '22023';
  end if;

  update public.data_questions q
  set answer = btrim(answer_data_question.answer, E' \t\r\n'),
    answered_on = private.bangkok_today()
  where q.id = question_id;
  if not found then
    raise exception 'No such question' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.ask_data_question(uuid, text) from public, anon;
revoke execute on function public.my_data_questions() from public, anon;
revoke execute on function public.list_data_questions() from public, anon;
revoke execute on function public.answer_data_question(uuid, text) from public, anon;
grant execute on function public.ask_data_question(uuid, text) to authenticated;
grant execute on function public.my_data_questions() to authenticated;
grant execute on function public.list_data_questions() to authenticated;
grant execute on function public.answer_data_question(uuid, text) to authenticated;

-- The questions are deleted after the project, together with the messages.
-- Unchanged from 20261229060000_delete_thanks_and_drafts.sql, except for them.
create or replace function private.deletion_items()
returns table (
  kind text,
  ref text,
  round integer,
  requests integer,
  open_requests integer,
  from_day date,
  by_day date,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  with project as (
    select max(p.ends_on) as ends_on from private.project p
  ),
  request as (
    select r.closed_at is null as is_open,
      private.support_delete_on(r) as delete_on,
      r.closed_at is null or coalesce(private.bangkok_day(r.closed_at) > project.ends_on, false) as is_left
    from public.support_requests r
    cross join project
  ),
  item as (
    select 'participants' as kind, s.id::text as ref, s.round,
      null::integer as requests, null::integer as open_requests,
      s.closes_on as from_day, null::date as by_day, false as unfinished
    from public.surveys s
    where private.survey_status(s) = 'closed'
      and (
        exists (select from public.survey_participants p where p.survey_id = s.id)
        or exists (select from public.survey_reminders m where m.survey_id = s.id)
      )
    union all
    select 'requests', r.delete_on::text, null, count(*)::integer, 0,
      r.delete_on, r.delete_on, false
    from request r
    where not r.is_left
    group by r.delete_on
    union all
    select 'leftovers', 'all', null, count(*)::integer, (count(*) filter (where r.is_open))::integer,
      project.ends_on + 1, project.ends_on + 30, false
    from request r
    cross join project
    where r.is_left and project.ends_on is not null
    group by project.ends_on
    union all
    -- Without counts: watching one grow would tell when a message came in.
    select 'project', 'all', null, null, null,
      project.ends_on + 1, project.ends_on + 30,
      exists (
        select from public.surveys s
        where private.survey_status(s) = 'open'
          or (
            private.survey_status(s) = 'scheduled'
            and exists (select from public.survey_responses r where r.survey_id = s.id)
          )
      )
    from project
    where not exists (select from private.deletions d where d.kind = 'project')
      or exists (select from public.survey_responses)
      or exists (select from public.feedback)
      or exists (select from public.thanks)
      or exists (select from public.data_questions)
      or exists (select from public.changes c where c.published_at is null)
  )
  select i.kind, i.ref, i.round, i.requests, i.open_requests, i.from_day, i.by_day,
    case
      when i.from_day is null or i.from_day > private.bangkok_today() then 'early'
      -- The summary of a round can only be kept after it closes.
      when i.unfinished then 'unfinished'
      when exists (
        select from private.deletion_approvals a where a.kind = i.kind and a.ref = i.ref
      ) then 'approved'
      else 'waiting'
    end
  from item i;
$$;

-- Unchanged from 20261229060000_delete_thanks_and_drafts.sql, except for the
-- questions.
create or replace function public.delete_data(kind text, ref text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  item record;
  approval private.deletion_approvals;
  deleted integer;
  counts jsonb;
begin
  if private.deletion_duty() is distinct from 'admin' then
    raise exception 'Only the main system admin deletes' using errcode = '42501';
  end if;

  -- One deletion at a time.
  lock table private.deletions in share row exclusive mode;
  -- Holds back new answers and messages, so none is lost without being counted.
  if delete_data.kind = 'project' then
    lock table public.survey_responses, public.feedback, public.thanks, public.data_questions in access exclusive mode;
  end if;

  select * into item from private.deletion_items() i
  where i.kind = delete_data.kind and i.ref = delete_data.ref and i.status = 'approved';
  if not found then
    raise exception 'Not approved, or already deleted' using errcode = '55000';
  end if;

  case item.kind
    when 'participants' then
      delete from public.survey_reminders m where m.survey_id = item.ref::uuid;
      delete from public.survey_participants p where p.survey_id = item.ref::uuid;
      get diagnostics deleted = row_count;
      counts := jsonb_build_object('people', deleted);
    when 'requests' then
      delete from public.support_requests r
      where private.support_delete_on(r) = item.from_day
        and private.bangkok_day(r.closed_at)
          <= coalesce((select p.ends_on from private.project p), 'infinity'::date);
      get diagnostics deleted = row_count;
      counts := jsonb_build_object('requests', deleted);
    when 'leftovers' then
      delete from public.support_requests r
      where r.closed_at is null
        or private.bangkok_day(r.closed_at) > (select p.ends_on from private.project p);
      get diagnostics deleted = row_count;
      counts := jsonb_build_object('requests', deleted);
    when 'project' then
      insert into private.survey_summaries (survey_id, response_count, results, departments)
      select s.id, summary.response_count,
        -- What people typed is an answer, not a summary.
        (select jsonb_object_agg(q.key, q.value - 'texts') from jsonb_each(summary.results) q),
        summary.departments
      from public.surveys s
      cross join lateral private.survey_summary(s) summary
      where exists (select from public.survey_responses r where r.survey_id = s.id)
      on conflict do nothing;
      -- What is published stays.
      delete from public.changes c where c.published_at is null;
      get diagnostics deleted = row_count;
      counts := jsonb_build_object(
        'answers', (select count(*) from public.survey_responses),
        'messages', (select count(*) from public.feedback),
        'thanks', (select count(*) from public.thanks),
        'pictures', (select count(t.picture) from public.thanks t),
        'drafts', deleted,
        'questions', (select count(*) from public.data_questions)
      );
      -- Unlike delete, this leaves nothing behind in the files of the table. The
      -- pictures are kept in public.thanks, so they go with it.
      truncate public.survey_responses, public.feedback, public.thanks, public.data_questions;
  end case;

  delete from private.deletion_approvals a
  where a.kind = item.kind and a.ref = item.ref
  returning * into approval;

  insert into private.deletions
    (kind, round, counts, approver_name, approved_at, deleter_name)
  select item.kind, item.round, counts, approval.approver_name, approval.approved_at, k.name
  from private.data_keepers k where k.duty = 'admin';
end;
$$;

-- Unchanged from 20261229040000_mood_check_texts.sql, except for the questions.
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
    union all
    select q.question from public.data_questions q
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
