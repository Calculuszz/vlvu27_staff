-- D6: Mental Health data is deleted on schedule. The head of HR approves each
-- set of data once it is due, the main system admin deletes it, and a record of
-- that stays. Nothing here deletes anything by itself, and neither does the
-- migration.

-- The two people. Being in this table is what gives access, so it is only
-- changed with SQL (see README). When the shared roles (A3) land, only
-- private.deletion_duty and the names have to change.
create table private.data_keepers (
  duty text primary key check (duty in ('approver', 'admin')),
  -- Unique, so nobody can approve their own deletion.
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null
);
alter table private.data_keepers enable row level security;

-- One row at most: the last day of the project. Until it is set, nothing that
-- waits for the end of the project can be deleted.
create table private.project (
  only_row boolean primary key default true check (only_row),
  ends_on date not null
);
alter table private.project enable row level security;

-- Approved, but not deleted yet.
create table private.deletion_approvals (
  kind text not null,
  ref text not null,
  approver_name text not null,
  approved_at timestamptz not null default now(),
  primary key (kind, ref)
);
alter table private.deletion_approvals enable row level security;

-- What was deleted, and by whom. Says how much, never whose it was.
create table private.deletions (
  id bigint generated always as identity primary key,
  kind text not null,
  round integer,
  -- {"people": 9}, {"requests": 2} or {"answers": 52, "messages": 8}
  counts jsonb not null,
  approver_name text not null,
  approved_at timestamptz not null,
  deleter_name text not null,
  deleted_at timestamptz not null default now()
);
alter table private.deletions enable row level security;

-- What is left of a round once its answers are gone: how many people picked
-- what. Never what they typed.
create table private.survey_summaries (
  survey_id uuid primary key references public.surveys (id),
  response_count integer not null,
  results jsonb not null,
  departments jsonb not null
);
alter table private.survey_summaries enable row level security;

create function private.deletion_duty()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select k.duty from private.data_keepers k where k.user_id = auth.uid();
$$;
revoke execute on function private.deletion_duty() from public;

create function private.bangkok_today()
returns date
language sql
stable
set search_path = ''
as $$
  select private.bangkok_day(now());
$$;
revoke execute on function private.bangkok_today() from public;

-- 30 days after closing, and never later than 30 days after the project.
create function private.support_delete_on(request public.support_requests)
returns date
language sql
stable
set search_path = ''
as $$
  select case when request.closed_at is not null then
    least(private.bangkok_day(request.closed_at), (select p.ends_on from private.project p)) + 30
  end;
$$;
revoke execute on function private.support_delete_on(public.support_requests) from public;

-- Every set of data to delete, now or later:
--   participants  who answered one closed round, and who was reminded to
--   requests      requests to HR closed on the same day, 30 days later
--   leftovers     every other request, once the project is over
--   project       all answers and anonymous messages, once the project is over
create function private.deletion_items()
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
revoke execute on function private.deletion_items() from public;

-- One row for each of the two people, and none for anyone else. todo is how
-- many sets of data wait for that person.
create function public.my_deletion_duty()
returns table (duty text, todo integer)
language sql
stable
security definer
set search_path = ''
as $$
  select d.duty,
    (
      select count(*)::integer from private.deletion_items() i
      where i.status = case d.duty when 'approver' then 'waiting' else 'approved' end
    )
  from private.deletion_duty() d (duty)
  where d.duty is not null;
$$;

