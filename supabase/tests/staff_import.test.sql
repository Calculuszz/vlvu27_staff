begin;
create extension if not exists pgtap with schema extensions;
select plan(55);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;
create function pg_temp.statuses(rows jsonb) returns text language sql as $$
  select string_agg(status, ' ' order by number) from public.preview_staff_import(rows);
$$;
create function pg_temp.import(rows jsonb) returns text language sql as $$
  select added || ' added, ' || changed || ' changed' from public.import_staff(rows);
$$;
-- The columns that matter here, read as the owner.
create function pg_temp.person(login text) returns text language sql security definer as $$
  select concat_ws(' | ', coalesce(student_id, '-'), coalesce(email, '-'), coalesce(nickname, '-'),
    coalesce(department, '-'), coalesce(year::text, '-'), active, user_id is not null)
  from private.staff where login in (student_id, email);
$$;
create function pg_temp.people() returns integer language sql security definer as $$
  select count(*)::integer from private.staff;
$$;
create function pg_temp.save(person uuid, student_id text, email text, nickname text default 'Someone', department text default null)
returns text language sql as $$
  select format('select public.save_staff(%L, %L, %L, null, %L, %L, null, null, null, null)', person, student_id, email, nickname, department);
$$;
create function pg_temp.id_of(login text) returns uuid language sql security definer as $$
  select id from private.staff where login in (student_id, email);
$$;

