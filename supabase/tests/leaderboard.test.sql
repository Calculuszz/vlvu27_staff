begin;
create extension if not exists pgtap with schema extensions;
select plan(23);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;

-- Pair n is Staff n, the buddy "a<n>", and Staff n + 20, the budder "b<n>".
-- 41 is the Buddy–Budder admin, 42 has no pair and 43 is not on the Staff list.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 43) n;
insert into private.staff (id, student_id, nickname, department, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, 'Workshop', pg_temp.id(n)
from generate_series(1, 42) n;
insert into private.staff_roles values (pg_temp.id(41), 'buddy_admin');
insert into private.buddy_profiles (staff_id, alias)
select pg_temp.id(n), case when n <= 20 then 'a' || lpad(n::text, 2, '0') else 'b' || lpad((n - 20)::text, 2, '0') end
from generate_series(1, 40) n;
create temp table pair as
  select n, private.add_pair(pg_temp.id(n), pg_temp.id(n + 20)) as id from generate_series(1, 14) n;

-- Special missions, 20 points each.
insert into private.missions (id, title, details, kind, starts_on, ends_on, published)
select pg_temp.id(m), 'Special ' || m, 'x', 'special', '2027-01-04', '2027-01-10', true from generate_series(1, 12) m;
create function pg_temp.does(n integer, first integer, last integer) returns void language sql as $$
  insert into private.mission_confirmations (mission_id, pair_id, staff_id)
  select pg_temp.id(m), p.id, s
  from generate_series(first, last) m, pair p, unnest(array[pg_temp.id(does.n), pg_temp.id(does.n + 20)]) s
  where p.n = does.n;
$$;
grant select on pair to authenticated;
set local role authenticated;

-- Before the first time
select pg_temp.sign_in(1);
select is_empty('select * from public.leaderboard()', 'nothing before the first ranking');
select pg_temp.sign_in(41);
select is_empty('select * from public.preview_leaderboard()', 'nobody has points, so there is nothing to preview');
select throws_ok('select public.publish_leaderboard()', '55000', null, 'or to publish');

-- Who may do what
select pg_temp.sign_in(1);
select throws_ok('select public.publish_leaderboard()', '42501', null, 'Staff cannot publish');
select throws_ok('select * from public.preview_leaderboard()', '42501', null, 'or look at what comes next');
select throws_ok('select * from private.leaderboard_snapshots', '42501', null, 'nobody reads the table directly');
select pg_temp.sign_in(43);
select throws_ok('select * from public.leaderboard()', '42501', null, 'someone who is not on the Staff list sees nothing');

-- Pair 1 has 11 missions, 2 and 3 have 10, 4 to 9 have 9 down to 4, 10 and 11
-- share the tenth place, 12 is after them, 13 has none and 14 has ended.
reset role;
select pg_temp.does(1, 1, 11), pg_temp.does(2, 1, 10), pg_temp.does(3, 1, 10);
select pg_temp.does(n, 1, 13 - n) from generate_series(4, 9) n;
select pg_temp.does(10, 1, 3), pg_temp.does(11, 1, 3), pg_temp.does(12, 1, 1), pg_temp.does(14, 1, 12);
select private.close_pair((select id from pair where n = 14));
set local role authenticated;
select pg_temp.sign_in(41);
select results_eq(
  'select rank, buddy_alias, budder_alias, score from public.preview_leaderboard() limit 4',
  $$ values (1, 'a01', 'b01', 220), (2, 'a02', 'b02', 200), (2, 'a03', 'b03', 200), (4, 'a04', 'b04', 180) $$,
  'the same score shares a rank, and the next one is skipped'
);
select is((select count(*)::integer from public.preview_leaderboard()), 12,
  'a pair without points and one that has ended are not ranked');
select pg_temp.sign_in(1);
select is_empty('select * from public.leaderboard()', 'a preview publishes nothing');
select pg_temp.sign_in(41);
select lives_ok('select public.publish_leaderboard()', 'the admin publishes');

-- What Staff see
select pg_temp.sign_in(42);
select results_eq(
  'select rank, buddy_alias from public.leaderboard()',
  $$ values (1, 'a01'), (2, 'a02'), (2, 'a03'), (4, 'a04'), (5, 'a05'), (6, 'a06'), (7, 'a07'), (8, 'a08'),
    (9, 'a09'), (10, 'a10'), (10, 'a11') $$,
  'the first ten, with everyone who shares the tenth place'
);
select is_empty('select * from public.leaderboard() where my_role is not null', 'none of them is theirs');
select pg_temp.sign_in(23);
select results_eq(
  'select rank, buddy_alias, my_role from public.leaderboard() limit 3',
  $$ values (1, 'a01', null), (2, 'a03', 'budder'), (2, 'a02', null) $$,
  'one''s own pair is marked and comes first among equals'
);
select pg_temp.sign_in(12);
select results_eq(
  'select rank, budder_alias, score, my_role from public.leaderboard() where my_role is not null',
  $$ values (12, 'b12', 20, 'buddy') $$, 'it is there after the tenth place too'
);
select is((select count(*)::integer from public.leaderboard()), 12, 'without the others from there');
select pg_temp.sign_in(13);
select is_empty('select * from public.leaderboard() where my_role is not null', 'a pair without points has no rank');
select is(
  (select array_agg(key order by key) from (select jsonb_object_keys(to_jsonb(l)) as key from public.leaderboard() l limit 6) k),
  array['budder_alias', 'buddy_alias', 'my_role', 'published_at', 'rank', 'score'],
  'nothing says who a pair really is'
);

-- Between two meetings
reset role;
-- now() stands still in this test.
update private.leaderboard_snapshots set published_at = published_at - interval '7 days';
select pg_temp.does(12, 2, 12);
set local role authenticated;
select pg_temp.sign_in(12);
select is((select rank from public.leaderboard() where my_role is not null), 12, 'new points do not move the ranking');
reset role;
select private.close_pair((select id from pair where n = 1));
set local role authenticated;
select results_eq(
  'select rank, buddy_alias from public.leaderboard() limit 1', $$ values (2, 'a02') $$,
  'a pair that ends is gone, and the others keep their rank'
);
select pg_temp.sign_in(41);
select lives_ok('select public.publish_leaderboard()', 'until the admin publishes again');
select pg_temp.sign_in(12);
select results_eq(
  'select rank, buddy_alias, score from public.leaderboard() limit 2',
  $$ values (1, 'a12', 240), (2, 'a02', 200) $$, 'only then the ranking changes'
);
reset role;
select is((select count(distinct published_at)::integer from private.leaderboard_snapshots), 2, 'the older one is kept');

select * from finish();
rollback;
