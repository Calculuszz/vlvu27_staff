-- What Buddy–Budder admins do with reported messages (B12). They read what was
-- reported and nothing around it, and never a real name.

begin;

-- Who asked for the alias of a sender, and when.
create table private.report_views (
  id bigint generated always as identity primary key,
  report_id uuid not null references private.message_reports (id) on delete cascade,
  viewer_id uuid not null references private.staff (id),
  viewed_at timestamptz not null default clock_timestamp()
);
create index report_views_report_idx on private.report_views (report_id);

-- No policies on purpose: reachable only through functions.
alter table private.report_views enable row level security;

-- The reports that the signed-in admin may handle. Someone's own message is left
-- to the other admins: its sender must not find out that it was reported.
--
-- Only the chat for now. The card that adds the letters (B5) adds them here, and
-- the functions below then work for both.
create function private.reports_for_me()
returns table (id uuid, kind text, body text, sender_id uuid, pair_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();

  return query
  select r.id, 'chat', m.body, m.sender_id, m.pair_id
  from private.message_reports r
  join private.messages m on m.id = r.message_id
  where m.sender_id <> private.my_staff_id();
end;
$$;
revoke execute on function private.reports_for_me() from public;

-- What waits comes first, the oldest on top. Then the latest decisions.
create function public.list_reports()
returns table (
  id uuid,
  kind text,
  body text,
  reason text,
  details text,
  reported_at timestamptz,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, mine.kind, mine.body, r.reason, r.details, r.reported_at, coalesce(r.review, 'waiting')
  from private.reports_for_me() mine
  join private.message_reports r on r.id = mine.id
  order by r.review is not null, r.reviewed_at desc, r.reported_at, r.id;
$$;

create function public.count_waiting_reports()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer
  from private.reports_for_me() mine
  join private.message_reports r on r.id = mine.id
  where r.review is null;
$$;

-- The alias of who sent a reported message, or null when they have none. Records
-- who asked. The real name stays out until HR has said whether admins need it.
create function public.open_report_sender(report_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender uuid;
begin
  -- Also here, because Postgres skips reports_for_me() when the ID is null.
  perform private.check_pair_keeper();
  select mine.sender_id into sender
  from private.reports_for_me() mine where mine.id = open_report_sender.report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;

  insert into private.report_views (report_id, viewer_id)
  values (open_report_sender.report_id, private.my_staff_id());
  return private.alias_of(sender);
end;
$$;

-- 'hidden' takes the message away from both, 'cleared' gives it back. An admin can
-- change their mind. The same decision again changes nothing, so the record keeps
-- who made it first.
create function public.review_report(report_id uuid, decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  in_pair uuid;
  before text;
begin
  -- Also here, because Postgres skips reports_for_me() when the ID is null.
  perform private.check_pair_keeper();
  select mine.pair_id into in_pair
  from private.reports_for_me() mine where mine.id = review_report.report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;
  if coalesce(review_report.decision, '') not in ('hidden', 'cleared') then
    raise exception 'Invalid decision' using errcode = '22023';
  end if;

  select r.review into before
  from private.message_reports r where r.id = review_report.report_id for update;
  if before is not distinct from review_report.decision then
    return;
  end if;
  update private.message_reports r
  set review = review_report.decision, reviewed_by = private.my_staff_id(), reviewed_at = clock_timestamp()
  where r.id = review_report.report_id;

  -- Open chats change at once. Not when a report is cleared the first time: the
  -- sender would get a signal although nothing changed for them.
  if 'hidden' in (before, review_report.decision) then
    perform realtime.send('{}'::jsonb, 'new', 'pair:' || in_pair, true);
  end if;
end;
$$;

revoke execute on function public.list_reports() from public, anon;
revoke execute on function public.count_waiting_reports() from public, anon;
revoke execute on function public.open_report_sender(uuid) from public, anon;
revoke execute on function public.review_report(uuid, text) from public, anon;
grant execute on function public.list_reports() to authenticated;
grant execute on function public.count_waiting_reports() to authenticated;
grant execute on function public.open_report_sender(uuid) to authenticated;
grant execute on function public.review_report(uuid, text) to authenticated;

commit;
