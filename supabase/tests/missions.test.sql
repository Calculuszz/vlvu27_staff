begin;
create extension if not exists pgtap with schema extensions;
select plan(34);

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
-- Saves a mission with what matters to a test. Runs as whoever is signed in.
create function pg_temp.save(
  title text, week_no integer, first integer, last integer,
  published boolean default true, kind text default 'weekly', id uuid default null
) returns uuid language sql as $$
  select public.save_mission(id, title, 'Meet up', kind, week_no, pg_temp.day(first), pg_temp.day(last), published);
$$;
create function pg_temp.find(wanted text) returns uuid language sql as $$
  select id from public.list_missions_admin() where title = wanted;
$$;
create function pg_temp.status(wanted text) returns text language sql as $$
  select status from public.list_missions_admin() where title = wanted;
$$;

-- 1 is Staff, 2 is a Buddy–Budder admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 2) n;
insert into private.staff (id, student_id, user_id)
select pg_temp.id(n), (6500000000 + n)::text, pg_temp.id(n) from generate_series(1, 2) n;
insert into private.staff_roles values (pg_temp.id(2), 'buddy_admin');

select pg_temp.sign_in(2);
set local role authenticated;

-- Adding, and the status on each side of the first and the last day
select lives_ok($$ select pg_temp.save(' Starts today ', 1, 0, 6) $$, 'a weekly mission can be added');
select lives_ok($$ select pg_temp.save('Ends today', 2, -6, 0) $$, 'another week too');
select lives_ok($$ select pg_temp.save('Starts tomorrow', 3, 1, 7) $$, 'and one for later');
select lives_ok($$ select pg_temp.save('Ended yesterday', 4, -7, -1) $$, 'and one that is over');
select lives_ok($$ select pg_temp.save('Draft', 5, 0, 0, false) $$, 'one day is enough');
select lives_ok($$ select pg_temp.save('Special', null, -9, -8, true, 'special') $$, 'a special mission has no week');
select lives_ok($$ select pg_temp.save('Special 2', null, 8, 9, true, 'special') $$, 'and there can be more of them');
select results_eq(
  'select title, status from public.list_missions_admin()',
  $$ values ('Ends today', 'open'), ('Starts today', 'open'), ('Starts tomorrow', 'scheduled'),
    ('Special 2', 'scheduled'), ('Draft', 'draft'), ('Ended yesterday', 'closed'), ('Special', 'closed') $$,
  'what is open comes first, and what closed last comes before what closed earlier'
);

-- What is refused
select throws_ok($$ select pg_temp.save('x', 9, 1, 0) $$, '23514', null, 'it cannot end before it starts');
select throws_ok($$ select pg_temp.save('x', 1, 0, 1) $$, '23505', null, 'a week is used once');
select throws_ok(
  $$ select pg_temp.save('Draft', 1, 0, 0, false, 'weekly', pg_temp.find('Draft')) $$, '23505', null,
  'also when changing a mission'
);
select throws_ok($$ select pg_temp.save('x', null, 0, 1) $$, '23514', null, 'a weekly mission has a week');
select throws_ok($$ select pg_temp.save('x', 9, 0, 1, true, 'special') $$, '23514', null, 'a special one does not');
select throws_ok($$ select pg_temp.save('x', null, 0, 1, true, 'other') $$, '23514', null, 'there is no third kind');
select throws_ok($$ select pg_temp.save(' ', 9, 0, 1) $$, '23514', null, 'a title is needed');
select throws_ok($$ select pg_temp.save(repeat('x', 81), 9, 0, 1) $$, '23514', null, 'of 80 letters at most');
select throws_ok($$ select pg_temp.save('x', 9, 0, 1, null) $$, '23502', null, 'it is a draft or not');
select throws_ok($$ select pg_temp.save('x', 9, 0, 1, true, 'weekly', pg_temp.id(9)) $$, 'P0002', null, 'an unknown mission cannot be changed');

-- Changing, publishing and closing
select pg_temp.save('Draft', null, 0, 0, true, 'special', pg_temp.find('Draft'));
select is(pg_temp.status('Draft'), 'open', 'a draft can be published and change its kind');
select pg_temp.save('Draft', 5, 0, 0, false, 'weekly', pg_temp.find('Draft'));
select is(pg_temp.status('Draft'), 'draft', 'and go back');
select public.close_mission(pg_temp.find('Ends today'));
select is(pg_temp.status('Ends today'), 'closed', 'a mission can be closed early');
select public.close_mission(pg_temp.find('Starts today'));
select is(pg_temp.status('Starts today'), 'closed', 'even on its first day');
select throws_ok(
  $$ select public.close_mission(pg_temp.find('Starts tomorrow')) $$, 'P0002', null, 'but not before it opens'
);
select throws_ok($$ select public.close_mission(pg_temp.find('Draft')) $$, 'P0002', null, 'and not a draft');
select pg_temp.save('Starts today', 1, -1, 3, true, 'weekly', pg_temp.find('Starts today'));
select is(pg_temp.status('Starts today'), 'open', 'a new last day opens it again');

-- Once someone has confirmed it
reset role;
create or replace function private.mission_is_confirmed(mission_id uuid) returns boolean language sql stable
set search_path = '' as $$ select true $$;
set local role authenticated;
select throws_ok(
  $$ select pg_temp.save('Starts today', 8, -1, 3, true, 'weekly', pg_temp.find('Starts today')) $$, '55000', null,
  'the week is locked'
);
select throws_ok(
  $$ select pg_temp.save('Starts today', null, -1, 3, true, 'special', pg_temp.find('Starts today')) $$, '55000', null,
  'so is the kind'
);
select throws_ok(
  $$ select pg_temp.save('Starts today', 1, -1, 3, false, 'weekly', pg_temp.find('Starts today')) $$, '55000', null,
  'and it cannot be hidden'
);
select lives_ok(
  $$ select pg_temp.save('New title', 1, -1, 4, true, 'weekly', pg_temp.find('Starts today')) $$,
  'the text and the dates can still change'
);
select ok((select bool_and(confirmed) from public.list_missions_admin()), 'and the list says that it is locked');

-- Staff see nothing here, so no draft and nothing that is not open yet
select pg_temp.sign_in(1);
select throws_ok('select * from public.list_missions_admin()', '42501', null, 'Staff cannot list missions');
select throws_ok($$ select pg_temp.save('x', 9, 0, 1) $$, '42501', null, 'or add them');
select throws_ok($$ select public.close_mission(null) $$, '42501', null, 'or close them');
select throws_ok('select * from private.missions', '42501', null, 'or read the table');

select * from finish();
rollback;
