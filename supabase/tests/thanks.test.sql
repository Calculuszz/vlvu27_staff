begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer, roles text[] default '{staff}') returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n), 'app_metadata', json_build_object('roles', roles)
  )::text, true);
$$;
create function pg_temp.send(n integer, recipient integer, message text) returns text language sql as $$
  select format('select public.send_thanks(%L, %L, %L)', pg_temp.id(n), pg_temp.id(recipient), message);
$$;
create function pg_temp.send_unnamed(n integer, recipient integer, message text) returns text language sql as $$
  select format('select public.send_unnamed_thanks(%L, %L, %L, %L)',
    current_setting('test.pass'), pg_temp.id(n), pg_temp.id(recipient), message);
$$;

-- 1 and 2 are in the Staff list, 3 has no name there, 4 is an admin.
insert into auth.users (id, raw_app_meta_data) values
  (pg_temp.id(1), '{"nickname":"Ann","department":"Workshop"}'),
  (pg_temp.id(2), '{"nickname":" Ben "}'),
  (pg_temp.id(3), '{"nickname":" "}'),
  (pg_temp.id(4), '{}');
select pg_temp.sign_in(1);
set local role authenticated;
select set_config('test.pass', public.feedback_pass()::text, true);

-- Signed out
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok('select * from public.thanks_people()', '42501', null, 'signed-out visitors see no names');
select throws_ok('select * from public.my_thanks()', '42501', null, 'nor messages');
select throws_ok(pg_temp.send(1, 2, 'Hi'), '42501', null, 'and cannot sign a message');
select throws_ok(
  format('select public.send_unnamed_thanks(%L, %L, %L, %L)', gen_random_uuid(), pg_temp.id(1), pg_temp.id(2), 'Hi'),
  '42501', null, 'an unknown pass is refused'
);
select lives_ok(pg_temp.send_unnamed(1, 2, '  No name '), 'the pass of the day sends without a name');
select lives_ok(pg_temp.send_unnamed(1, 2, 'No name'), 'sending the same message again is fine');
select throws_ok(pg_temp.send_unnamed(2, 3, 'Hi'), 'P0002', null, 'the receiver must be in the Staff list');
select throws_ok(pg_temp.send_unnamed(2, 2, '  '), '22023', null, 'an empty message is refused');
select throws_ok(pg_temp.send_unnamed(2, 2, repeat('a', 501)), '22023', null, 'so is one that is too long');
select is_empty('select * from public.thanks', 'signed-out visitors cannot read the table');

-- Staff
reset role;
select pg_temp.sign_in(1);
set local role authenticated;
select results_eq(
  'select name, department, is_me from public.thanks_people()',
  $$ values ('Ann', 'Workshop', true), ('Ben', null, false) $$,
  'Staff see everyone with a name'
);
select lives_ok(pg_temp.send(2, 2, 'Signed'), 'Staff can sign a message');
select throws_ok(pg_temp.send(3, 1, 'Me'), '22023', null, 'but not send one to themselves');
select throws_ok(pg_temp.send_unnamed(3, 2, 'Hi'), '42501', null, 'the unnamed way refuses a session, which would be logged');
select is_empty('select * from public.my_thanks()', 'the sender does not see the message');
select throws_ok(
  format('select public.report_thanks(%L, %L)', pg_temp.id(2), 'other'), 'P0002', null, 'or report it'
);
select throws_ok('select public.count_thanks()', '42501', null, 'Staff cannot count messages');
select throws_ok('select * from public.list_reported_thanks()', '42501', null, 'or list reports');
select throws_ok(
  format('select public.review_thanks(%L, %L)', pg_temp.id(2), 'hidden'), '42501', null, 'or review them'
);
select is_empty('select * from public.thanks', 'Staff cannot read the table itself');
select throws_ok('select * from private.staff_people()', '42501', null, 'or the internal list');
reset role;
select pg_temp.sign_in(3);
set local role authenticated;
select throws_ok(pg_temp.send(3, 2, 'Hi'), '42501', null, 'someone without a name cannot sign');