create function public.list_deletion_items()
returns table (
  kind text,
  ref text,
  round integer,
  requests integer,
  open_requests integer,
  from_day date,
  by_day date,
  overdue boolean,
  status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.deletion_duty() is null then
    raise exception 'Only the two people who delete data' using errcode = '42501';
  end if;

  return query
    select i.kind, i.ref, i.round, i.requests, i.open_requests, i.from_day, i.by_day,
      coalesce(i.by_day < private.bangkok_today(), false), i.status
    from private.deletion_items() i
    order by array_position(array['participants', 'requests', 'leftovers', 'project'], i.kind),
      i.round, i.from_day;
end;
$$;

create function public.approve_deletion(kind text, ref text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.deletion_duty() is distinct from 'approver' then
    raise exception 'Only the head of HR approves' using errcode = '42501';
  end if;

  insert into private.deletion_approvals (kind, ref, approver_name)
  select i.kind, i.ref, k.name
  from private.deletion_items() i
  join private.data_keepers k on k.duty = 'approver'
  where i.kind = approve_deletion.kind
    and i.ref = approve_deletion.ref
    and i.status = 'waiting'
  on conflict do nothing;

  if not found then
    raise exception 'Not waiting for approval' using errcode = '55000';
  end if;
end;
$$;

create function public.delete_data(kind text, ref text)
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
    lock table public.survey_responses, public.feedback in access exclusive mode;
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
      counts := jsonb_build_object(
        'answers', (select count(*) from public.survey_responses),
        'messages', (select count(*) from public.feedback)
      );
      -- Unlike delete, this leaves nothing behind in the files of the table.
      truncate public.survey_responses, public.feedback;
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

create function public.list_deletions()
returns table (
  id bigint,
  kind text,
  round integer,
  counts jsonb,
  approver text,
  deleter text,
  deleted_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.deletion_duty() is null then
    raise exception 'Only the two people who delete data' using errcode = '42501';
  end if;

  return query
    select d.id, d.kind, d.round, d.counts, d.approver_name, d.deleter_name, d.deleted_at
    from private.deletions d
    order by d.deleted_at desc, d.id desc;
end;
$$;

revoke execute on function public.my_deletion_duty() from public, anon;
revoke execute on function public.list_deletion_items() from public, anon;
revoke execute on function public.approve_deletion(text, text) from public, anon;
revoke execute on function public.delete_data(text, text) from public, anon;
revoke execute on function public.list_deletions() from public, anon;
grant execute on function public.my_deletion_duty() to authenticated;
grant execute on function public.list_deletion_items() to authenticated;
grant execute on function public.approve_deletion(text, text) to authenticated;
grant execute on function public.delete_data(text, text) to authenticated;
grant execute on function public.list_deletions() to authenticated;

-- Results that outlive the answers

create function private.response_count(survey_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select k.response_count from private.survey_summaries k where k.survey_id = response_count.survey_id),
    (select count(*)::integer from public.survey_responses r where r.survey_id = response_count.survey_id)
  );
$$;
revoke execute on function private.response_count(uuid) from public;

create or replace function private.results_ready(survey public.surveys)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.survey_status(survey) = 'closed' and private.response_count(survey.id) > 0;
$$;

-- The kept summary of a closed round, or the same thing counted from its
-- answers. Counted as in 20261228190000_mood_check_departments.sql.
create function private.survey_summary(survey public.surveys)
returns table (response_count integer, results jsonb, departments jsonb)
language sql
stable
set search_path = ''
as $$
  select k.response_count, k.results, k.departments
  from private.survey_summaries k
  where k.survey_id = survey.id
  union all
  select
    case when ready.yes then private.response_count(survey.id) end,
    case when ready.yes then
      (
        select jsonb_object_agg(question ->> 'id', private.question_tally(survey.id, question))
        from jsonb_array_elements(survey.questions) as list (question)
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
                jsonb_object_agg(question ->> 'id', private.question_tally(survey.id, question, shown.name)),
                '{}'
              )
              from jsonb_array_elements(survey.questions) as list (question)
              where question ->> 'type' <> 'text'
            )
          )
          order by department.position
        ),
        '[]'
      )
      from (
        select r.department as name, count(*)::integer as response_count
        from public.survey_responses r
        where r.survey_id = survey.id and r.department is not null
        group by r.department
      ) shown
      join private.departments department on department.name = shown.name
    )
  from (select private.results_ready(survey) as yes) ready
  where not exists (select from private.survey_summaries k where k.survey_id = survey.id);