-- 1 is a Buddy–Budder admin, 2 the main system admin, 3 Staff.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 3) n;
insert into private.staff (id, student_id, nickname, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, pg_temp.id(n) from generate_series(1, 3) n;
insert into private.staff_roles values (pg_temp.id(1), 'buddy_admin'), (pg_temp.id(2), 'system_admin');

create temporary table files (name text, rows jsonb);
grant select on files to authenticated;
insert into files values
  ('first', '[
    {"student_id":" 6500000011 ","email":"","nickname":"Ann","department":"Workshop","year":"2","full_name":"","faculty":"","major":""},
    {"student_id":"6500000012","nickname":"Ben","department":"Merch"},
    {"email":"Cat@Example.test","nickname":"Cat"}
  ]'),
  ('moved', '[
    {"student_id":"6500000011","nickname":"Ann","department":"Stage","year":"2"},
    {"student_id":"6500000012","nickname":"","department":""},
    {"email":"cat@example.test","nickname":"Cat"}
  ]'),
  ('one bad', '[
    {"student_id":"6500000013","nickname":"Dan"},
    {"student_id":"6500000014","nickname":"Eve","department":"Not a department"}
  ]');
create function pg_temp.file(wanted text) returns jsonb language sql as $$ select rows from files where name = wanted $$;

-- Who may
set local role authenticated;
select pg_temp.sign_in(3);
select throws_ok('select * from public.list_staff()', '42501', null, 'Staff cannot see the list');
select throws_ok($$ select public.import_staff('[]') $$, '42501', null, 'or import one');
select throws_ok($$ select public.preview_staff_import('[]') $$, '42501', null, 'or try');
select throws_ok(pg_temp.save(null, '6500000015', null), '42501', null, 'or add someone');
select throws_ok(format('select public.set_staff_active(%L, false)', pg_temp.id(1)), '42501', null, 'or turn someone off');
select pg_temp.sign_in(1);

-- A new file
select is(pg_temp.statuses(pg_temp.file('first')), 'new new new', 'everyone in a new file is new');
select is(pg_temp.people(), 3, 'looking changes nothing');
select is(pg_temp.import(pg_temp.file('first')), '3 added, 0 changed', 'they are added');
select is(pg_temp.person('6500000011'), '6500000011 | - | Ann | Workshop | 2 | t | f', 'without the spaces, and blank cells are empty');
select is(pg_temp.person('cat@example.test'), '- | cat@example.test | Cat | - | - | t | f', 'emails become lower case');

-- The same file again
select is(pg_temp.statuses(pg_temp.file('first')), 'same same same', 'the same file has nothing new');
select is(pg_temp.import(pg_temp.file('first')), '0 added, 0 changed', 'and changes nothing');
select is(pg_temp.people(), 6, 'nobody is there twice');

-- Someone signed in, got a role and was turned off in the meantime.
reset role;
insert into auth.users (id) values (pg_temp.id(4));
update private.staff set user_id = pg_temp.id(4), active = false where student_id = '6500000011';
insert into private.staff_roles select id, 'care_admin' from private.staff where student_id = '6500000011';
set local role authenticated;
select is(pg_temp.statuses(pg_temp.file('moved')), 'changed same same', 'one person moved, and blank cells are not a change');
select is(pg_temp.import(pg_temp.file('moved')), '0 added, 1 changed', 'only that person changes');
select is(pg_temp.person('6500000011'), '6500000011 | - | Ann | Stage | 2 | f | t', 'and keeps their account and stays turned off');
select is(pg_temp.person('6500000012'), '6500000012 | - | Ben | Merch | - | t | f', 'a blank cell erases nothing');
reset role;
select is(
  (select count(*)::integer from private.staff_roles where staff_id = pg_temp.id_of('6500000011')), 1, 'roles stay too'
);
set local role authenticated;

-- Rows that cannot go in
select is(pg_temp.statuses(pg_temp.file('one bad')), 'new invalid', 'a bad row is found');
select throws_ok($$ select pg_temp.import(pg_temp.file('one bad')) $$, '22023', null, 'and stops the whole file');
select is(pg_temp.person('6500000013'), null, 'so the good row is not in either');
select is(
  pg_temp.statuses('[{"nickname":"Nobody"},{"student_id":"123"},{"student_id":"6.5E+09"},{"email":"someone"},
    {"student_id":"6500000016","year":"0"},{"student_id":"6500000016","year":"two"}]'),
  'invalid invalid invalid invalid invalid invalid', 'neither can people without an ID, or with one that is wrong'
);
select is(
  pg_temp.statuses('[{"student_id":"6500000016"},{"student_id":"6500000016"},{"email":"x@example.test"},{"email":"X@example.test"}]'),
  'clash clash clash clash', 'someone who is in the file twice is refused twice'
);
select is(
  pg_temp.statuses('[{"student_id":"6500000012","email":"cat@example.test"}]'), 'clash',
  'so is a row that belongs to two people'
);
select throws_ok(
  $$ select pg_temp.import('[{"student_id":"6500000016"},{"student_id":"6500000016"}]') $$, '22023', null, 'and nothing is saved'
);

-- What decides who gets in
select is(
  pg_temp.statuses('[{"student_id":"6500000012","email":"ben@example.test"}]'), 'changed',
  'a file can add the email of someone who has not signed in'
);
select is(
  pg_temp.statuses('[{"student_id":"6500000003","email":"other@example.test"},{"student_id":"6500000002","email":"mine@example.test"}]'),
  'same same', 'but not of someone who has'
);
reset role;
insert into private.staff_roles values (pg_temp.id_of('6500000012'), 'care_admin');
set local role authenticated;
select results_eq(
  $$ select student_id, email from public.preview_staff_import('[{"student_id":"6500000012","email":"ben@example.test"},
    {"email":"cat@example.test","student_id":"6500000017"}]') $$,
  $$ values ('6500000012', null), ('6500000017', 'cat@example.test') $$,
  'or has a role, and the preview says what each of them ends up with'
);
select pg_temp.import('[{"email":"cat@example.test","student_id":"6500000017"}]');
select is(pg_temp.person('cat@example.test'), '6500000017 | cat@example.test | Cat | - | - | t | f', 'and a student ID in the same way');
select is(
  pg_temp.statuses('[{"email":"cat@example.test","student_id":"6500000018"}]'), 'clash',
  'an email with another student ID may be another person'
);

-- What they like to eat
select is(
  pg_temp.statuses('[{"student_id":"6500000012","favorite_foods":"a, b, c, d, e"},{"student_id":"6500000011","favorite_foods":"a, b, c, d, e, f"}]'),
  'changed invalid', 'a file can bring up to five foods'
);
select pg_temp.import('[{"student_id":"6500000012","favorite_foods":"Tea, Rice"}]');
select is(pg_temp.import('[{"student_id":"6500000012"}]'), '0 added, 0 changed', 'and a file without them erases nothing');
select is((select favorite_foods from public.list_staff() where student_id = '6500000012'), 'Tea, Rice', 'the list shows them');
select throws_ok(
  $$ select public.save_staff(null, '6500000019', null, null, null, null, null, null, null, 'a, b, c, d, e, f') $$,
  '22023', null, 'six are too many here too'
);

-- One person at a time
select lives_ok(pg_temp.save(null, null, ' New@Example.test ', 'New', 'HR'), 'someone can be added with only an email');
select is(pg_temp.person('new@example.test'), '- | new@example.test | New | HR | - | t | f', 'as they were typed');
select throws_ok(pg_temp.save(null, ' ', null), '22023', null, 'but not without an ID or an email');
select throws_ok(pg_temp.save(null, '123', null), '22023', null, 'or with a wrong ID');
select throws_ok(pg_temp.save(null, '6500000019', null, 'X', 'Nowhere'), '22023', null, 'or an unknown department');
select throws_ok(pg_temp.save(null, '6500000012', null), '23505', null, 'or with the ID of someone else');
select lives_ok(pg_temp.save(pg_temp.id_of('new@example.test'), null, 'new@example.test', 'Newer'), 'they can be changed');
select is(pg_temp.person('new@example.test'), '- | new@example.test | Newer | - | - | t | f', 'and here a blank does erase');
select throws_ok(pg_temp.save(gen_random_uuid(), '6500000020', null), 'P0002', null, 'someone who does not exist cannot');
select throws_ok(
  pg_temp.save(pg_temp.id(2), '6500000002', 'mine@example.test'), '42501', null,
  'a Buddy–Budder admin cannot change how an admin signs in'
);
select lives_ok(pg_temp.save(pg_temp.id(2), '6500000002', null, 'Renamed'), 'only their other details');
select throws_ok(format('select public.set_staff_active(%L, false)', pg_temp.id(2)), '42501', null, 'or turn them off');

-- Turning off and on again
select lives_ok(format('select public.set_staff_active(%L, false)', pg_temp.id(3)), 'someone can be turned off');
select pg_temp.sign_in(3);
select is((select roles from public.my_staff_info()), null, 'and is out at once');
select pg_temp.sign_in(1);
select results_eq(
  $$ select nickname, active, signed_in from public.list_staff() where student_id = '6500000003' $$,
  $$ values ('Person 3', false, true) $$, 'the list still has them'
);
select public.set_staff_active(pg_temp.id(3), true);
select pg_temp.sign_in(3);
select is((select roles from public.my_staff_info()), '{}', 'turned on again, they are back with the same account');
select pg_temp.sign_in(1);
select throws_ok(format('select public.set_staff_active(%L, false)', gen_random_uuid()), 'P0002', null, 'nobody else is turned off');
select pg_temp.sign_in(2);
select lives_ok(format('select public.set_staff_active(%L, false)', pg_temp.id(1)), 'the main system admin can turn off an admin');
select lives_ok(pg_temp.save(pg_temp.id(1), '6500000001', 'one@example.test'), 'and change how they sign in');
select is(
  (select array_agg(d) from (select d from public.staff_departments() d limit 2) first), array['ทีมบริหาร', 'ประธานโครงการ'],
  'departments come in the order of the chart'
);
select throws_ok('select * from private.staff', '42501', null, 'the table itself stays closed');

select * from finish();
rollback;
