begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.review(n integer, category text, status text)
returns text language sql as $$
  select format('select public.review_feedback(%L, %L, %L)', pg_temp.id(n), category, status);
$$;
-- Signs in one person on the Staff list. Runs as the owner, who may write to it.
create function pg_temp.sign_in(roles text[]) returns text language sql security definer as $$
  insert into auth.users (id) values (pg_temp.id(9)) on conflict do nothing;
  insert into private.staff (student_id, user_id) values ('6500000009', pg_temp.id(9)) on conflict do nothing;
  delete from private.staff_roles r using private.staff s where s.id = r.staff_id and s.user_id = pg_temp.id(9);
  insert into private.staff_roles select s.id, unnest(roles) from private.staff s where s.user_id = pg_temp.id(9);
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(9))::text, true);
$$;

insert into public.feedback (id, message, category)
values (pg_temp.id(3), 'Three', null), (pg_temp.id(1), 'One', 'work'), (pg_temp.id(2), 'Two', 'place');

-- Signed out
set local role anon;
select throws_ok('select * from public.list_feedback()', '42501', null, 'signed-out visitors cannot list messages');
select throws_ok(pg_temp.review(1, 'work', 'done'), '42501', null, 'signed-out visitors cannot review');

-- Staff
reset role;
set local role authenticated;
select pg_temp.sign_in('{}');
select throws_ok('select * from public.list_feedback()', '42501', null, 'Staff cannot list messages');
select throws_ok(pg_temp.review(1, 'work', 'done'), '42501', null, 'Staff cannot review');

-- Mental Health admins
select pg_temp.sign_in('{care_admin}');
select results_eq(
  'select id, message, category, status from public.list_feedback()',
  $$ values
    (pg_temp.id(1), 'One', 'work', 'new'),
    (pg_temp.id(2), 'Two', 'place', 'new'),
    (pg_temp.id(3), 'Three', null, 'new') $$,
  'admins read every message, in the order of the random IDs'
);
select is_empty('select * from public.feedback', 'admins cannot read the table itself');
select lives_ok(pg_temp.review(1, 'people', 'done'), 'admins can change the category and the status');
select lives_ok(pg_temp.review(2, null, 'considering'), 'the category can be left empty');
select throws_ok(pg_temp.review(3, 'someone', 'done'), '22023', null, 'an unknown category is refused');
select throws_ok(pg_temp.review(3, 'work', 'lost'), '22023', null, 'an unknown status is refused');
select throws_ok(pg_temp.review(3, 'work', null), '22023', null, 'a missing status is refused');
select throws_ok(pg_temp.review(4, 'work', 'done'), 'P0002', null, 'a message that does not exist is refused');
select results_eq(
  'select id, category, status from public.list_feedback()',
  $$ values
    (pg_temp.id(3), null, 'new'),
    (pg_temp.id(2), null, 'considering'),
    (pg_temp.id(1), 'people', 'done') $$,
  'unread messages come first and finished ones last'
);

-- A new message rewrites every row, which must not undo a review.
select set_config('test.pass', public.feedback_pass()::text, true);
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;
select lives_ok(
  format('select public.submit_feedback(%L, %L, %L)', current_setting('test.pass'), pg_temp.id(5), 'Five'),
  'Staff can still send a message'
);
select lives_ok(
  format('select public.submit_feedback(%L, %L, %L)', current_setting('test.pass'), pg_temp.id(1), 'One'),
  'sending a reviewed message again is fine'
);
reset role;
select results_eq(
  'select id, status from public.feedback order by id',
  $$ values
    (pg_temp.id(1), 'done'), (pg_temp.id(2), 'considering'),
    (pg_temp.id(3), 'new'), (pg_temp.id(5), 'new') $$,
  'a new message starts unread and the reviews stay'
);

-- Topics
set local role anon;
select lives_ok(
  format('select public.submit_feedback(%L, %L, %L, %L, %L)', current_setting('test.pass'), pg_temp.id(6), 'Six', 'other', '  Parking '),
  'Staff can name a topic of their own'
);
select throws_ok(
  format('select public.submit_feedback(%L, %L, %L, %L, %L)', current_setting('test.pass'), pg_temp.id(7), 'Seven', 'work', 'Parking'),
  '22023', null, 'a topic goes only with the other category'
);
select throws_ok(
  format('select public.submit_feedback(%L, %L, %L, %L, %L)', current_setting('test.pass'), pg_temp.id(7), 'Seven', 'other', repeat('a', 41)),
  '22023', null, 'a topic that is too long is refused'
);
reset role;
set local role authenticated;
select pg_temp.sign_in('{care_admin}');
select throws_ok(
  format('select public.review_feedback(%L, %L, %L, %L)', pg_temp.id(5), 'work', 'new', 'Parking'),
  '22023', null, 'admins too can name a topic only for the other category'
);
select lives_ok(
  format('select public.review_feedback(%L, %L, %L, %L)', pg_temp.id(5), 'other', 'new', 'Lunch'),
  'admins can name a topic'
);
select results_eq(
  $$ select id, topic from public.list_feedback() where topic is not null order by id $$,
  $$ values (pg_temp.id(5), 'Lunch'), (pg_temp.id(6), 'Parking') $$,
  'admins see the topics'
);

select * from finish();
rollback;
