-- Who is paired with whom (B10). The chat, the letters, the missions and the
-- scores all ask here.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

create table private.pairs (
  id uuid primary key default gen_random_uuid(),
  -- Not now(), which is the same for every pair of an import.
  started_at timestamptz not null default clock_timestamp(),
  -- Empty while the two are still a pair.
  ended_at timestamptz check (ended_at >= started_at)
);

-- Everyone can be in two pairs at once: in one as the buddy, in the other as the
-- budder. The members of a pair never change, because someone new would then read
-- what the person before them wrote. A change ends the pair and starts another.
create table private.pair_members (
  pair_id uuid not null references private.pairs (id) on delete cascade,
  staff_id uuid not null references private.staff (id),
  role text not null check (role in ('buddy', 'budder')),
  -- The same as pairs.ended_at being empty. An index cannot look at another table.
  active boolean not null default true,
  primary key (pair_id, staff_id),
  unique (pair_id, role)
);
create unique index pair_members_active_idx
  on private.pair_members (staff_id, role) where active;

-- No policies on purpose: both tables are reachable only through functions.
alter table private.pairs enable row level security;
alter table private.pair_members enable row level security;

-- The pair in which the signed-in person has this role, or null. Also null when
-- the other person was turned off, so nothing can be sent to someone who left. It
-- comes back when they are turned on again. To read what is already there, look
-- for the person in pair_members instead.
create function private.my_pair_id(my_role text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select me.pair_id
  from private.pair_members me
  join private.pair_members other on other.pair_id = me.pair_id and other.staff_id <> me.staff_id
  join private.staff s on s.id = other.staff_id and s.active
  where me.staff_id = private.my_staff_id() and me.role = my_pair_id.my_role and me.active;
$$;
revoke execute on function private.my_pair_id(text) from public;

-- The other person in that pair. Never send this ID to the browser: until the
-- reveal it would tell who the partner is.
create function private.my_partner(my_role text)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.staff_id
  from private.pair_members m
  where m.pair_id = private.my_pair_id(my_partner.my_role)
    and m.staff_id <> private.my_staff_id();
$$;
revoke execute on function private.my_partner(text) from public;

create function private.check_pair_keeper()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Only Buddy–Budder admins can see pairs' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.check_pair_keeper() from public;

-- The unique index refuses a second pair with the same role, also when two
-- admins press the button at the same time.
create function private.add_pair(buddy uuid, budder uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  added uuid;
begin
  if add_pair.buddy is null or add_pair.budder is null or add_pair.buddy = add_pair.budder then
    raise exception 'A pair needs two people' using errcode = '22023';
  end if;
  if (
    select count(*) from private.staff s
    where s.id in (add_pair.buddy, add_pair.budder) and s.active
  ) < 2 then
    raise exception 'No such active person' using errcode = 'P0002';
  end if;
  insert into private.pairs default values returning id into added;
  insert into private.pair_members (pair_id, staff_id, role)
  values (added, add_pair.buddy, 'buddy'), (added, add_pair.budder, 'budder');
  return added;
end;
$$;
revoke execute on function private.add_pair(uuid, uuid) from public;

create function private.close_pair(pair_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update private.pairs p set ended_at = clock_timestamp()
  where p.id = close_pair.pair_id and p.ended_at is null;
  if not found then
    raise exception 'This pair has already ended' using errcode = '55000';
  end if;
  update private.pair_members m set active = false where m.pair_id = close_pair.pair_id;
end;
$$;
revoke execute on function private.close_pair(uuid) from public;

create function public.set_pair(buddy uuid, budder uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  perform private.add_pair(set_pair.buddy, set_pair.budder);
end;
$$;

create function public.end_pair(pair_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  perform private.close_pair(end_pair.pair_id);
end;
$$;

-- Ends a pair and gives the one who stays someone new, in the same role as
-- before. If the new pair is refused, the old one does not end either.
create function public.change_pair(pair_id uuid, stays uuid, joins uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  kept_role text;
begin
  perform private.check_pair_keeper();
  select m.role into kept_role from private.pair_members m
  where m.pair_id = change_pair.pair_id and m.staff_id = change_pair.stays;
  if not found then
    raise exception 'This person is not in the pair' using errcode = '22023';
  end if;
  perform private.close_pair(change_pair.pair_id);
  if kept_role = 'buddy' then
    perform private.add_pair(change_pair.stays, change_pair.joins);
  else
    perform private.add_pair(change_pair.joins, change_pair.stays);
  end if;
end;
$$;

-- All or nothing. Takes [{"buddy": "<staff id>", "budder": "<staff id>"}] and
-- returns how many pairs were added.
create function public.import_pairs(rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  added integer;
begin
  perform private.check_pair_keeper();
  select count(private.add_pair(r.buddy, r.budder)) into added
  from jsonb_to_recordset(import_pairs.rows) as r (buddy uuid, budder uuid);
  return added;
end;
$$;

-- The pairs that have not ended, oldest first. The names are in list_staff().
create function public.list_pairs()
returns table (id uuid, buddy_id uuid, budder_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  return query
  select p.id, a.staff_id, b.staff_id
  from private.pairs p
  join private.pair_members a on a.pair_id = p.id and a.role = 'buddy'
  join private.pair_members b on b.pair_id = p.id and b.role = 'budder'
  where p.ended_at is null
  order by p.started_at, p.id;
end;
$$;

-- What a change would leave behind, only as numbers. Nothing can be counted yet:
-- the card that adds messages, letters or missions also counts them here.
create function public.pair_impact(pair_id uuid)
returns table (messages integer, letters integer, missions integer, points integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  return query
  select 0, 0, 0, 0 from private.pairs p where p.id = pair_impact.pair_id and p.ended_at is null;
end;
$$;

revoke execute on function public.set_pair(uuid, uuid) from public, anon;
revoke execute on function public.end_pair(uuid) from public, anon;
revoke execute on function public.change_pair(uuid, uuid, uuid) from public, anon;
revoke execute on function public.import_pairs(jsonb) from public, anon;
revoke execute on function public.list_pairs() from public, anon;
revoke execute on function public.pair_impact(uuid) from public, anon;
grant execute on function public.set_pair(uuid, uuid) to authenticated;
grant execute on function public.end_pair(uuid) to authenticated;
grant execute on function public.change_pair(uuid, uuid, uuid) to authenticated;
grant execute on function public.import_pairs(jsonb) to authenticated;
grant execute on function public.list_pairs() to authenticated;
grant execute on function public.pair_impact(uuid) to authenticated;

commit;
