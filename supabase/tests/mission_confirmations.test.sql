begin;
create extension if not exists pgtap with schema extensions;
select plan(48);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;
-- Days from today in Thailand.
create function pg_temp.day(n integer) returns date language sql as $$
  select (now() at time zone 'Asia/Bangkok')::date + n;
$$;

-- 1 is the buddy of 2, and 2 is the buddy of 3. 4 has no pair and 5 no Staff
-- entry. 6 is the Buddy–Budder admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 6) n;
insert into private.staff (id, student_id, nickname, department, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, 'Workshop', pg_temp.id(n)
from generate_series(1, 6) n where n <> 5;
insert into private.staff_roles values (pg_temp.id(6), 'buddy_admin');
create temp table pair as
  select private.add_pair(pg_temp.id(1), pg_temp.id(2)) as a, private.add_pair(pg_temp.id(2), pg_temp.id(3)) as b;
update private.pairs set started_at = now() - interval '20 days';
-- Mission n has the ID n.
insert into private.missions (id, title, details, kind, week_no, starts_on, ends_on, published) values
  (pg_temp.id(1), 'Week 1', 'x', 'weekly', 1, pg_temp.day(-14), pg_temp.day(-8), true),
  (pg_temp.id(2), 'Week 2', 'x', 'weekly', 2, pg_temp.day(-7), pg_temp.day(-1), true),
  (pg_temp.id(3), 'Week 3', 'x', 'weekly', 3, pg_temp.day(-6), pg_temp.day(0), true),
  (pg_temp.id(4), 'Week 4', 'x', 'weekly', 4, pg_temp.day(1), pg_temp.day(7), true),
  (pg_temp.id(5), 'Draft', 'x', 'weekly', 5, pg_temp.day(0), pg_temp.day(1), false),
  (pg_temp.id(6), 'Special', 'x', 'special', null, pg_temp.day(0), pg_temp.day(1), true),
  (pg_temp.id(7), 'Long ago', 'x', 'special', null, pg_temp.day(-40), pg_temp.day(-30), true);

-- What the signed-in person sees of a mission: me, partner, done.
create function pg_temp.seen(pair_id uuid, n integer) returns text language sql as $$
  select concat_ws(' ', case when confirmed_by_me then 'me' end, case when confirmed_by_partner then 'partner' end,
    case when done then 'done' end)
  from public.my_missions(pair_id) where id = pg_temp.id(n);
$$;
create function pg_temp.confirm(n integer) returns void language sql as $$
  select public.confirm_mission(pg_temp.id(n), (select a from pair));
$$;
create function pg_temp.unconfirm(n integer) returns void language sql as $$
  select public.unconfirm_mission(pg_temp.id(n), (select a from pair));
$$;
grant select on pair to authenticated;
set local role authenticated;

-- What Staff see
select pg_temp.sign_in(1);
select results_eq(
  'select title, status from public.my_missions((select a from pair))',
  $$ values ('Week 3', 'open'), ('Special', 'open'), ('Week 2', 'closed'), ('Week 1', 'closed') $$,
  'open missions, the first to close first, then those that closed since the pair began'
);
select results_eq(
  'select week_no::integer, starts_on from public.next_mission()', 'values (4, pg_temp.day(1))',
  'and when the next one opens'
);
select results_eq(
  'select points, streak_points from public.my_missions((select a from pair)) where status = ''open''',
  'values (10, 0), (20, 0)', 'with the points that each gives'
);
select throws_ok('select * from private.mission_confirmations', '42501', null, 'nobody reads the confirmations directly');
select throws_ok(
  $$ insert into private.mission_confirmations values (pg_temp.id(3), (select a from pair), pg_temp.id(2)) $$, '42501', null,
  'or confirms for the partner'
);

-- One confirms
select lives_ok('select pg_temp.confirm(3)', 'one confirms');
select is(pg_temp.seen((select a from pair), 3), 'me', 'which is not enough');
select lives_ok('select pg_temp.confirm(3)', 'confirming again changes nothing');
select is(pg_temp.seen((select a from pair), 3), 'me', 'and does not count for two');
select pg_temp.sign_in(2);
select is(pg_temp.seen((select a from pair), 3), 'partner', 'the partner sees it');
select is(pg_temp.seen((select b from pair), 3), '', 'but not in their other pair');

-- Taking it back
select lives_ok('select pg_temp.unconfirm(6)', 'taking back nothing does nothing');
select pg_temp.sign_in(1);
select lives_ok('select pg_temp.unconfirm(3)', 'a wrong tap can be taken back');
select is(pg_temp.seen((select a from pair), 3), '', 'and is gone');
select pg_temp.confirm(3);

-- Both confirm
select pg_temp.sign_in(2);
select throws_ok('select pg_temp.unconfirm(3)', '55006', null, 'the partner cannot take it back');
select lives_ok('select pg_temp.confirm(3)', 'the other confirms');
select is(pg_temp.seen((select a from pair), 3), 'me partner done', 'and it is done');
select throws_ok('select pg_temp.unconfirm(3)', '55006', null, 'after that nobody can take it back');
select pg_temp.sign_in(1);
select is(pg_temp.seen((select a from pair), 3), 'me partner done', 'it is done for both');
select throws_ok('select pg_temp.unconfirm(3)', '55006', null, 'and stays so');
select pg_temp.sign_in(3);
select is(pg_temp.seen((select b from pair), 3), '', 'the other pair still has to do it');

-- What is not open
select pg_temp.sign_in(1);
select throws_ok('select pg_temp.confirm(2)', 'P0002', null, 'a mission that closed yesterday is too late');
select throws_ok('select pg_temp.unconfirm(2)', 'P0002', null, 'also for taking back');
select throws_ok('select pg_temp.confirm(4)', 'P0002', null, 'one that opens tomorrow is too early');
select throws_ok('select pg_temp.confirm(5)', 'P0002', null, 'a draft is not there');
select throws_ok('select pg_temp.confirm(9)', 'P0002', null, 'neither is one that does not exist');

-- Who has no say
select throws_ok(
  'select public.confirm_mission(pg_temp.id(3), (select b from pair))', '42501', null, 'someone else''s pair is refused'
);
select throws_ok('select * from public.my_missions((select b from pair))', '42501', null, 'and cannot be looked at');
select pg_temp.sign_in(4);
select results_eq(
  'select title, confirmed_by_me, confirmed_by_partner, done from public.my_missions()',
  $$ values ('Week 3', false, false, false), ('Special', false, false, false) $$,
  'someone without a pair sees what is open'
);
select throws_ok('select public.confirm_mission(pg_temp.id(3), null)', '42501', null, 'but cannot confirm it');
select pg_temp.sign_in(5);
select throws_ok('select * from public.my_missions()', '42501', null, 'someone who is not on the Staff list sees nothing');
select throws_ok('select * from public.next_mission()', '42501', null, 'not even what comes next');

-- What the admin sees
select pg_temp.sign_in(6);
select results_eq(
  'select title from public.list_missions_admin() where confirmed', $$ values ('Week 3') $$, 'a confirmed mission is locked'
);
select throws_ok(
  $$ select public.save_mission(pg_temp.id(3), 'Week 3', 'x', 'weekly', 8, pg_temp.day(-6), pg_temp.day(0), true) $$, '55000', null,
  'so its week cannot change'
);

-- Points
reset role;
insert into private.mission_confirmations (mission_id, pair_id, staff_id)
select pg_temp.id(n), (select a from pair), pg_temp.id(who) from (values (2, 1), (2, 2), (6, 1)) as c (n, who);
set local role authenticated;
select results_eq(
  'select missions, points from public.pair_impact((select a from pair))', 'values (2, 25)',
  'two weeks in a row give 25, and one confirmation nothing'
);
select results_eq(
  'select missions, points from public.pair_impact((select b from pair))', 'values (0, 0)', 'the other pair has none'
);
select pg_temp.sign_in(1);
select results_eq(
  'select id, points, streak_points from public.my_missions((select a from pair)) where done',
  'values (pg_temp.id(3), 10, 5), (pg_temp.id(2), 10, 0)', 'the second week says so'
);
select lives_ok('select pg_temp.unconfirm(6)', 'the special one can still be taken back');
select pg_temp.confirm(6);
select pg_temp.sign_in(2);
select pg_temp.confirm(6);
select pg_temp.sign_in(6);
select results_eq(
  'select missions, points from public.pair_impact((select a from pair))', 'values (3, 45)',
  'a special mission gives 20 and does not touch the streak'
);

-- Someone leaves, or gets a new partner
reset role;
update private.staff set active = false where id = pg_temp.id(3);
set local role authenticated;
select pg_temp.sign_in(2);
select throws_ok(
  'select public.confirm_mission(pg_temp.id(3), (select b from pair))', '55000', null, 'nobody confirms with someone who left'
);
reset role;
create temp table old as select a as id from pair;
select private.close_pair((select a from pair));
update pair set a = private.add_pair(pg_temp.id(1), pg_temp.id(4));
grant select on old to authenticated;
set local role authenticated;
select pg_temp.sign_in(1);
select is(pg_temp.seen((select a from pair), 3), '', 'a new pair starts without what the old one did');
select is((select count(*)::integer from public.my_missions((select a from pair)) where status = 'closed'), 0,
  'or missions from before it');
select is(pg_temp.seen((select id from old), 3), 'me partner done', 'the old pair keeps it');
select throws_ok(
  'select public.confirm_mission(pg_temp.id(6), (select id from old))', '55000', null, 'but can confirm nothing more'
);
select lives_ok('select pg_temp.confirm(3)', 'the new pair can do the same mission');
select pg_temp.sign_in(4);
select is(pg_temp.seen((select a from pair), 3), 'partner', 'together');
select pg_temp.confirm(3);
select is(pg_temp.seen((select a from pair), 3), 'me partner done', 'from the beginning');

-- The last day ends at midnight in Thailand, which is 17:00 in UTC
reset role;
select results_eq(
  $$ select private.bangkok_day('2027-01-17 16:59:59+00'), private.bangkok_day('2027-01-17 17:00:00+00') $$,
  $$ values ('2027-01-17'::date, '2027-01-18'::date) $$, 'the last day counts until midnight in Thailand'
);

select * from finish();
rollback;
