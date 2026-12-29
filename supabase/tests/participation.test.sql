begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;

-- Pair 1 is Staff 1 and 2, pair 2 is 3 and 4, and so on up to pair 5. 4 has
-- never signed in. 21 is the Buddy–Budder admin, 22 the Mental Health admin and
-- 23 the main system admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 23) n;
insert into private.staff (id, student_id, nickname, department, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'P' || n, case when n = 1 then 'Merch' else 'Workshop' end,
  case when n <> 4 then pg_temp.id(n) end
from generate_series(1, 23) n;
insert into private.staff_roles values
  (pg_temp.id(21), 'buddy_admin'), (pg_temp.id(22), 'care_admin'), (pg_temp.id(23), 'system_admin');
create temp table pair as
  select n, private.add_pair(pg_temp.id(2 * n - 1), pg_temp.id(2 * n)) as id from generate_series(1, 5) n;
-- Pairs 1 to 3 began a month ago, 4 today, and 5 is over.
update private.pairs p set started_at = now() - interval '30 days' + pair.n * interval '1 minute'
from pair where pair.id = p.id and pair.n <= 3;
select private.close_pair((select id from pair where n = 5));

-- Weeks 1 and 2 are over, 3 is open and 4 is not. 5 is special, 6 is a draft.
insert into private.missions (id, title, details, kind, week_no, starts_on, ends_on, published)
select pg_temp.id(m), 'Mission ' || m, 'x', kind, week, private.bangkok_today() + first, private.bangkok_today() + last, published
from (values
  (1, 'weekly', 1, -20, -14, true), (2, 'weekly', 2, -13, -7, true), (3, 'weekly', 3, -6, 0, true),
  (4, 'weekly', 4, 1, 7, true), (5, 'special', null, -20, -7, true), (6, 'weekly', 6, -6, 0, false)
) v (m, kind, week, first, last, published);
-- Pair 1 has done weeks 1 and 2 and the special one. One of pair 2 confirmed week
-- 3. Pair 5 had done week 1 before it ended.
insert into private.mission_confirmations (mission_id, pair_id, staff_id, confirmed_at)
select pg_temp.id(m), p.id, pg_temp.id(s), now() - interval '20 days'
from (values (1, 1, 1), (1, 1, 2), (2, 1, 1), (2, 1, 2), (5, 1, 1), (5, 1, 2), (3, 2, 3), (1, 5, 9), (1, 5, 10)) v (m, n, s)
join pair p on p.n = v.n;
insert into private.messages (id, pair_id, sender_id, body, sent_at)
select pg_temp.id(1), id, pg_temp.id(1), 'a secret', now() - interval '15 days' from pair where n = 1;
insert into private.letters (id, pair_id, sender_id, signed_as, body, sent_at)
select pg_temp.id(1), id, pg_temp.id(5), 'x', 'a secret', now() - interval '13 days' from pair where n = 3;

-- 1 signed in ten days ago and still used the app three days ago. 2 came once.
update auth.users set last_sign_in_at = now() - interval '10 days' where id in (pg_temp.id(1), pg_temp.id(2));
insert into auth.sessions (id, user_id, created_at, refreshed_at)
values (pg_temp.id(1), pg_temp.id(1), now() - interval '10 days', (now() - interval '3 days') at time zone 'UTC');

grant select on pair to authenticated;
create temp view shown as
  select p.n, r.* from public.pair_participation() r join pair p on p.id = r.id;
grant select on shown to authenticated;
set local role authenticated;

-- Who may see it
select pg_temp.sign_in(1);
select throws_ok('select * from public.pair_participation()', '42501', null, 'Staff cannot see the pairs');
select throws_ok('select * from public.week_participation()', '42501', null, 'or the weeks');
select throws_ok('select * from public.export_participation()', '42501', null, 'or take the file');
select pg_temp.sign_in(22);
select throws_ok('select * from public.pair_participation()', '42501', null, 'a Mental Health admin cannot see the pairs');
select throws_ok('select * from public.week_participation()', '42501', null, 'or the weeks');
select throws_ok('select * from public.export_participation()', '42501', null, 'or take the file');
select pg_temp.sign_in(23);
select throws_ok('select * from public.export_participation()', '42501', null, 'the main system admin cannot take it either');
select throws_ok('select * from private.exports', '42501', null, 'nobody reads the record through the API');
reset role;
select is_empty('select * from private.exports', 'who was refused is not in the record');
set local role authenticated;
select pg_temp.sign_in(21);

-- The pairs
select results_eq(
  'select n, buddy, budder, buddy_department from shown order by n',
  $$ values (1, 'P1', 'P2', 'Merch'), (2, 'P3', 'P4', 'Workshop'), (3, 'P5', 'P6', 'Workshop'), (4, 'P7', 'P8', 'Workshop') $$,
  'every pair that has not ended'
);
select results_eq(
  'select n, missions_done, missions_total, last_week::integer from shown order by n',
  $$ values (1, 3, 4, 2), (2, 0, 4, null), (3, 0, 4, null), (4, 0, 1, null) $$,
  'a new pair does not count what closed before it began, and nobody counts drafts or what comes next'
);
select results_eq(
  'select n, score from shown order by n', $$ values (1, 45), (2, 0), (3, 0), (4, 0) $$, 'the score has the streak in it'
);
select is((select budder_state from shown where n = 2), 'waiting', 'someone has not signed in yet');
select is((select buddy_state from shown where n = 2), 'joined', 'and the other one has');
select results_eq(
  'select n, has_talked from shown order by n', $$ values (1, true), (2, false), (3, false), (4, false) $$,
  'whether there is a chat'
);
select results_eq(
  'select n, is_quiet from shown order by n', $$ values (1, true), (2, true), (3, false), (4, false) $$,
  'a letter counts as a sign of life, and a new pair is not quiet yet'
);
select is(
  (select last_visit from shown where n = 1), ((now() - interval '3 days') at time zone 'Asia/Bangkok')::date,
  'a visit counts without signing in again'
);
select is((select last_visit from shown where n = 3), null, 'and is empty when it is not known');

-- The same as what Staff see
select pg_temp.sign_in(1);
select results_eq(
  $$ select count(*) filter (where done), count(*) from public.my_missions((select id from pair where n = 1)) $$,
  $$ values (3::bigint, 4::bigint) $$, 'the numbers are those on the missions page'
);
select pg_temp.sign_in(21);

-- The weeks
select results_eq(
  'select week_no::integer, is_open, pairs from public.week_participation()',
  $$ values (1, false, 1), (2, false, 1), (3, true, 0) $$,
  'the weeks that have begun, without pairs that have ended or are half done'
);

-- The file
select results_eq(
  'select buddy, signed_in, missions_done, missions_total, score, last_week::integer, has_talked from public.export_participation() limit 2',
  $$ values ('P1', 2, 3, 4, 45, 2, true), ('P3', 1, 0, 4, 0, null, false) $$, 'the file has the same numbers'
);
select is(
  (select array_agg(key order by key) from (select jsonb_object_keys(to_jsonb(e)) as key from public.export_participation() e limit 10) k),
  array['budder', 'budder_department', 'buddy', 'buddy_department', 'has_talked', 'last_week', 'missions_done',
    'missions_total', 'score', 'signed_in'],
  'and no ID, no last visit and nothing from Mental Health'
);
reset role;
select results_eq(
  'select distinct what, staff_id from private.exports', $$ values ('participation', pg_temp.id(21)) $$,
  'who took it is in the record'
);
select is((select count(*)::integer from private.exports), 2, 'every time');

select * from finish();
rollback;
