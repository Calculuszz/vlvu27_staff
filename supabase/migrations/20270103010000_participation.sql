-- How each pair takes part (B13), and the file that admins can take from it (D6).
--
-- Never add anything from Mental Health here, not even who has answered a Mood
-- Check. The two systems meet nowhere else, and a file cannot be taken back.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Who took a file out of the app, and when.
create table private.exports (
  id bigint generated always as identity primary key,
  what text not null check (what in ('participation')),
  staff_id uuid not null references private.staff (id),
  exported_at timestamptz not null default clock_timestamp()
);

-- No policies on purpose: reachable only through functions.
alter table private.exports enable row level security;

-- 'left' was turned off, and 'waiting' has never signed in.
create function private.person_state(person private.staff)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when not person.active then 'left'
    when person.user_id is null then 'waiting'
    else 'joined'
  end;
$$;
revoke execute on function private.person_state(private.staff) from public;

-- The last day someone used the app, whichever part of it. A session is renewed
-- about once an hour while it is used, so nothing else has to be stored.
create function private.last_visit(user_id uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select private.bangkok_day(greatest(
    (select u.last_sign_in_at from auth.users u where u.id = last_visit.user_id),
    -- Written in UTC, but without saying so.
    (select max(s.refreshed_at) at time zone 'UTC' from auth.sessions s where s.user_id = last_visit.user_id)
  ));
$$;
revoke execute on function private.last_visit(uuid) from public;

-- The pairs that have not ended, in the order of list_pairs(). The missions are
-- those that the pair sees in my_missions(). Of the chat it only says whether
-- there is one. last_visit is that of the pair, without saying whose it was.
create function public.pair_participation()
returns table (
  id uuid,
  buddy text, buddy_department text, buddy_state text,
  budder text, budder_department text, budder_state text,
  missions_done integer, missions_total integer, score integer, last_week smallint,
  has_talked boolean,
  -- Nobody confirmed or wrote anything for two weeks.
  is_quiet boolean,
  last_visit date
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  return query
  select p.id,
    coalesce(a.nickname, a.full_name, a.student_id, a.email), a.department, private.person_state(a),
    coalesce(b.nickname, b.full_name, b.student_id, b.email), b.department, private.person_state(b),
    m.done, m.total, private.pair_score(p.id), m.last_week,
    exists (select from private.messages t where t.pair_id = p.id),
    greatest(
      p.started_at,
      (select max(t.sent_at) from private.messages t where t.pair_id = p.id),
      (select max(l.sent_at) from private.letters l where l.pair_id = p.id),
      (select max(c.confirmed_at) from private.mission_confirmations c where c.pair_id = p.id)
    ) < now() - interval '14 days',
    greatest(private.last_visit(a.user_id), private.last_visit(b.user_id))
  from private.pairs p
  join private.pair_members am on am.pair_id = p.id and am.role = 'buddy'
  join private.staff a on a.id = am.staff_id
  join private.pair_members bm on bm.pair_id = p.id and bm.role = 'budder'
  join private.staff b on b.id = bm.staff_id
  cross join lateral (
    select (count(*) filter (where pm.done))::integer as done, count(*)::integer as total,
      max(mission.week_no) filter (where pm.done) as last_week
    from private.missions mission
    join private.pair_missions(p.id) pm on pm.mission_id = mission.id
    cross join lateral (select private.mission_status(mission) as status) s
    where s.status = 'open'
      or (s.status = 'closed' and mission.ends_on >= private.bangkok_day(p.started_at))
  ) m
  where p.ended_at is null
  order by p.started_at, p.id;
end;
$$;

-- How many of those pairs have done the mission of each week that has begun.
create function public.week_participation()
returns table (week_no smallint, ends_on date, is_open boolean, pairs integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  return query
  select m.week_no, m.ends_on, s.status = 'open', (
    select count(*)::integer
    from private.pairs p
    where p.ended_at is null and (
      select count(*) from private.mission_confirmations c
      where c.mission_id = m.id and c.pair_id = p.id
    ) = 2
  )
  from private.missions m
  cross join lateral (select private.mission_status(m) as status) s
  where m.kind = 'weekly' and s.status in ('open', 'closed')
  order by m.week_no;
end;
$$;

-- What goes into the file. There is no way to it that is not recorded. It leaves
-- out the last visit: next to the day an anonymous message came in, that could
-- tell who wrote it. It has no IDs either.
create function public.export_participation()
returns table (
  buddy text, buddy_department text, budder text, budder_department text,
  signed_in integer, missions_done integer, missions_total integer, score integer,
  last_week smallint, has_talked boolean
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  insert into private.exports (what, staff_id) values ('participation', private.my_staff_id());
  return query
  select p.buddy, p.buddy_department, p.budder, p.budder_department,
    (p.buddy_state = 'joined')::integer + (p.budder_state = 'joined')::integer,
    p.missions_done, p.missions_total, p.score, p.last_week, p.has_talked
  from public.pair_participation() p;
end;
$$;

revoke execute on function public.pair_participation() from public, anon;
revoke execute on function public.week_participation() from public, anon;
revoke execute on function public.export_participation() from public, anon;
grant execute on function public.pair_participation() to authenticated;
grant execute on function public.week_participation() to authenticated;
grant execute on function public.export_participation() to authenticated;

commit;
