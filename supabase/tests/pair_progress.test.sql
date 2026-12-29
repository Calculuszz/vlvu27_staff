begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;

-- Pair n is Staff n and n + 10. 20 has no pair and 21 is the Buddy–Budder admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 21) n;
insert into private.staff (id, student_id, nickname, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'P' || n, pg_temp.id(n) from generate_series(1, 21) n;
insert into private.staff_roles values (pg_temp.id(21), 'buddy_admin');
create temp table pair as
  select n, private.add_pair(pg_temp.id(n), pg_temp.id(n + 10)) as id from generate_series(1, 6) n;
-- All began two months ago, except pair 5, which began today.
update private.pairs p set started_at = now() - interval '60 days' from pair where pair.id = p.id and pair.n <> 5;

-- Weeks 1 to 3 are over, 4 is open and 5 is not. 6 is special, during week 2, and
-- 7 is a draft.
insert into private.missions (id, title, details, kind, week_no, starts_on, ends_on, published)
select pg_temp.id(m), 'Mission ' || m, 'x', kind, week, private.bangkok_today() + first, private.bangkok_today() + first + 6, published
from (values
  (1, 'weekly', 1, -24, true), (2, 'weekly', 2, -17, true), (3, 'weekly', 3, -10, true),
  (4, 'weekly', 4, -3, true), (5, 'weekly', 5, 4, true), (6, 'special', null, -15, true), (7, 'weekly', 7, -3, false)
) v (m, kind, week, first, published);

create function pg_temp.did(n integer, variadic missions integer[]) returns void language sql as $$
  insert into private.mission_confirmations (mission_id, pair_id, staff_id)
  select pg_temp.id(m), p.id, s from unnest(missions) m, pair p, unnest(array[pg_temp.id(n), pg_temp.id(n + 10)]) s
  where p.n = did.n;
$$;
select pg_temp.did(1, 1, 2, 3, 4), pg_temp.did(2, 1, 2, 4), pg_temp.did(4, 1, 6, 3), pg_temp.did(5, 4), pg_temp.did(6, 1, 2);
-- One of pair 3 confirmed week 1.
insert into private.mission_confirmations (mission_id, pair_id, staff_id)
select pg_temp.id(1), id, pg_temp.id(3) from pair where n = 3;
create temp table score as select n, private.pair_score(id) as score from pair;
create function pg_temp.pair(wanted integer) returns uuid language sql as $$ select id from pair where n = wanted $$;
grant select on pair, score to authenticated;
set local role authenticated;

-- Who may see it
select pg_temp.sign_in(20);
select throws_ok('select * from public.my_progress(pg_temp.pair(1))', '42501', null, 'nobody sees another pair');
select pg_temp.sign_in(21);
select throws_ok('select * from public.my_progress(pg_temp.pair(1))', '42501', null, 'not even an admin');
select pg_temp.sign_in(1);
select throws_ok('select * from public.my_progress(null)', '42501', null, 'and there is none without a pair');

-- The examples from HR
select results_eq(
  $$ select week_no::integer, is_open, done, points, total from public.my_progress(pg_temp.pair(1)) where kind = 'weekly' $$,
  $$ values (1, false, true, 10, 10), (2, false, true, 15, 25), (3, false, true, 15, 40), (4, true, true, 15, 55) $$,
  'four weeks in a row have 10, 25, 40 and 55'
);
select pg_temp.sign_in(12);
select results_eq(
  $$ select week_no::integer, done, points, total from public.my_progress(pg_temp.pair(2)) where kind = 'weekly' $$,
  $$ values (1, true, 10, 10), (2, true, 15, 25), (3, false, 0, 25), (4, true, 10, 35) $$,
  'without the third week it is 10, 25, 25 and 35, and both of the pair see it'
);

-- Everything else
select is_empty(
  $$ select * from public.my_progress(pg_temp.pair(2)) where week_no in (5, 7) $$, 'what has not opened and drafts are left out'
);
select pg_temp.sign_in(3);
select results_eq(
  $$ select distinct done, points, total from public.my_progress(pg_temp.pair(3)) $$, $$ values (false, 0, 0) $$,
  'one of the two is not enough'
);
select pg_temp.sign_in(4);
select results_eq(
  $$ select kind, points, total from public.my_progress(pg_temp.pair(4)) where done $$,
  $$ values ('weekly', 10, 10), ('special', 20, 30), ('weekly', 10, 40) $$,
  'a special mission has its own row, and its points count'
);
select pg_temp.sign_in(5);
select results_eq(
  $$ select week_no::integer, total from public.my_progress(pg_temp.pair(5)) $$, $$ values (4, 10) $$,
  'a new pair does not see the weeks before it'
);

-- The last total is the score
create function pg_temp.last_total(n integer) returns integer language sql as $$
  select pg_temp.sign_in(n);
  select total from (
    select total, row_number() over () as place from public.my_progress(pg_temp.pair(n))
  ) p order by place desc limit 1;
$$;
select results_eq(
  'select n, pg_temp.last_total(n) from generate_series(1, 6) n', 'select n, score from score order by n',
  'the last total is always the score'
);
reset role;
-- An admin moves the days of week 4 to before pair 5 began.
update private.missions set starts_on = starts_on - 5, ends_on = private.bangkok_today() - 1 where id = pg_temp.id(4);
set local role authenticated;
select is(pg_temp.last_total(5), 10, 'also when the days of a mission change after it is done');
reset role;
select private.close_pair(pg_temp.pair(6));
set local role authenticated;
select is(pg_temp.last_total(6), 25, 'and after the pair has ended');
reset role;
select ok(not has_function_privilege('anon', 'public.my_progress(uuid)', 'execute'), 'nobody sees it without signing in');

select * from finish();
rollback;
