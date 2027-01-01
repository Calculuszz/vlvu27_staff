begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.ids(variadic n integer[]) returns uuid[] language sql as $$
  select array_agg(pg_temp.id(one) order by place) from unnest(n) with ordinality list (one, place);
$$;
create function pg_temp.sign_in(n integer) returns text language sql security definer as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;
create function pg_temp.visit() returns text language sql as $$ select set_config('request.jwt.claims', '', true); $$;

-- 1 to 4 can be thanked, 5 was turned off, 9 is an admin without a nickname.
insert into auth.users (id) select pg_temp.id(n) from unnest(array[1, 2, 3, 4, 5, 9]) n;
insert into private.staff (student_id, nickname, active, user_id) values
  ('6500000001', 'Ann', true, pg_temp.id(1)), ('6500000002', 'Ben', true, pg_temp.id(2)),
  ('6500000003', 'Cat', true, pg_temp.id(3)), ('6500000004', 'Dan', true, pg_temp.id(4)),
  ('6500000005', 'Off', false, pg_temp.id(5)), ('6500000009', null, true, pg_temp.id(9));
insert into private.staff_roles select s.id, 'admin' from private.staff s where s.user_id = pg_temp.id(9);

-- Signed
select pg_temp.sign_in(1);
set local role authenticated;
select set_config('test.pass', public.feedback_pass()::text, true);
select is(
  (select array_agg(one order by one) from unnest(
    public.send_thanks_to_many(pg_temp.ids(11, 12, 13), pg_temp.id(50), pg_temp.ids(2, 3, 5), 'Thanks')) one),
  pg_temp.ids(2, 3), 'a message goes to several people, and says who could get it'
);
select lives_ok(
  $$ select public.send_thanks_to_many(pg_temp.ids(11, 12, 14), pg_temp.id(50), pg_temp.ids(2, 3, 4), 'Thanks') $$,
  'sending again after a lost connection is fine'
);
select results_eq(
  'select to_names, receivers, message from public.list_sent_thanks()',
  $$ values (array['Ben', 'Cat', 'Dan'], 3, 'Thanks') $$, 'the sender sees it once, with all receivers'
);
select throws_ok(
  $$ select public.send_thanks_to_many(pg_temp.ids(15, 16), pg_temp.id(51), pg_temp.ids(1, 2), 'Me') $$,
  '22023', null, 'not to oneself among others'
);
select throws_ok(
  $$ select public.send_thanks_to_many(pg_temp.ids(15), pg_temp.id(51), pg_temp.ids(5), 'Hi') $$,
  'P0002', null, 'someone has to be able to get it'
);
select throws_ok(
  $$ select public.send_thanks_to_many(pg_temp.ids(15), pg_temp.id(51), pg_temp.ids(2, 3), 'Hi') $$,
  '22023', null, 'every receiver needs an ID'
);
select throws_ok(
  $$ select public.send_thanks_to_many('{}', pg_temp.id(51), '{}', 'Hi') $$, '22023', null, 'and there is at least one'
);
select throws_ok(
  $$ select public.send_thanks_to_many(pg_temp.ids(15), null, pg_temp.ids(2), 'Hi') $$, '22023', null, 'and a key'
);
select throws_ok(
  $$ select public.send_thanks_to_many(pg_temp.ids(15, 16), pg_temp.id(51), pg_temp.ids(2, 3), ' ') $$,
  '22023', null, 'an empty message is refused'
);
select throws_ok(
  $$ select public.send_thanks_to_many(array(select gen_random_uuid() from generate_series(1, 21)), pg_temp.id(51),
    array(select pg_temp.id(2) from generate_series(1, 21)), '', null, encode('\xffd8ff00', 'base64')) $$,
  '22023', null, 'a picture goes to 20 people at most'
);
select throws_ok(
  format('select public.send_unnamed_thanks_to_many(%L, %L, %L, %L, %L)', current_setting('test.pass'),
    pg_temp.ids(15), pg_temp.id(51), pg_temp.ids(2), 'Hi'),
  '42501', null, 'the unnamed way refuses a session'
);

-- Without a name
reset role;
select pg_temp.visit();
set local role anon;
select throws_ok(
  $$ select public.send_thanks_to_many(pg_temp.ids(15), pg_temp.id(51), pg_temp.ids(2), 'Hi') $$,
  '42501', null, 'visitors cannot sign'
);
select throws_ok(
  $$ select public.send_unnamed_thanks_to_many(gen_random_uuid(), pg_temp.ids(15), pg_temp.id(51), pg_temp.ids(2), 'Hi') $$,
  '42501', null, 'an unknown pass is refused'
);
select lives_ok(
  format('select public.send_unnamed_thanks_to_many(%L, %L, %L, %L, %L)', current_setting('test.pass'),
    pg_temp.ids(21, 22, 23), pg_temp.id(60), pg_temp.ids(2, 3, 4), 'No name'),
  'the pass of the day sends to several people'
);
select throws_ok('select * from public.list_sent_thanks()', '42501', null, 'visitors have no list');
reset role;
select is(
  (select count(*)::integer from public.thanks where message = 'No name' and sender_id is null and sender_name is null),
  3, 'no copy says who sent it'
);

