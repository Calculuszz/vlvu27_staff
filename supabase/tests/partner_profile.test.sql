begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;

-- 1 is the buddy of 2, and 2 is the buddy of 3, who has never come. 4 has no pair
-- and 5 no Staff entry.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 5) n;
insert into private.staff
  (id, student_id, full_name, nickname, department, faculty, major, year, favorite_foods, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Fullname' || n || ' Secret', 'Nick' || n, 'Workshop', 'Science', null, 2,
  'Tea, Rice', pg_temp.id(n)
from generate_series(1, 4) n;
insert into private.buddy_profiles (staff_id, alias, hint, expectation, birthday, photo)
values
  (pg_temp.id(1), 'Mango', 'Many cats', 'A friend', '2006-03-09', '\xffd8ff00'),
  (pg_temp.id(2), 'Papaya', null, null, null, null);
create temp table pair as
  select private.add_pair(pg_temp.id(1), pg_temp.id(2)) as a, private.add_pair(pg_temp.id(2), pg_temp.id(3)) as b;
grant select on pair to authenticated;

set local role authenticated;

-- Who has a partner to look at
select pg_temp.sign_in(2);
select results_eq(
  'select pair_id, my_role, state from public.my_partner_profiles()',
  $$ select b, 'buddy', 'not_joined' from pair union all select a, 'budder', 'ready' from pair $$,
  'someone with two pairs sees both partners, and which one has not come yet'
);
select pg_temp.sign_in(1);
select results_eq('select alias from public.my_partner_profiles()', $$ values ('Papaya') $$, 'someone with one sees one');
select pg_temp.sign_in(4);
select is_empty('select from public.my_partner_profiles()', 'someone without a pair sees nobody');
select pg_temp.sign_in(5);
select is_empty('select from public.my_partner_profiles()', 'nor does someone who is not on the Staff list');
set local role anon;
select throws_ok('select * from public.my_partner_profiles()', '42501', null, 'signed out: refused');
set local role authenticated;
select throws_ok('select * from private.partner_fields', '42501', null, 'nobody reads the settings directly');

-- Before the reveal
select pg_temp.sign_in(2);
select results_eq(
  $$ select alias, hint, favorite_foods from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values ('Mango', 'Many cats', 'Tea, Rice') $$, 'before the reveal: the alias, the hint and the foods'
);
select results_eq(
  $$ select locked from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values ('{department,faculty,full_name,major,nickname,photo,year}'::text[]) $$, 'the rest is said to be locked'
);
select is(
  (select num_nonnulls(department, faculty, year, major, photo, nickname, full_name, expectation, birthday, reveal_at)
   from public.my_partner_profiles() where my_role = 'budder'),
  0, 'and is not sent'
);
select is_empty(
  $$ select from public.my_partner_profiles() p where to_jsonb(p)::text ~ '00000000-0000-0000-0000-|65000000|Secret|Nick' $$,
  'nothing tells who the partner is'
);
select is(
  (select num_nonnulls(alias, hint, favorite_foods, department) + cardinality(locked)
   from public.my_partner_profiles() where my_role = 'buddy'),
  0, 'nothing is said about someone who has not come yet'
);

-- The date and the settings count at once
reset role;
insert into private.project (reveal_at) values (now() + interval '1 day');
set local role authenticated;
select results_eq(
  $$ select nickname, reveal_at from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values (null::text, now() + interval '1 day') $$, 'with a date ahead the name is still secret'
);
reset role;
update private.partner_fields set shown = 'always' where field in ('photo', 'faculty');
set local role authenticated;
select results_eq(
  $$ select faculty, photo, 'faculty' = any (locked), department from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values ('Science', encode('\xffd8ff00', 'base64'), false, null::text) $$, 'HR can open one before the reveal'
);
reset role;
update private.project set reveal_at = now();
set local role authenticated;
select results_eq(
  $$ select nickname, full_name, department, year::int, major, locked from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values ('Nick1', 'Fullname1 Secret', 'Workshop', 2, null::text, '{}'::text[]) $$,
  'on the day the names are there, and what is missing is not locked'
);
select results_eq(
  $$ select expectation, birthday from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values (null::text, null::text) $$, 'what HR has not decided on stays out'
);
select results_eq(
  $$ select state, alias, nickname from public.my_partner_profiles() where my_role = 'buddy' $$,
  $$ values ('ready', null::text, 'Nick3') $$, 'someone who never came is revealed too'
);
reset role;
update private.partner_fields set shown = 'after_reveal' where field in ('expectation', 'birthday');
set local role authenticated;
select results_eq(
  $$ select expectation, birthday from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values ('A friend', '03-09') $$, 'and once HR has, a birthday comes without its year'
);
reset role;
update private.project set reveal_at = null;
set local role authenticated;
select is(
  (select nickname from public.my_partner_profiles() where my_role = 'budder'), null, 'taking the date away hides the names again'
);

-- The pair is over. The same answer, whatever the reason was.
reset role;
update private.project set reveal_at = now();
update private.staff set active = false where id = pg_temp.id(1);
set local role authenticated;
select results_eq(
  $$ select state, num_nonnulls(alias, hint, favorite_foods, photo, department, nickname, full_name), locked
     from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values ('left', 0, '{}'::text[]) $$, 'someone turned off has left, and nothing about them is sent'
);
select pg_temp.sign_in(1);
select is_empty('select from public.my_partner_profiles()', 'and they see nobody');
reset role;
update private.staff set active = true where id = pg_temp.id(1);
select private.close_pair((select a from pair));
set local role authenticated;
select pg_temp.sign_in(2);
select results_eq(
  $$ select state, num_nonnulls(alias, nickname) from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values ('left', 0) $$, 'a pair that ended looks the same'
);
reset role;
select private.add_pair(pg_temp.id(4), pg_temp.id(2));
set local role authenticated;
select results_eq(
  $$ select state, nickname from public.my_partner_profiles() where my_role = 'budder' $$,
  $$ values ('ready', 'Nick4') $$, 'a new partner takes the place of the old one'
);
select pg_temp.sign_in(1);
select results_eq(
  'select state, nickname from public.my_partner_profiles()',
  $$ values ('left', null::text) $$, 'the old one does not see who that is'
);

-- The settings
reset role;
select is_empty(
  $$ select from private.partner_fields where field like '%name' or field = 'staff_id' $$, 'no setting can open the names early'
);
select throws_ok($$ update private.partner_fields set shown = 'sometimes' $$, '23514', null, 'a setting is one of three');

select * from finish();
rollback;
