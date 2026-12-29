begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;
create function pg_temp.msg(n integer) returns uuid language sql as $$
  select ('10000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.report(n integer) returns uuid language sql security definer as $$
  select id from private.message_reports where message_id = pg_temp.msg(n);
$$;
create function pg_temp.letter_report(n integer) returns uuid language sql security definer as $$
  select id from private.message_reports where letter_id = pg_temp.msg(n);
$$;
create function pg_temp.signals() returns integer language sql security definer as $$
  select count(*)::integer from realtime.messages where topic like 'pair:%';
$$;

-- 1 is the buddy of 2. 3 is a Buddy–Budder admin and the buddy of 4. 5 is a
-- second Buddy–Budder admin, 6 a Mental Health admin and 7 the main system admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 7) n;
insert into private.staff (id, student_id, nickname, department, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, 'Workshop', pg_temp.id(n) from generate_series(1, 7) n;
insert into private.staff_roles values
  (pg_temp.id(3), 'buddy_admin'), (pg_temp.id(5), 'buddy_admin'),
  (pg_temp.id(6), 'care_admin'), (pg_temp.id(7), 'system_admin');
insert into private.buddy_profiles (staff_id, alias) values (pg_temp.id(1), 'Mango');
create temp table pair as
  select private.add_pair(pg_temp.id(1), pg_temp.id(2)) as a, private.add_pair(pg_temp.id(3), pg_temp.id(4)) as b;
grant select on pair to authenticated;

set local role authenticated;
select pg_temp.sign_in(1);
select public.send_message((select a from pair), pg_temp.msg(n), 'message ' || n) from generate_series(1, 3) n;
select pg_temp.sign_in(5);
select is_empty('select from public.list_reports()', 'nothing was reported yet');
select is(public.count_waiting_reports(), 0, 'and nothing waits');

select pg_temp.sign_in(2);
select public.report_message(pg_temp.msg(3), 'other', 'it hurt');
select public.report_message(pg_temp.msg(1), 'abusive');

-- Who can see them
select throws_ok('select * from public.list_reports()', '42501', null, 'Staff cannot list the reports');
select throws_ok(
  $$ select public.review_report(pg_temp.report(1), 'cleared') $$, '42501', null, 'not even who reported can decide'
);
select throws_ok('select public.open_report_sender(pg_temp.report(1))', '42501', null, 'or ask who sent it');
select pg_temp.sign_in(6);
select throws_ok('select * from public.list_reports()', '42501', null, 'a Mental Health admin cannot list them');
select throws_ok(
  $$ select public.review_report(pg_temp.report(1), 'hidden') $$, '42501', null, 'or decide'
);
select pg_temp.sign_in(7);
select throws_ok('select * from public.list_reports()', '42501', null, 'nor can the main system admin');
set local role anon;
select throws_ok('select * from public.list_reports()', '42501', null, 'nor someone signed out');
set local role authenticated;

-- What an admin sees
select pg_temp.sign_in(5);
select results_eq(
  'select kind, body, reason, details, status from public.list_reports()',
  $$ values ('chat', 'message 3', 'other', 'it hurt', 'waiting'),
    ('chat', 'message 1', 'abusive', null::text, 'waiting') $$,
  'only what was reported, the oldest report first'
);
select is(public.count_waiting_reports(), 2, 'both wait');
select is(
  (select string_agg(k, ',' order by k) from (select jsonb_object_keys(to_jsonb(r)) k from public.list_reports() r limit 7) keys),
  'body,details,id,kind,reason,reported_at,status', 'a report does not say who sent or reported it'
);
select throws_ok('select * from private.report_views', '42501', null, 'nobody reads the record directly');

-- Who sent it
select is(public.open_report_sender(pg_temp.report(1)), 'Mango', 'the alias of the sender is there on request');
select throws_ok(
  'select public.open_report_sender(gen_random_uuid())', 'P0002', null, 'but not for something that was not reported'
);
reset role;
select results_eq(
  'select report_id, viewer_id from private.report_views',
  'values (pg_temp.report(1), pg_temp.id(5))', 'and it is recorded who asked'
);
set local role authenticated;

-- Deciding
select throws_ok($$ select public.review_report(pg_temp.report(1), 'deleted') $$, '22023', null, 'an unknown decision');
select throws_ok(
  $$ select public.review_report(pg_temp.msg(2), 'hidden') $$, 'P0002', null, 'a message that was not reported cannot be hidden'
);
create temp table heard as select pg_temp.signals() as n;
select public.review_report(pg_temp.report(3), 'cleared');
select is(pg_temp.signals(), (select n from heard), 'clearing sends no signal, which the sender would get');
select public.review_report(pg_temp.report(1), 'hidden');
select is(pg_temp.signals(), (select n + 1 from heard), 'hiding tells the open chats');
select results_eq(
  'select body, status from public.list_reports()',
  $$ values ('message 1', 'hidden'), ('message 3', 'cleared') $$, 'the latest decision is first'
);
select is(public.count_waiting_reports(), 0, 'nothing waits any more');
select pg_temp.sign_in(1);
select results_eq(
  'select body, status from public.list_messages((select a from pair))',
  $$ values ('message 3', 'shown'), ('message 2', 'shown'), (null, 'hidden') $$, 'the sender no longer sees what was hidden'
);
select pg_temp.sign_in(2);
select results_eq(
  'select body, status from public.list_messages((select a from pair))',
  $$ values ('message 3', 'shown'), ('message 2', 'shown'), (null, 'hidden') $$,
  'nor does the receiver, who gets back what was cleared'
);

-- Deciding again
select pg_temp.sign_in(3);
select public.review_report(pg_temp.report(1), 'hidden');
reset role;
select is(
  (select reviewed_by from private.message_reports where message_id = pg_temp.msg(1)), pg_temp.id(5),
  'the same decision again keeps who made it'
);
set local role authenticated;
select public.review_report(pg_temp.report(1), 'cleared');
reset role;
select results_eq(
  'select review, reviewed_by, reviewed_at is not null from private.message_reports where message_id = pg_temp.msg(1)',
  $$ values ('cleared', pg_temp.id(3), true) $$, 'another admin can change it, and is recorded'
);
set local role authenticated;
select is(pg_temp.signals(), (select n + 2 from heard), 'and the open chats hear that it is back');
select pg_temp.sign_in(1);
select is(
  (select body from public.list_messages((select a from pair)) where id = pg_temp.msg(1)), 'message 1',
  'the sender sees it again'
);

-- An admin whose own message was reported
select pg_temp.sign_in(3);
select public.send_message((select b from pair), pg_temp.msg(9), 'from an admin');
select pg_temp.sign_in(4);
select public.report_message(pg_temp.msg(9), 'uncomfortable');
select pg_temp.sign_in(3);
select is(public.count_waiting_reports(), 0, 'an admin does not see that their own message was reported');
select throws_ok(
  $$ select public.review_report(pg_temp.report(9), 'cleared') $$, 'P0002', null, 'and cannot decide about it'
);
select pg_temp.sign_in(5);
select is(public.count_waiting_reports(), 1, 'another admin does');

-- Letters are handled in the same way
select pg_temp.sign_in(1);
select public.send_letter((select a from pair), pg_temp.msg(20), 'a letter', 'Night owl');
select public.send_letter((select a from pair), pg_temp.msg(21), 'another letter');
select pg_temp.sign_in(2);
select public.report_letter(pg_temp.msg(20), 'abusive');
select public.report_letter(pg_temp.msg(21), 'private');
create temp table letter_report as
  select n, pg_temp.letter_report(n) as id from generate_series(20, 21) n;
select pg_temp.sign_in(5);
select results_eq(
  $$ select kind, body, reason from public.list_reports() where kind = 'letter' $$,
  $$ values ('letter', 'a letter', 'abusive'), ('letter', 'another letter', 'private') $$, 'a reported letter is in the list'
);
select is(
  (select public.open_report_sender(id) from letter_report where n = 20), 'Mango (ลงชื่อในจดหมายว่า Night owl)',
  'the admin finds out who made up a name'
);
select is(
  (select public.open_report_sender(id) from letter_report where n = 21), 'Mango', 'and sees the alias once when it is the same'
);
select public.review_report((select id from letter_report where n = 20), 'hidden');
select public.review_report((select id from letter_report where n = 21), 'cleared');
select pg_temp.sign_in(1);
select results_eq(
  'select status, body from public.read_letter(pg_temp.msg(20))', $$ values ('hidden', null::text) $$,
  'the sender no longer reads a hidden letter'
);
select pg_temp.sign_in(2);
select public.open_letter(pg_temp.msg(n)) from generate_series(20, 21) n;
select results_eq(
  'select status, body from public.read_letter(pg_temp.msg(20))', $$ values ('hidden', null::text) $$, 'nor does the receiver'
);
select is((select body from public.read_letter(pg_temp.msg(21))), 'another letter', 'who gets back a cleared one');

select * from finish();
rollback;
