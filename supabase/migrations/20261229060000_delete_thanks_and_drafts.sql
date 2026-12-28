-- D6: After the project, thank-you messages with their pictures and the drafts of
-- "You Said, We Did" are deleted too. What is published there stays. This
-- migration deletes nothing by itself.

-- Both join the set 'project', with one approval for all of it. They have to go
-- together: a draft may repeat something Staff typed, and save_change cannot
-- notice that once the messages are gone.

-- Unchanged from 20261229010000_data_deletion.sql, except for the thank-you
-- messages and the drafts.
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

-- Unchanged from 20261229010000_data_deletion.sql, except for the thank-you
-- messages and the drafts.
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
    lock table public.survey_responses, public.feedback, public.thanks in access exclusive mode;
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
        'drafts', deleted
      );
      -- Unlike delete, this leaves nothing behind in the files of the table. The
      -- pictures are kept in public.thanks, so they go with it.
      truncate public.survey_responses, public.feedback, public.thanks;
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
