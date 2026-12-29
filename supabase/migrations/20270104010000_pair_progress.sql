-- What a pair has done so far, week by week (B8).

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- One row for each mission that has begun, the earliest first. points is what the
-- pair got for it, with the streak, and total is what it had by then. The points
-- come from private.pair_missions(), like the score, so the last total is always
-- private.pair_score(). Weeks that closed before the pair began are left out, as in
-- my_missions(), and what has not opened yet stays a secret.
create function public.my_progress(pair_id uuid)
returns table (kind text, week_no smallint, is_open boolean, done boolean, points integer, total integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  since date;
begin
  if not private.in_pair(my_progress.pair_id) then
    raise exception 'Not in this pair' using errcode = '42501';
  end if;
  select private.bangkok_day(p.started_at) into since
  from private.pairs p where p.id = my_progress.pair_id;

  return query
  select m.kind, m.week_no, s.status = 'open', pm.done, got.points,
    (sum(got.points) over (order by m.starts_on, m.week_no, m.id))::integer
  from private.missions m
  join private.pair_missions(my_progress.pair_id) pm on pm.mission_id = m.id
  cross join lateral (select private.mission_status(m) as status) s
  cross join lateral (
    select case when pm.done then pm.points + pm.streak_points else 0 end as points
  ) got
  where s.status = 'open' or (s.status = 'closed' and m.ends_on >= since)
    -- An admin can change the days of a mission that is done. Its points stay.
    or pm.done
  order by m.starts_on, m.week_no, m.id;
end;
$$;

revoke execute on function public.my_progress(uuid) from public, anon;
grant execute on function public.my_progress(uuid) to authenticated;

commit;
