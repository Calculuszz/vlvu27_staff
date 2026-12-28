begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.submit(pass uuid, n integer, message text, category text default null)
returns text language sql as $$
  select format('select public.submit_feedback(%L, %L, %L, %L)', pass, pg_temp.id(n), message, category);
$$;
create temporary table passes (name text, pass uuid);
grant all on passes to anon, authenticated;

insert into auth.users (id) values (pg_temp.id(1)), (pg_temp.id(2));
insert into private.staff (student_id, user_id) select (6500000000 + n)::text, pg_temp.id(n) from unnest(array[1, 2]) n;

-- Signed out
set local role anon;
select throws_ok('select public.feedback_pass()', '42501', null, 'signed-out visitors get no pass');
select throws_ok(pg_temp.submit(gen_random_uuid(), 1, 'Hi'), '42501', null, 'a made-up pass is refused');
select throws_ok(pg_temp.submit(null, 1, 'Hi'), '42501', null, 'a missing pass is refused');

-- Staff
reset role;
set local role authenticated;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(1))::text, true);
insert into passes values ('a', public.feedback_pass());
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(2))::text, true);
insert into passes values ('b', public.feedback_pass());
select is(
  (select count(distinct pass)::integer from passes), 1,
  'everyone gets the same pass, so it does not say who sent a message'
);
select throws_ok(
  pg_temp.submit((select pass from passes where name = 'a'), 1, 'Hi'), '42501', null,
  'a message cannot be sent with a session, which the API would log'
);
select is_empty('select * from public.feedback', 'Staff cannot read messages');

-- Sending, without a session
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select lives_ok(pg_temp.submit((select pass from passes where name = 'a'), 1, E'  Start on time \n', 'work'), 'a message can be sent');
select lives_ok(pg_temp.submit((select pass from passes where name = 'a'), 2, 'Hello'), 'the category can be left out');
select lives_ok(pg_temp.submit((select pass from passes where name = 'a'), 2, 'Hello'), 'sending the same message again is fine');
select throws_ok(pg_temp.submit((select pass from passes where name = 'a'), 3, E' \n '), '22023', null, 'an empty message is refused');
select throws_ok(pg_temp.submit((select pass from passes where name = 'a'), 3, repeat('a', 1001)), '22023', null, 'a message that is too long is refused');
select throws_ok(pg_temp.submit((select pass from passes where name = 'a'), 3, 'Hi', 'someone@example.test'), '22023', null, 'an unknown category is refused');
select is_empty('select * from public.feedback', 'signed-out visitors cannot read messages');

reset role;
select results_eq(
  'select id, message, category from public.feedback order by id',
  $$ values (pg_temp.id(1), 'Start on time', 'work'), (pg_temp.id(2), 'Hello', null) $$,
  'each message is stored once'
);

-- Old passes
update private.feedback_passes set day = day - 1;
set local role anon;
select lives_ok(pg_temp.submit((select pass from passes where name = 'a'), 4, 'Late'), 'the pass still works the next day');
reset role;
update private.feedback_passes set day = day - 1;
set local role anon;
select throws_ok(pg_temp.submit((select pass from passes where name = 'a'), 5, 'Later'), '42501', null, 'the pass stops working after that');
reset role;
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(1))::text, true);
set local role authenticated;
select isnt(public.feedback_pass(), (select pass from passes where name = 'a'), 'a new day has a new pass');
reset role;
select is((select count(*)::integer from private.feedback_passes), 1, 'old passes are deleted');

select columns_are(
  'public', 'feedback', array['id', 'message', 'category', 'status', 'topic'],
  'messages hold no user ID and no time'
);
select columns_are(
  'private', 'feedback_passes', array['day', 'pass'],
  'passes hold no user ID'
);

select * from finish();
rollback;
