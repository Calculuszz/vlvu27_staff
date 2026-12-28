begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;
-- The current pair of a buddy. Reads the tables, so it also works for a role
-- that cannot.
create function pg_temp.pair_of(n integer) returns uuid language sql security definer as $$
  select pair_id from private.pair_members where staff_id = pg_temp.id(n) and role = 'buddy' and active;
$$;

-- 1 to 4 are Staff, 5 was turned off, 6 is the Buddy–Budder admin, 7 is another
-- admin. The accounts have the same numbers.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 7) n;
insert into private.staff (id, student_id, nickname, department, user_id, active)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, 'Workshop', pg_temp.id(n), n <> 5
from generate_series(1, 7) n;
insert into private.staff_roles values
  (pg_temp.id(6), 'buddy_admin'), (pg_temp.id(7), 'care_admin'), (pg_temp.id(7), 'system_admin');

-- Only for Buddy–Budder admins
set local role authenticated;
select pg_temp.sign_in(1);
select throws_ok('select * from private.pairs', '42501', null, 'Staff cannot read the pairs');
select throws_ok('select * from private.pair_members', '42501', null, 'nor who is in them');
select throws_ok('select * from public.list_pairs()', '42501', null, 'nor ask for the list');
select throws_ok('select public.set_pair(pg_temp.id(1), pg_temp.id(2))', '42501', null, 'Staff cannot make a pair');
select throws_ok('select public.end_pair(pg_temp.id(1))', '42501', null, 'nor end one');
select throws_ok('select public.change_pair(pg_temp.id(1), pg_temp.id(1), pg_temp.id(2))', '42501', null, 'nor change one');
select throws_ok($$ select public.import_pairs('[]') $$, '42501', null, 'nor import them');
select throws_ok('select * from public.pair_impact(pg_temp.id(1))', '42501', null, 'nor see what a change does');
select pg_temp.sign_in(7);
select throws_ok('select * from public.list_pairs()', '42501', null, 'other admins cannot either');

-- Making pairs: 1 is the buddy of 2
select pg_temp.sign_in(6);
select lives_ok('select public.set_pair(pg_temp.id(1), pg_temp.id(2))', 'an admin makes a pair');
select results_eq(
  'select buddy_id, budder_id from public.list_pairs()', 'values (pg_temp.id(1), pg_temp.id(2))',
  'the pair is on the list'
);
select throws_ok('select public.set_pair(pg_temp.id(3), pg_temp.id(3))', '22023', null, 'nobody is paired with themselves');
select throws_ok('select public.set_pair(pg_temp.id(3), null)', '22023', null, 'a pair has two people');
select throws_ok('select public.set_pair(pg_temp.id(3), pg_temp.id(5))', 'P0002', null, 'someone who was turned off gets no pair');
select throws_ok('select public.set_pair(pg_temp.id(1), pg_temp.id(3))', '23505', null, 'nobody is a buddy twice');
select throws_ok('select public.set_pair(pg_temp.id(3), pg_temp.id(2))', '23505', null, 'nor a budder twice');
select is((select count(*)::int from public.list_pairs()), 1, 'nothing is left of a refused pair');
select lives_ok('select public.set_pair(pg_temp.id(2), pg_temp.id(3))', 'the budder of one pair is the buddy of the next');
reset role;

-- Asking for my own pair
select pg_temp.sign_in(1);
select is(private.my_pair_id('buddy'), pg_temp.pair_of(1), 'the buddy finds the pair');
select is(private.my_partner('buddy'), pg_temp.id(2), 'and the other person');
select is(private.my_pair_id('budder'), null, 'but has no pair as a budder');
select pg_temp.sign_in(2);
select is(private.my_partner('budder'), pg_temp.id(1), 'someone with two pairs finds one');
select is(private.my_partner('buddy'), pg_temp.id(3), 'and the other');
select pg_temp.sign_in(4);
select is(private.my_pair_id('buddy'), null, 'someone without a pair finds nothing');
select is(private.my_partner('budder'), null, 'and nobody');

-- Someone leaves, and comes back
update private.staff set active = false where id = pg_temp.id(2);
select pg_temp.sign_in(1);
select is(private.my_pair_id('buddy'), null, 'nothing can be sent to someone who left');
select pg_temp.sign_in(2);
select is(private.my_pair_id('budder'), null, 'nor by them');
update private.staff set active = true where id = pg_temp.id(2);
select pg_temp.sign_in(1);
select is(private.my_partner('buddy'), pg_temp.id(2), 'the pair is back when they are');

-- Changing a pair
create temp table old as select pg_temp.pair_of(1) as id;
grant select on old to authenticated;
select pg_temp.sign_in(6);
set local role authenticated;
select results_eq(
  'select * from public.pair_impact((select id from old))', 'values (0, 0, 0, 0)',
  'the admin sees what is in the pair'
);
select throws_ok(
  'select public.change_pair((select id from old), pg_temp.id(1), pg_temp.id(3))', '23505', null,
  'the new person must not be a budder yet'
);
select is(pg_temp.pair_of(1), (select id from old), 'and then the old pair does not end');
select throws_ok(
  'select public.change_pair((select id from old), pg_temp.id(4), pg_temp.id(3))', '22023', null,
  'only someone in the pair can stay'
);
select lives_ok(
  'select public.change_pair((select id from old), pg_temp.id(1), pg_temp.id(4))', 'the budder is changed'
);
select isnt(pg_temp.pair_of(1), (select id from old), 'the new pair is not the old one');
select is_empty(
  'select from public.list_pairs() where budder_id = pg_temp.id(2)', 'the one who was replaced is free again'
);
select throws_ok('select public.end_pair((select id from old))', '55000', null, 'a pair ends only once');
reset role;
select pg_temp.sign_in(4);
select isnt(private.my_pair_id('budder'), (select id from old), 'the new person does not get the old pair');
select is_empty(
  $$ select from private.pair_members where pair_id = (select id from old) and staff_id = pg_temp.id(4) $$,
  'and never was in it'
);

-- Many at once
select pg_temp.sign_in(6);
set local role authenticated;
select throws_ok(
  format('select public.import_pairs(%L)', json_build_array(
    json_build_object('buddy', pg_temp.id(6), 'budder', pg_temp.id(7)),
    json_build_object('buddy', pg_temp.id(7), 'budder', pg_temp.id(7))
  )), '22023', null, 'one wrong row refuses the whole file'
);
select is(pg_temp.pair_of(6), null, 'and nothing of it is saved');
select is(
  public.import_pairs(jsonb_build_array(
    jsonb_build_object('buddy', pg_temp.id(6), 'budder', pg_temp.id(7)),
    jsonb_build_object('buddy', pg_temp.id(7), 'budder', pg_temp.id(6))
  )), 2, 'a file with two pairs adds two'
);
reset role;

select * from finish();
rollback;
