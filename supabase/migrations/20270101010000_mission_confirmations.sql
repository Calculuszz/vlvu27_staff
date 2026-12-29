-- The two of a pair confirm a mission (B5). It is done once both of them have.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Whether a pair has done a mission is not stored but counted here, so the two
-- can never disagree. A new pair starts without any.
create table private.mission_confirmations (
  mission_id uuid not null references private.missions (id),
  pair_id uuid not null,
  staff_id uuid not null,
  confirmed_at timestamptz not null default clock_timestamp(),
  primary key (mission_id, pair_id, staff_id),
  -- Nobody can confirm in a pair they are not in.
  foreign key (pair_id, staff_id) references private.pair_members (pair_id, staff_id) on delete cascade
);
create index mission_confirmations_pair_idx on private.mission_confirmations (pair_id, staff_id);

-- No policies on purpose: the table is reachable only through functions.
alter table private.mission_confirmations enable row level security;

create or replace function private.mission_is_confirmed(mission_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select from private.mission_confirmations c where c.mission_id = mission_is_confirmed.mission_id
  );
$$;

-- What each published mission gives this pair, once it is done: 10 points for a
-- week, 5 more when the pair also did the week before, 20 for a special one. The
-- numbers are also in the admin's form, from src/lib/missions/schema.ts.
create function private.pair_missions(pair_id uuid)
returns table (mission_id uuid, done boolean, points integer, streak_points integer)
language sql
stable
set search_path = ''
as $$
  with mission as (
    select m.id, m.kind, m.week_no, (
      select count(*) = 2 from private.mission_confirmations c
      where c.mission_id = m.id and c.pair_id = pair_missions.pair_id
    ) as done
    from private.missions m
    where m.published
  )
  select m.id, m.done,
    case m.kind when 'special' then 20 else 10 end,
    -- A special mission has no week, so it finds nothing here.
    case when before.done then 5 else 0 end
  from mission m
  left join mission before on before.week_no = m.week_no - 1;
$$;
revoke execute on function private.pair_missions(uuid) from public;

-- What Staff see: the missions that are open, and the closed ones since the pair
-- began. Without a pair only the open ones. The points are what the mission gives,
-- done or not.
create function public.my_missions(pair_id uuid default null)
returns table (
  id uuid, title text, details text, kind text, week_no smallint,
  starts_on date, ends_on date, status text,
  confirmed_by_me boolean, confirmed_by_partner boolean, done boolean,
  points integer, streak_points integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  since date;
begin
  if me is null or (my_missions.pair_id is not null and not private.in_pair(my_missions.pair_id)) then
    raise exception 'Not in this pair' using errcode = '42501';
  end if;
  select private.bangkok_day(p.started_at) into since
  from private.pairs p where p.id = my_missions.pair_id;

  return query
  select m.id, m.title, m.details, m.kind, m.week_no, m.starts_on, m.ends_on, s.status,
    coalesce(c.mine, false), coalesce(c.theirs, false), pm.done, pm.points, pm.streak_points
  from private.missions m
  join private.pair_missions(my_missions.pair_id) pm on pm.mission_id = m.id
  cross join lateral (select private.mission_status(m) as status) s
  cross join lateral (
    select bool_or(mc.staff_id = me) as mine, bool_or(mc.staff_id <> me) as theirs
    from private.mission_confirmations mc
    where mc.mission_id = m.id and mc.pair_id = my_missions.pair_id
  ) c
  where s.status = 'open' or (s.status = 'closed' and m.ends_on >= since)
  -- The one that closes first, and then the past, the latest first.
  order by s.status desc, case when s.status = 'open' then m.ends_on end,
    m.ends_on desc, m.week_no desc, m.title;
end;
$$;

-- When the next weekly mission opens. Its title stays a secret until then.
create function public.next_mission()
returns table (week_no smallint, starts_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  return query
  select m.week_no, m.starts_on from private.missions m
  where m.kind = 'weekly' and private.mission_status(m) = 'scheduled'
  order by m.starts_on, m.week_no
  limit 1;
end;
$$;

-- Locks what a confirmation depends on and checks it. The pair comes from the
-- page, as in send_message: a page that was open while an admin changed the pair
-- must not confirm for the new one.
create function private.lock_mission(mission_id uuid, pair_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  mission private.missions;
begin
  if not private.in_pair(lock_mission.pair_id) then
    raise exception 'Not in this pair' using errcode = '42501';
  end if;
  -- One at a time in a pair, so taking a confirmation back cannot cross the
  -- partner's. Ending the pair waits for the same row.
  perform from private.pairs p where p.id = lock_mission.pair_id for update;
  if not private.is_open_pair(lock_mission.pair_id) then
    raise exception 'This pair has ended' using errcode = '55000';
  end if;
  -- save_mission and close_mission change this row.
  select * into mission from private.missions m where m.id = lock_mission.mission_id for share;
  if not found or private.mission_status(mission) <> 'open' then
    raise exception 'This mission is not open' using errcode = 'P0002';
  end if;
end;
$$;
revoke execute on function private.lock_mission(uuid, uuid) from public;

-- Always for the one who is signed in, never for the partner.
create function public.confirm_mission(mission_id uuid, pair_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_mission(confirm_mission.mission_id, confirm_mission.pair_id);
  insert into private.mission_confirmations (mission_id, pair_id, staff_id)
  values (confirm_mission.mission_id, confirm_mission.pair_id, private.my_staff_id())
  on conflict do nothing;
end;
$$;

-- For a wrong tap. Not once the partner has confirmed too, because that would
-- take their points.
create function public.unconfirm_mission(mission_id uuid, pair_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.lock_mission(unconfirm_mission.mission_id, unconfirm_mission.pair_id);
  if exists (
    select from private.mission_confirmations c
    where c.mission_id = unconfirm_mission.mission_id and c.pair_id = unconfirm_mission.pair_id
      and c.staff_id <> private.my_staff_id()
  ) then
    raise exception 'The partner has confirmed too' using errcode = '55006';
  end if;
  delete from private.mission_confirmations c
  where c.mission_id = unconfirm_mission.mission_id and c.pair_id = unconfirm_mission.pair_id
    and c.staff_id = private.my_staff_id();
end;
$$;

-- Now also counts the missions that are done, and their points.
create or replace function public.pair_impact(pair_id uuid)
returns table (messages integer, letters integer, missions integer, points integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  return query
  select (select count(*)::integer from private.messages m where m.pair_id = p.id), 0,
    s.missions, s.points
  from private.pairs p
  cross join lateral (
    select count(*)::integer as missions,
      coalesce(sum(pm.points + pm.streak_points), 0)::integer as points
    from private.pair_missions(p.id) pm where pm.done
  ) s
  where p.id = pair_impact.pair_id and p.ended_at is null;
end;
$$;

revoke execute on function public.my_missions(uuid) from public, anon;
revoke execute on function public.next_mission() from public, anon;
revoke execute on function public.confirm_mission(uuid, uuid) from public, anon;
revoke execute on function public.unconfirm_mission(uuid, uuid) from public, anon;
grant execute on function public.my_missions(uuid) to authenticated;
grant execute on function public.next_mission() to authenticated;
grant execute on function public.confirm_mission(uuid, uuid) to authenticated;
grant execute on function public.unconfirm_mission(uuid, uuid) to authenticated;

commit;