-- Receivers
select pg_temp.sign_in(2);
set local role authenticated;
select results_eq(
  'select id, message, sender_name from public.my_thanks()',
  $$ values (pg_temp.id(11), 'Thanks', 'Ann'), (pg_temp.id(21), 'No name', null) $$, 'each has a copy of their own'
);
select is_empty('select * from public.list_sent_thanks()', 'and sent nothing');
select public.take_back_thanks(pg_temp.id(11));
select public.report_thanks(pg_temp.id(21), 'abusive');
reset role;
select pg_temp.sign_in(3);
set local role authenticated;
select is((select count(*)::integer from public.my_thanks()), 2, 'a receiver takes nothing back, and a report hides no other copy');

-- An admin
reset role;
select pg_temp.sign_in(9);
set local role authenticated;
select is((select count(*)::integer from public.list_reported_thanks()), 1, 'admins see the one that was reported');
select public.review_thanks(pg_temp.id(21), 'hidden');
reset role;
select pg_temp.sign_in(3);
set local role authenticated;
select results_eq('select message from public.my_thanks()', $$ values ('Thanks') $$, 'hiding it hides every copy');
reset role;
select pg_temp.sign_in(9);
set local role authenticated;
select public.review_thanks(pg_temp.id(21), 'cleared');
reset role;
select pg_temp.sign_in(3);
set local role authenticated;
select is((select count(*)::integer from public.my_thanks()), 2, 'until the admin changes their mind');

-- Taking back
reset role;
select pg_temp.sign_in(1);
set local role authenticated;
select public.take_back_thanks((select id from public.list_sent_thanks()));
select is_empty('select * from public.list_sent_thanks()', 'the sender takes all signed copies back');
reset role;
select is((select count(*)::integer from public.thanks), 3, 'and they are deleted');
delete from auth.users where id = pg_temp.id(2);
select pg_temp.visit();
set local role anon;
select public.take_back_unnamed_thanks(pg_temp.id(21), pg_temp.id(50));
reset role;
select is((select count(*)::integer from public.thanks), 2, 'another key does nothing');
set local role anon;
select public.take_back_unnamed_thanks(pg_temp.id(21), pg_temp.id(60));
reset role;
select is_empty('select * from public.thanks', 'the key takes the rest back, even when the first copy is gone');

-- Messages from before this change have no key when they are signed.
insert into public.thanks (id, recipient_id, message, sender_id, sender_name) values
  (pg_temp.id(31), pg_temp.id(3), 'Same', pg_temp.id(1), 'Ann'), (pg_temp.id(32), pg_temp.id(4), 'Same', pg_temp.id(1), 'Ann');
select pg_temp.sign_in(1);
set local role authenticated;
select is((select count(*)::integer from public.list_sent_thanks()), 2, 'older messages stay apart');
select public.take_back_thanks(pg_temp.id(31));
select results_eq('select id from public.list_sent_thanks()', $$ values (pg_temp.id(32)) $$, 'and are taken back one by one');
reset role;
insert into public.thanks (id, recipient_id, message, review, report_reason) values (pg_temp.id(33), pg_temp.id(4), 'Bad', 'hidden', 'other');
select pg_temp.sign_in(4);
set local role authenticated;
select results_eq('select id from public.my_thanks()', $$ values (pg_temp.id(32)) $$, 'hiding one without a key hides only that one');
reset role;

-- With a picture
select pg_temp.sign_in(1);
set local role authenticated;
select public.send_thanks_to_many(pg_temp.ids(41, 42), pg_temp.id(70), pg_temp.ids(3, 4), '', null, encode('\xffd8ff00', 'base64'));
reset role;
select pg_temp.sign_in(3);
set local role authenticated;
select is(public.thanks_picture(pg_temp.id(41)), encode('\xffd8ff00', 'base64'), 'a receiver sees the picture');
select is(public.thanks_picture(pg_temp.id(42)), null, 'of their own copy only');
select public.report_thanks(pg_temp.id(41), 'other');
reset role;
select pg_temp.sign_in(9);
set local role authenticated;
select public.review_thanks(pg_temp.id(41), 'hidden');
reset role;
select pg_temp.sign_in(4);
set local role authenticated;
select is(public.thanks_picture(pg_temp.id(42)), null, 'and not once an admin hid another copy');
reset role;

-- Choosing
update private.staff set nickname = 'Cat', department = 'Workshop', year = 2, faculty = 'Arts' where user_id = pg_temp.id(3);
update private.staff set nickname = 'cat', department = 'Workshop', year = 3, faculty = null where user_id = pg_temp.id(4);
select pg_temp.sign_in(1);
set local role authenticated;
select results_eq(
  'select id, detail from public.thanks_people() order by id',
  $$ values (pg_temp.id(1), null), (pg_temp.id(3), 'ปี 2 Arts'), (pg_temp.id(4), 'ปี 3') $$,
  'only people with the same name in one department are told apart'
);
select is((select count(*)::integer from public.thanks_departments()), 34, 'every department on the chart can be ticked');
select is(
  (select (array_agg(d))[1:2] from public.thanks_departments() d), array['ประธานโครงการ', 'รองประธานโครงการ'],
  'in its order, without the group that Mood Check uses'
);
reset role;
select pg_temp.visit();
set local role anon;
select throws_ok('select public.thanks_departments()', '42501', null, 'visitors do not see them');
reset role;

select * from finish();
rollback;