$$;
revoke execute on function private.survey_summary(public.surveys) from public;

create or replace function public.survey_results()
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
    select s.round, summary.response_count, s.questions, summary.results, summary.departments
    from public.surveys s
    cross join lateral private.survey_summary(s) summary
    where private.survey_status(s) = 'closed'
    order by s.round desc;
end;
$$;

-- save_survey locks the questions while there are answers. A summary needs its
-- questions just as much.
create function private.keep_summarised_questions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select from private.survey_summaries k where k.survey_id = old.id) then
    raise exception 'Questions are locked after the first answer' using errcode = '55000';
  end if;
  return new;
end;
$$;
revoke execute on function private.keep_summarised_questions() from public;

create trigger keep_summarised_questions
before update on public.surveys
for each row
when (old.questions is distinct from new.questions)
execute function private.keep_summarised_questions();

-- Unchanged from 20261228150000_surveys.sql, except for private.response_count.
create or replace function public.list_surveys()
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
      private.response_count(s.id)
    from public.surveys s
    order by s.round desc;
end;
$$;

create or replace function public.get_survey(survey_id uuid)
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
      private.response_count(s.id)
    from public.surveys s
    where s.id = get_survey.survey_id;
end;
$$;

-- Unchanged from 20261228170000_survey_rounds.sql, except that no round opens
-- after the project.
create or replace function private.add_next_survey()
returns void
language sql
set search_path = ''
as $$
  insert into public.surveys (round, opens_on, closes_on, closes_at, questions)
  select
    (select max(s.round) + 1 from public.surveys s),
    last.opens_on + shift.days,
    last.closes_on + shift.days,
    last.closes_at,
    last.questions
  from (
    select * from public.surveys s order by s.opens_on desc, s.round desc limit 1
  ) last
  -- Two weeks, or the next multiple that neither overlaps the last round nor
  -- has already closed.
  cross join lateral (
    select 14 * greatest(
      1,
      (last.closes_on - last.opens_on) / 14 + 1,
      ((now() at time zone 'Asia/Bangkok')::date - last.closes_on) / 14 + 1
    ) as days
  ) shift
  where private.survey_status(last) <> 'scheduled'
    and not exists (
      select from private.project p where last.opens_on + shift.days > p.ends_on
    );
$$;

-- Unchanged from 20261228230000_support_desk.sql, except for private.support_delete_on.
create or replace function public.list_support_requests()
returns table (
  id uuid,
  topic text,
  channel text,
  status text,
  handler text,
  mine boolean,
  due_on date,
  days_left integer,
  contacted_on date,
  delete_on date,
  changed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  my_duty text := private.support_duty();
begin
  if my_duty is null then
    raise exception 'Only the two people in HR can see requests' using errcode = '42501';
  end if;

  return query
    select r.id, r.topic, r.channel, s.status, h.name, coalesce(r.taken_by = my_duty, false),
      private.support_due(r),
      private.support_due(r) - private.bangkok_day(now()),
      private.bangkok_day(r.contacted_at),
      private.support_delete_on(r),
      r.closed_at is null and coalesce(
        r.updated_at > (select max(v.viewed_at) from private.support_views v where v.request_id = r.id),
        false
      )
    from public.support_requests r
    cross join lateral (
      select case
        when r.closed_at is not null then 'closed'
        when r.contacted_at is not null then 'caring'
        else 'waiting'
      end as status
    ) s
    left join private.support_handlers h on h.duty = coalesce(
      r.taken_by,
      case when private.support_overdue(r) then 'backup' else 'main' end
    )
    order by array_position(array['waiting', 'caring', 'closed'], s.status),
      r.closed_at desc, r.requested_at, r.id;
end;
$$;
