begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;

-- 1 is the buddy of 2, and 2 is the buddy of 3. 4 has no pair and 5 no Staff entry.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 5) n;
insert into private.staff (id, student_id, nickname, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Nick' || n, pg_temp.id(n) from generate_series(1, 4) n;
create temp table pair as
  select private.add_pair(pg_temp.id(1), pg_temp.id(2)) as a, private.add_pair(pg_temp.id(2), pg_temp.id(3)) as b;
grant select on pair to authenticated;

-- The days. 2027-01-06 is a Wednesday.
select results_eq(
  $$ select private.hint_opens_on('2027-01-06 12:00+07', n) from generate_series(1, 4) n $$,
  $$ values ('2027-01-06'::date), ('2027-01-11'), ('2027-01-18'), ('2027-01-25') $$,
  'the first comes with the pair, the others on the Mondays after it'
);
select is(private.hint_opens_on('2027-01-11 12:00+07', 2), '2027-01-18'::date, 'a pair made on a Monday waits a week for the second');
select is(private.hint_opens_on('2027-01-10 18:00+00', 1), '2027-01-11'::date, 'days are those in Bangkok');
insert into private.project (hints_from) values ('2027-01-18');
select results_eq(
  $$ select private.hint_opens_on('2027-01-06 12:00+07', n) from generate_series(1, 2) n $$,
  $$ values ('2027-01-18'::date), ('2027-01-25') $$, 'an earlier pair waits for the day the hints start'
);
select is(private.hint_opens_on('2027-02-03 12:00+07', 1), '2027-02-03'::date, 'a later one does not');
update private.project set hints_from = null;

-- Who can do what
set local role anon;
select throws_ok('select * from public.my_hints()', '42501', null, 'signed-out visitors read nothing');
select throws_ok('select * from public.partner_hints(null)', '42501', null, 'also not of a partner');
select throws_ok('select public.open_hint(null, 1)', '42501', null, 'nor open anything');
select throws_ok($$ select public.save_hints('{a,b,c,d}') $$, '42501', null, 'nor write');
set local role authenticated;
select pg_temp.sign_in(5);
select throws_ok($$ select public.save_hints('{a,b,c,d}') $$, '42501', null, 'nor does someone who is not on the Staff list');
select throws_ok('select public.open_hint((select a from pair), 1)', '42501', null, 'who cannot open one either');
select is_empty('select * from public.my_hints()', 'and has none');
select throws_ok('select * from private.hints', '42501', null, 'nobody reads the table directly');

-- Writing. The pairs started now, so only the first hint is out.
select pg_temp.sign_in(1);
select throws_ok($$ select public.save_hints('{a,b,c}') $$, '22023', null, 'there are four');
select throws_ok(
  $$ select public.save_hints(array['a', 'b', 'c', repeat('d', 201)]) $$, '22023', null, 'and none is too long'
);
select is((select count(body)::int from public.my_hints()), 0, 'what was refused saves nothing');
select lives_ok($$ select public.save_hints(array[' Library ', 'Umbrella', ' ', null]) $$, 'some may be empty');
select results_eq(
  'select number, body, sent from public.my_hints()',
  $$ values (1, 'Library', true), (2, 'Umbrella', false), (3, null, false), (4, null, false) $$,
  'the first is sent at once'
);
select throws_ok(
  $$ select public.save_hints(array['Canteen', 'Hat', null, null]) $$, '55000', null, 'and can no longer be changed'
);
select throws_ok($$ select public.save_hints(array[null, 'Hat', null, null]) $$, '55000', null, 'or taken back');
select is((select body from public.my_hints() where number = 2), 'Umbrella', 'then nothing is saved');
select lives_ok($$ select public.save_hints(array['Library', 'Hat', null, 'Last']) $$, 'the others still change');

-- Reading
select pg_temp.sign_in(2);
select results_eq(
  'select number, state, body from public.partner_hints((select a from pair))',
  $$ values (1, 'new', null::text), (2, 'locked', null), (3, 'locked', null), (4, 'locked', null) $$,
  'a closed envelope says nothing about what is inside'
);
select throws_ok('select public.open_hint((select a from pair), 2)', 'P0002', null, 'no hint opens before its day');
select is(public.open_hint((select a from pair), 1), 'Library', 'opening one returns it');
select results_eq(
  'select state, body from public.partner_hints((select a from pair)) where number = 1',
  $$ values ('read', 'Library') $$, 'and it stays open'
);
select is(
  (select state from public.partner_hints((select b from pair)) where number = 1), 'empty',
  'the other partner has not written one'
);
select pg_temp.sign_in(3);
select is_empty('select * from public.partner_hints((select a from pair))', 'nobody sees the hints of another pair');
select throws_ok('select public.open_hint((select a from pair), 1)', 'P0002', null, 'or opens them');

-- Two weeks later
reset role;
update private.pairs set started_at = started_at - interval '14 days';
set local role authenticated;
select pg_temp.sign_in(2);
select results_eq(
  'select number, state from public.partner_hints((select a from pair))',
  $$ values (1, 'read'), (2, 'new'), (3, 'empty'), (4, 'locked') $$, 'more have come out'
);
select pg_temp.sign_in(1);
select lives_ok($$ select public.save_hints(array['Library', 'Hat', 'Late', 'Last']) $$, 'an empty one can still be written on its day');

-- The reveal, and the end of a pair
reset role;
update private.project set reveal_at = now();
set local role authenticated;
select pg_temp.sign_in(2);
select is(
  (select state from public.partner_hints((select a from pair)) where number = 4), 'new', 'after the reveal nothing is locked'
);
reset role;
select private.close_pair((select a from pair));
set local role authenticated;
select is_empty('select * from public.partner_hints((select a from pair))', 'a pair that ended shows no hints');
select pg_temp.sign_in(1);
select is(
  (select sent from public.my_hints() where number = 1), false, 'and for the next partner every hint can change'
);

select * from finish();
rollback;