-- Nothing says who sent the unnamed message.
reset role;
select results_eq(
  $$ select to_jsonb(t) - 'sent_on' from public.thanks t where t.id = pg_temp.id(1) $$,
  $$ select jsonb_build_object('id', pg_temp.id(1), 'recipient_id', pg_temp.id(2), 'message', 'No name',
    'sender_name', null, 'report_reason', null, 'review', null) $$,
  'an unnamed message is stored once, without its sender'
);

-- The receiver
select pg_temp.sign_in(2);
set local role authenticated;
select results_eq(
  'select id, message, sender_name, status from public.my_thanks()',
  $$ values (pg_temp.id(1), 'No name', null, 'new'), (pg_temp.id(2), 'Signed', 'Ann', 'new') $$,
  'the receiver reads both messages'
);
select throws_ok(
  format('select public.report_thanks(%L, %L)', pg_temp.id(1), 'boring'), '22023', null, 'an unknown reason is refused'
);
select lives_ok(format('select public.report_thanks(%L, %L)', pg_temp.id(1), 'abusive'), 'the receiver can report one');
select lives_ok(format('select public.report_thanks(%L, %L)', pg_temp.id(1), 'other'), 'reporting again is fine');
select results_eq(
  'select id, message, status from public.my_thanks()',
  $$ values (pg_temp.id(1), null, 'reported'), (pg_temp.id(2), 'Signed', 'new') $$,
  'a reported message is out of sight until it is reviewed'
);

-- Mental Health admins
reset role;
select pg_temp.sign_in(4, '{staff,care_admin}');
set local role authenticated;
select is(public.count_thanks(), 2, 'admins see how many were sent');
select results_eq(
  'select * from public.list_reported_thanks()',
  $$ values (pg_temp.id(1), 'No name', 'abusive', 'waiting') $$,
  'and only the reported message, with its first reason'
);
select throws_ok(
  format('select public.review_thanks(%L, %L)', pg_temp.id(2), 'hidden'), 'P0002', null,
  'they cannot hide a message nobody reported'
);
select throws_ok(
  format('select public.review_thanks(%L, %L)', pg_temp.id(1), 'gone'), '22023', null, 'an unknown decision is refused'
);
select lives_ok(format('select public.review_thanks(%L, %L)', pg_temp.id(1), 'hidden'), 'they can hide a reported one');
select results_eq('select status from public.list_reported_thanks()', $$ values ('hidden') $$, 'it stays in their list');
select is(public.count_thanks(), 2, 'and in the total');
reset role;
select pg_temp.sign_in(2);
set local role authenticated;
select results_eq('select id from public.my_thanks()', $$ values (pg_temp.id(2)) $$, 'the receiver no longer sees it');
reset role;
select pg_temp.sign_in(4, '{care_admin}');
set local role authenticated;
select public.review_thanks(pg_temp.id(1), 'cleared');
reset role;
select pg_temp.sign_in(2);
set local role authenticated;
select results_eq(
  'select message, status from public.my_thanks()',
  $$ values ('No name', 'cleared'), ('Signed', 'new') $$,
  'until an admin finds nothing wrong with it'
);

-- A new message rewrites every row, which must not undo a review.
reset role;
select pg_temp.sign_in(1);
set local role authenticated;
select public.send_thanks(pg_temp.id(5), pg_temp.id(2), 'Third');
reset role;
select results_eq(
  'select id, report_reason, review from public.thanks order by id',
  $$ values (pg_temp.id(1), 'abusive', 'cleared'), (pg_temp.id(2), null, null), (pg_temp.id(5), null, null) $$,
  'a new message leaves the reviews alone'
);
delete from auth.users where id = pg_temp.id(2);
select is_empty('select * from public.thanks', 'messages go with the account of the receiver');

select * from finish();
rollback;
