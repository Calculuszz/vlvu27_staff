-- Two rounds of Mood Check can no longer be open at the same time, and approving
-- the deletion of the requests left after the project does not cover requests
-- that came in later.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Staff only ever see one open round, so nobody could answer the other. Rounds
-- that have closed do not count. The detail is the number of the other round.
create function private.check_survey_overlap(survey_id uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
declare
  other integer;
begin
  select o.round into other
  from public.surveys s
  join public.surveys o on o.id <> s.id
    and o.opens_on < s.closes_on + s.closes_at
    and s.opens_on < o.closes_on + o.closes_at
  where s.id = check_survey_overlap.survey_id
    and private.survey_status(s) <> 'closed'
    and private.survey_status(o) <> 'closed'
  order by o.round
  limit 1;

  if found then
    raise exception 'The dates overlap with another round' using errcode = '23P01', detail = other::text;
  end if;
end;
$$;
revoke execute on function private.check_survey_overlap(uuid) from public;

-- Unchanged from 20261228150000_surveys.sql, except for the lock and the overlap.
create or replace function public.save_survey(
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
  before public.surveys;
begin
  if not private.is_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  -- One at a time, or two new rounds could overlap without seeing each other.
  -- Staff can still answer meanwhile.
  lock table public.surveys in share row exclusive mode;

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
    perform private.check_survey_overlap(saved_id);
    return saved_id;
  end if;

  -- The lock also holds back new answers until this change is saved.
  select * into before
  from public.surveys s
  where s.id = save_survey.survey_id
  for update;

  if not found then
    raise exception 'Survey not found' using errcode = 'P0002';
  end if;

  -- Changing a question would change the meaning of the answers already given.
  if before.questions is distinct from save_survey.questions
    and exists (select from public.survey_responses r where r.survey_id = save_survey.survey_id) then
    raise exception 'Questions are locked after the first answer' using errcode = '55000';
  end if;

  update public.surveys s
  set opens_on = save_survey.opens_on,
    closes_on = save_survey.closes_on,
    closes_at = save_survey.closes_at,
    questions = save_survey.questions
  where s.id = save_survey.survey_id;

  -- Rounds that overlapped before this check can still get new questions.
  if (before.opens_on, before.closes_on, before.closes_at)
    is distinct from (save_survey.opens_on, save_survey.closes_on, save_survey.closes_at) then
    perform private.check_survey_overlap(save_survey.survey_id);
  end if;

  return save_survey.survey_id;
end;
$$;

-- Unchanged from 20261229070000_data_questions.sql, except for the leftovers.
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
      r.requested_at,
      private.support_delete_on(r) as delete_on,
      r.closed_at is null or coalesce(private.bangkok_day(r.closed_at) > project.ends_on, false) as is_left
    from public.support_requests r
    cross join project
  ),
  leftover as (
    select r.is_open, coalesce(r.requested_at <= a.approved_at, false) as is_approved
    from request r
    left join private.deletion_approvals a on a.kind = 'leftovers' and a.ref = 'all'
    where r.is_left
  ),
  item as (
    select 'participants' as kind, s.id::text as ref, s.round,
      null::integer as requests, null::integer as open_requests,
      s.closes_on as from_day, null::date as by_day, false as unfinished,
      true as in_time
    from public.surveys s
    where private.survey_status(s) = 'closed'
      and (
        exists (select from public.survey_participants p where p.survey_id = s.id)
        or exists (select from public.survey_reminders m where m.survey_id = s.id)
      )
    union all
    select 'requests', r.delete_on::text, null, count(*)::integer, 0,
      r.delete_on, r.delete_on, false, true
    from request r
    where not r.is_left
    group by r.delete_on
    union all
    -- Once approved, only the requests from before that. Later ones wait for
    -- an approval of their own, also when all the earlier ones are gone.
    select 'leftovers', 'all', null, count(*)::integer, (count(*) filter (where l.is_open))::integer,
      project.ends_on + 1, project.ends_on + 30, false, bool_or(l.is_approved)
    from leftover l
    cross join project
    where project.ends_on is not null
      and (l.is_approved or not exists (select from leftover where is_approved))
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
      ),
      true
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
      when i.in_time and exists (
        select from private.deletion_approvals a where a.kind = i.kind and a.ref = i.ref
      ) then 'approved'
      else 'waiting'
    end
  from item i;
$$;

-- Unchanged from 20261229010000_data_deletion.sql, except for the conflict.
create or replace function public.approve_deletion(kind text, ref text)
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
  -- An approval whose requests are all gone makes way for the new one.
  on conflict on constraint deletion_approvals_pkey do update
  set approver_name = excluded.approver_name, approved_at = excluded.approved_at;

  if not found then
    raise exception 'Not waiting for approval' using errcode = '55000';
  end if;
end;
$$;

-- Unchanged from 20261229070000_data_questions.sql, except for the leftovers.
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
      where (
          r.closed_at is null
          or private.bangkok_day(r.closed_at) > (select p.ends_on from private.project p)
        )
        and r.requested_at <= (
          select a.approved_at from private.deletion_approvals a
          where a.kind = item.kind and a.ref = item.ref
        );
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

commit;
