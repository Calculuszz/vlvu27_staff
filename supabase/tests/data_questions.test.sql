begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;
-- Signs in someone on the Staff list. Runs as the owner, who may write to it.
create function pg_temp.sign_in(n integer, roles text[] default '{}') returns text language sql security definer as $$
  insert into private.staff (student_id, user_id) values ((6500000000 + n)::text, pg_temp.id(n)) on conflict do nothing;
  delete from private.staff_roles r using private.staff s where s.id = r.staff_id and s.user_id = pg_temp.id(n);
  insert into private.staff_roles select s.id, unnest(roles) from private.staff s where s.user_id = pg_temp.id(n);
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;

-- 1 and 2 are Staff, 3 is a Mental Health admin, 5 approves, 6 deletes.
insert into auth.users (id) select pg_temp.id(n) from unnest(array[1, 2, 3, 5, 6]) n;
insert into private.data_keepers values ('approver', pg_temp.id(5), 'Head'), ('admin', pg_temp.id(6), 'Admin');
delete from public.surveys;

select columns_are(
  'public', 'data_questions', array['id', 'user_id', 'question', 'asked_on', 'number', 'answer', 'answered_on'],
  'nothing says which page someone came from'
);
select col_type_is('public', 'data_questions', 'asked_on', 'date', 'only the day is kept');

-- Signed out
set local role anon;
select throws_ok($$ select public.ask_data_question(pg_temp.id(1), 'Hi') $$, '42501', null, 'signed-out visitors cannot ask');
select throws_ok('select * from public.my_data_questions()', '42501', null, 'nor read');
select throws_ok('select * from public.list_data_questions()', '42501', null, 'nor list');
select throws_ok($$ select public.answer_data_question(pg_temp.id(1), 'Hi') $$, '42501', null, 'nor answer');
reset role;

-- Staff
select pg_temp.sign_in(1);
set local role authenticated;
select throws_ok($$ select public.ask_data_question(gen_random_uuid(), E' \n ') $$, '22023', null, 'a question needs words');
select throws_ok($$ select public.ask_data_question(gen_random_uuid(), repeat('a', 1001)) $$, '22023', null, 'and has a limit');
select public.ask_data_question(pg_temp.id(1), ' When is my data deleted after the project? ');
select public.ask_data_question(pg_temp.id(1), 'When is my data deleted after the project?');
select results_eq(
  'select question, asked_on - pg_temp.today(), answer from public.my_data_questions()',
  $$ values ('When is my data deleted after the project?', 0, null::text) $$,
  'sending again keeps one question'
);
select public.ask_data_question(gen_random_uuid(), 'More') from generate_series(1, 4);
select throws_ok($$ select public.ask_data_question(gen_random_uuid(), 'Sixth') $$, '54000', null, 'five may wait at a time');
select is_empty('select * from public.data_questions', 'the table shows nothing directly, not even their own');
select throws_ok('select * from public.list_data_questions()', '42501', null, 'Staff cannot read what others ask');
select throws_ok($$ select public.answer_data_question(pg_temp.id(1), 'Mine') $$, '42501', null, 'or answer');
select pg_temp.sign_in(2);
select is_empty('select * from public.my_data_questions()', 'other Staff see nothing');
reset role;
delete from public.data_questions where question = 'More';

-- Admins
select pg_temp.sign_in(2);
set local role authenticated;
select public.ask_data_question(pg_temp.id(2), 'Who reads this?');
select pg_temp.sign_in(3, '{care_admin}');
select throws_ok($$ select public.answer_data_question(pg_temp.id(1), ' ') $$, '22023', null, 'an answer needs words');
select throws_ok($$ select public.answer_data_question(pg_temp.id(9), 'Hi') $$, 'P0002', null, 'only questions that exist are answered');
select public.answer_data_question(pg_temp.id(1), 'First');
select public.answer_data_question(pg_temp.id(1), ' Within 30 days. ');
select results_eq(
  'select question, answer from public.list_data_questions()',
  $$ values ('When is my data deleted after the project?', 'Within 30 days.'), ('Who reads this?', null::text) $$,
  'the oldest comes first'
);
select is_empty(
  $$ select from public.list_data_questions() q where to_jsonb(q)::text ~ '"user' $$,
  'the list does not say who asked'
);
select throws_ok(
  $$ select public.save_change(gen_random_uuid(), 'When is my data deleted after the project?', 'Done', true, true) $$,
  '23514', null, 'a published summary cannot quote a question'
);
select pg_temp.sign_in(1);
select results_eq('select answer from public.my_data_questions()', $$ values ('Within 30 days.') $$, 'the answer reaches the one who asked');
reset role;

-- After the project
insert into private.project (ends_on) values (pg_temp.today() - 1);
select pg_temp.sign_in(5);
set local role authenticated;
select public.approve_deletion('project', 'all');
select pg_temp.sign_in(6);
select public.delete_data('project', 'all');
select is((select (counts ->> 'questions')::integer from public.list_deletions()), 2, 'the record counts the questions');
select is_empty('select * from public.list_deletion_items()', 'nothing else waits');
reset role;
select is_empty('select * from public.data_questions', 'questions and answers are gone');
insert into public.data_questions (id, user_id, question) values (pg_temp.id(1), pg_temp.id(1), 'Late');
select results_eq('select kind, status from private.deletion_items()', $$ values ('project', 'waiting') $$, 'a late question needs a new approval');
delete from auth.users where id = pg_temp.id(1);
select is_empty('select * from public.data_questions', 'questions go with the account');

select * from finish();
rollback;
