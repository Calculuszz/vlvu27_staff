-- The scores of the pairs and the weekly ranking (B6).

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Counted from the confirmations every time, so it can never disagree with them.
-- What each mission gives is decided in private.pair_missions().
create function private.pair_score(pair_id uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(sum(pm.points + pm.streak_points), 0)::integer
  from private.pair_missions(pair_score.pair_id) pm where pm.done;
$$;
revoke execute on function private.pair_score(uuid) from public;

-- The ranking is announced at the regular meeting, so it has to stand still until
-- the next one. Every row of one publication has the same published_at.
create table private.leaderboard_snapshots (
  published_at timestamptz not null default now(),
  pair_id uuid not null references private.pairs (id) on delete cascade,
  score integer not null check (score > 0),
  rank integer not null check (rank > 0),
  primary key (published_at, pair_id)
);
create index leaderboard_snapshots_pair_idx on private.leaderboard_snapshots (pair_id);

-- No policies on purpose: the table is reachable only through functions.
alter table private.leaderboard_snapshots enable row level security;

-- As it stands now. The same score gives the same rank: 1, 2, 2, 4. Pairs that
-- have ended or have no points are left out.
create function private.current_ranking()
returns table (pair_id uuid, score integer, rank integer)
language sql
stable
set search_path = ''
as $$
  select s.id, s.score, (rank() over (order by s.score desc))::integer
  from (
    select p.id, private.pair_score(p.id) as score
    from private.pairs p where p.ended_at is null
  ) s
  where s.score > 0;
$$;
revoke execute on function private.current_ranking() from public;

-- What publishing now would show. Aliases only, as Staff would see it.
create function public.preview_leaderboard()
returns table (rank integer, buddy_alias text, budder_alias text, score integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  return query
  select r.rank, private.alias_of(a.staff_id), private.alias_of(b.staff_id), r.score
  from private.current_ranking() r
  join private.pair_members a on a.pair_id = r.pair_id and a.role = 'buddy'
  join private.pair_members b on b.pair_id = r.pair_id and b.role = 'budder'
  order by 1, 2, 3;
end;
$$;

-- An admin presses this after the meeting. There is no schedule, because the day
-- of the meeting can move. Older rankings are kept.
create function public.publish_leaderboard()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  insert into private.leaderboard_snapshots (pair_id, score, rank)
  select r.pair_id, r.score, r.rank from private.current_ranking() r;
  -- Without rows Staff would keep seeing the ranking before this one.
  if not found then
    raise exception 'No pair has points yet' using errcode = '55000';
  end if;
end;
$$;

-- The latest published ranking: the first ten, everyone who shares the tenth
-- place, and the pairs of the signed-in person wherever they are. my_role is what
-- that person is in the pair, and null for all others. Never returns who a pair
-- is: no pair ID, no Staff ID and no department.
create function public.leaderboard()
returns table (
  published_at timestamptz, rank integer, buddy_alias text, budder_alias text,
  score integer, my_role text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
begin
  if me is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  return query
  select l.published_at, l.rank, private.alias_of(a.staff_id), private.alias_of(b.staff_id), l.score,
    case me when a.staff_id then 'buddy' when b.staff_id then 'budder' end
  from private.leaderboard_snapshots l
  -- A pair that ended since is gone at once. The ranks of the others stay.
  join private.pairs p on p.id = l.pair_id and p.ended_at is null
  join private.pair_members a on a.pair_id = l.pair_id and a.role = 'buddy'
  join private.pair_members b on b.pair_id = l.pair_id and b.role = 'budder'
  where l.published_at = (select max(s.published_at) from private.leaderboard_snapshots s)
    and (l.rank <= 10 or me in (a.staff_id, b.staff_id))
  -- Among equals the visitor's own pairs come first.
  order by l.rank, me in (a.staff_id, b.staff_id) desc, 3, 4;
end;
$$;

revoke execute on function public.preview_leaderboard() from public, anon;
revoke execute on function public.publish_leaderboard() from public, anon;
revoke execute on function public.leaderboard() from public, anon;
grant execute on function public.preview_leaderboard() to authenticated;
grant execute on function public.publish_leaderboard() to authenticated;
grant execute on function public.leaderboard() to authenticated;

commit;
