-- B11: Buddy–Budder admins add missions, set their dates and close them.

begin;

-- The limits are also in src/lib/missions/schema.ts, with a message for each.
create table private.missions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (title = btrim(title) and char_length(title) between 1 and 80),
  details text not null check (btrim(details) <> '' and char_length(details) <= 1000),
  kind text not null check (kind in ('weekly', 'special')),
  week_no smallint unique check (week_no between 1 and 99),
  -- Thai days. A mission is open on both of them.
  starts_on date not null,
  ends_on date not null,
  published boolean not null,
  check (ends_on >= starts_on),
  check ((kind = 'weekly') = (week_no is not null))
);

-- No policies on purpose: the table is reachable only through functions.
alter table private.missions enable row level security;

-- Staff may only see missions that are open or closed.
create function private.mission_status(mission private.missions)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when not mission.published then 'draft'
    when private.bangkok_today() < mission.starts_on then 'scheduled'
    when private.bangkok_today() > mission.ends_on then 'closed'
    else 'open'
  end;
$$;
revoke execute on function private.mission_status(private.missions) from public;

-- Whether anyone has confirmed the mission, which locks what the score depends
-- on. Nobody can confirm yet: VLV-116 adds mission_confirmations and replaces
-- this function with one that looks there. It then also has to lock the mission
-- with "for share" before adding a confirmation, as save_mission locks it too.
create function private.mission_is_confirmed(mission_id uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select false;
$$;
revoke execute on function private.mission_is_confirmed(uuid) from public;

create function private.check_buddy_admin()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.check_buddy_admin() from public;

-- What is open comes first, then what is next, and what has closed comes last.
create function public.list_missions_admin()
returns table (
  id uuid, title text, details text, kind text, week_no smallint,
  starts_on date, ends_on date, status text, confirmed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_buddy_admin();
  return query
  select m.id, m.title, m.details, m.kind, m.week_no, m.starts_on, m.ends_on, s.status,
    private.mission_is_confirmed(m.id)
  from private.missions m
  cross join lateral (select private.mission_status(m) as status) s
  order by array_position(array['open', 'scheduled', 'draft', 'closed'], s.status),
    case when s.status = 'closed' then m.starts_on end desc,
    m.starts_on, m.week_no, m.title;
end;
$$;

-- Adds a mission when there is no mission_id. Returns its ID.
create function public.save_mission(
  mission_id uuid, title text, details text, kind text, week_no integer,
  starts_on date, ends_on date, published boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  before private.missions;
  saved_id uuid;
begin
  perform private.check_buddy_admin();

  if save_mission.mission_id is null then
    insert into private.missions (title, details, kind, week_no, starts_on, ends_on, published)
    values (btrim(save_mission.title), btrim(save_mission.details), save_mission.kind,
      save_mission.week_no, save_mission.starts_on, save_mission.ends_on, save_mission.published)
    returning missions.id into saved_id;
    return saved_id;
  end if;

  select * into before from private.missions m where m.id = save_mission.mission_id for update;
  if not found then
    raise exception 'No such mission' using errcode = 'P0002';
  end if;
  -- Otherwise a score that was already given would change or disappear.
  if (before.kind, before.week_no::integer, before.published)
      is distinct from (save_mission.kind, save_mission.week_no, save_mission.published)
    and private.mission_is_confirmed(before.id) then
    raise exception 'Someone has confirmed this mission' using errcode = '55000';
  end if;

  update private.missions m
  set title = btrim(save_mission.title), details = btrim(save_mission.details),
    kind = save_mission.kind, week_no = save_mission.week_no,
    starts_on = save_mission.starts_on, ends_on = save_mission.ends_on,
    published = save_mission.published
  where m.id = before.id;
  return before.id;
end;
$$;

-- Closes an open mission at once, by making yesterday its last day. One that
-- started today then also starts yesterday, as it cannot end before it starts.
create function public.close_mission(mission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  yesterday constant date := private.bangkok_today() - 1;
begin
  perform private.check_buddy_admin();
  update private.missions m
  set starts_on = least(m.starts_on, yesterday), ends_on = yesterday
  where m.id = close_mission.mission_id and private.mission_status(m) = 'open';
  if not found then
    raise exception 'This mission is not open' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.list_missions_admin() from public, anon;
revoke execute on function public.save_mission(uuid, text, text, text, integer, date, date, boolean) from public, anon;
revoke execute on function public.close_mission(uuid) from public, anon;
grant execute on function public.list_missions_admin() to authenticated;
grant execute on function public.save_mission(uuid, text, text, text, integer, date, date, boolean) to authenticated;
grant execute on function public.close_mission(uuid) to authenticated;

commit;
