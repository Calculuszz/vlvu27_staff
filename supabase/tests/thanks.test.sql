begin;
create extension if not exists pgtap with schema extensions;
select plan(68);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
-- Signs in someone on the Staff list. Runs as the owner, who may write to it.
create function pg_temp.sign_in(n integer, roles text[] default '{}') returns text language sql security definer as $$
  insert into private.staff (student_id, user_id) values ((6500000000 + n)::text, pg_temp.id(n)) on conflict do nothing;
  delete from private.staff_roles r using private.staff s where s.id = r.staff_id and s.user_id = pg_temp.id(n);
  insert into private.staff_roles select s.id, unnest(roles) from private.staff s where s.user_id = pg_temp.id(n);
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;
create function pg_temp.send(n integer, recipient integer, message text) returns text language sql as $$
  select format('select public.send_thanks(%L, %L, %L)', pg_temp.id(n), pg_temp.id(recipient), message);
$$;
create function pg_temp.send_unnamed(n integer, recipient integer, message text) returns text language sql as $$
  select format('select public.send_unnamed_thanks(%L, %L, %L, %L, %L)',
    current_setting('test.pass'), pg_temp.id(n), pg_temp.id(9), pg_temp.id(recipient), message);
$$;
-- As send, with a song and a picture of the given bytes.
create function pg_temp.send_more(n integer, message text, song text, picture bytea) returns text language sql as $$
  select format('select public.send_thanks(%L, %L, %L, %L, %L)',
    pg_temp.id(n), pg_temp.id(2), message, song, encode(picture, 'base64'));
$$;

-- 1 and 2 are in the Staff list, 3 has no name there, 4 is an admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 4) n;
insert into private.staff (student_id, nickname, department, user_id) values
  ('6500000001', 'Ann', 'Workshop', pg_temp.id(1)),
  ('6500000002', 'Ben', null, pg_temp.id(2)),
  ('6500000003', null, null, pg_temp.id(3)),
  -- Nobody can thank someone who has not signed in, or who was turned off.
  ('6500000005', 'Not yet', null, null);
insert into auth.users (id) values (pg_temp.id(6));
insert into private.staff (student_id, nickname, active, user_id) values ('6500000006', 'Off', false, pg_temp.id(6));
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
  format('select public.send_unnamed_thanks(%L, %L, %L, %L, %L)', gen_random_uuid(), pg_temp.id(1), pg_temp.id(9), pg_temp.id(2), 'Hi'),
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
    'song', null, 'picture', null, 'sender_id', null, 'sender_name', null, 'takeback_key', pg_temp.id(9),
    'report_reason', null, 'review', null, 'withdrawn', false) $$,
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
select pg_temp.sign_in(4, '{care_admin}');
set local role authenticated;
select is(public.count_thanks(), 2, 'admins see how many were sent');
select results_eq(
  'select id, message, reason, status from public.list_reported_thanks()',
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

-- Pictures and songs
select pg_temp.sign_in(1);
set local role authenticated;
select lives_ok(pg_temp.send_more(6, '', 'https://www.youtube.com/watch?v=abcdefghi-_', null), 'a song needs no words');
select lives_ok(pg_temp.send_more(7, null, null, '\xffd8ff00'), 'neither does a picture');
select throws_ok(pg_temp.send_more(8, '', null, null), '22023', null, 'but one of the three is needed');
select throws_ok(pg_temp.send_more(8, 'Hi', 'https://example.com/song', null), '22023', null, 'other links are refused');
select throws_ok(
  pg_temp.send_more(8, 'Hi', 'https://www.youtube.com/watch?v=abcdefghi-_&si=me', null), '22023', null,
  'so is one that could tell who shared it'
);
select throws_ok(pg_temp.send_more(8, 'Hi', null, '\x89504e47'), '22023', null, 'a picture must be a JPEG');
select throws_ok(
  pg_temp.send_more(8, 'Hi', null, '\xffd8ff'::bytea || convert_to(repeat('a', 400000), 'UTF8')), '22023', null,
  'and not too large'
);
select results_eq(
  'select id, to_name, message, song, has_picture from public.my_sent_thanks()',
  $$ values
    (pg_temp.id(2), 'Ben', 'Signed', null, false),
    (pg_temp.id(5), 'Ben', 'Third', null, false),
    (pg_temp.id(6), 'Ben', '', 'https://www.youtube.com/watch?v=abcdefghi-_', false),
    (pg_temp.id(7), 'Ben', '', null, true) $$,
  'the sender sees what they signed, and nothing they did not'
);
select is(public.thanks_picture(pg_temp.id(7)), encode('\xffd8ff00', 'base64'), 'the sender sees the picture');
select throws_ok(
  format('select public.take_back_unnamed_thanks(%L, %L)', pg_temp.id(1), pg_temp.id(9)), '42501', null,
  'the unnamed way to take back refuses a session too'
);
reset role;
select pg_temp.sign_in(3);
set local role authenticated;
select is(public.thanks_picture(pg_temp.id(7)), null, 'someone else does not');
select lives_ok(format('select public.take_back_thanks(%L)', pg_temp.id(7)), 'or takes the message back');
reset role;
select pg_temp.sign_in(4, '{care_admin}');
set local role authenticated;
select is(public.thanks_picture(pg_temp.id(7)), null, 'nor does an admin before a report');
reset role;
select pg_temp.sign_in(2);
set local role authenticated;
select is(public.thanks_picture(pg_temp.id(7)), encode('\xffd8ff00', 'base64'), 'the receiver sees the picture');
select results_eq(
  'select id, song, has_picture from public.my_thanks() where message = $$$$',
  $$ values (pg_temp.id(6), 'https://www.youtube.com/watch?v=abcdefghi-_', false), (pg_temp.id(7), null, true) $$,
  'and the song'
);
select public.report_thanks(pg_temp.id(7), 'private');
select is(public.thanks_picture(pg_temp.id(7)), null, 'a reported picture is out of sight');
select results_eq(
  $$ select song, has_picture from public.my_thanks() where status = 'reported' $$,
  $$ values (null::text, false) $$, 'and not mentioned'
);

-- Taking back
select lives_ok(format('select public.take_back_thanks(%L)', pg_temp.id(5)), 'the receiver cannot take one back');
reset role;
select is((select count(*)::integer from public.thanks), 5, 'so all are still there');
select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok(format('select public.take_back_thanks(%L)', pg_temp.id(5)), '42501', null, 'nor can visitors');
select lives_ok(
  format('select public.take_back_unnamed_thanks(%L, %L)', pg_temp.id(1), pg_temp.id(8)), 'a wrong key does nothing'
);
reset role;
select is((select count(*)::integer from public.thanks), 5, 'and nothing is gone');
set local role anon;
select public.take_back_unnamed_thanks(pg_temp.id(1), pg_temp.id(9));
reset role;
select pg_temp.sign_in(1);
set local role authenticated;
select public.take_back_thanks(pg_temp.id(5));
select public.take_back_thanks(pg_temp.id(7));
select results_eq(
  'select id from public.my_sent_thanks()', $$ values (pg_temp.id(2)), (pg_temp.id(6)) $$,
  'the sender no longer sees what they took back'
);
reset role;
select results_eq(
  'select id from public.thanks order by id', $$ values (pg_temp.id(2)), (pg_temp.id(6)), (pg_temp.id(7)) $$,
  'it is deleted, but not while a report waits'
);
select pg_temp.sign_in(2);
set local role authenticated;
select results_eq(
  'select id from public.my_thanks()', $$ values (pg_temp.id(2)), (pg_temp.id(6)) $$,
  'the receiver does not see it either way'
);
reset role;
select pg_temp.sign_in(4, '{care_admin}');
set local role authenticated;
select results_eq(
  'select id, has_picture, status, withdrawn from public.list_reported_thanks()',
  $$ values (pg_temp.id(7), true, 'waiting', true) $$, 'admins still see the reported one'
);
select is(public.thanks_picture(pg_temp.id(7)), encode('\xffd8ff00', 'base64'), 'with its picture');
select is(public.count_thanks(), 2, 'which is not in the total');
select public.review_thanks(pg_temp.id(7), 'cleared');
select is_empty('select * from public.list_reported_thanks()', 'it is deleted once they find nothing wrong');
reset role;

delete from auth.users where id = pg_temp.id(2);
select is_empty('select * from public.thanks', 'messages go with the account of the receiver');

select * from finish();
rollback;
