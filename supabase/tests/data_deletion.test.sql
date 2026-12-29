begin;
create extension if not exists pgtap with schema extensions;
select plan(49);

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

-- 1 to 4 are Staff, 5 approves, 6 deletes, 7 is an admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 7) n;
insert into private.data_keepers values ('approver', pg_temp.id(5), 'Head'), ('admin', pg_temp.id(6), 'Admin');
select throws_ok($$ update private.data_keepers set user_id = pg_temp.id(5) where duty = 'admin' $$, '23505', null, 'nobody approves their own deletion');

-- Round 1 is closed, round 2 is open.
delete from public.surveys;
insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
select pg_temp.id(n), n, pg_temp.today() - 30 + n * 14, pg_temp.today() - 17 + n * 14, '00:00',
  '[{"id":"q","type":"score","prompt":"How are you?","required":true,"max":5},
    {"id":"t","type":"text","prompt":"Anything else?","required":false}]'
from generate_series(1, 2) n;
insert into public.survey_participants select pg_temp.id(1), pg_temp.id(n) from generate_series(1, 2) n;
insert into public.survey_participants values (pg_temp.id(2), pg_temp.id(1));
insert into public.survey_reminders (survey_id, user_id, shown_on) values (pg_temp.id(1), pg_temp.id(3), pg_temp.today() - 10);
insert into public.survey_responses (survey_id, answers, department) values
  (pg_temp.id(1), '{"q":4}', 'Workshop'),
  (pg_temp.id(1), '{"q":2}', null),
  (pg_temp.id(2), '{"q":5}', null);
insert into private.survey_texts (survey_id, question_id, body) values (pg_temp.id(1), 't', 'Typed words');
insert into public.feedback (id, message) values (gen_random_uuid(), 'A message');

-- Two requests were closed 30 days ago, one 29 days ago, and one is open.
insert into public.support_requests (user_id, topic, channel, contact, closed_at) values
  (pg_temp.id(1), 'mind', 'line', 'one', now() - interval '30 days'),
  (pg_temp.id(2), 'mind', 'line', 'two', now() - interval '30 days'),
  (pg_temp.id(3), 'mind', 'line', 'three', now() - interval '29 days'),
  (pg_temp.id(4), 'mind', 'line', 'four', null);
insert into private.support_views (request_id, viewer_name, channel)
select id, 'HR', 'line' from public.support_requests where contact = 'one';
select set_config('test.due', pg_temp.today()::text, true);

-- Who may do what
select pg_temp.sign_in(7, '{admin}');
set local role authenticated;
select is_empty('select * from public.my_deletion_duty()', 'other admins have no duty');
select throws_ok('select * from public.list_deletion_items()', '42501', null, 'they see no list');
select throws_ok('select * from public.list_deletions()', '42501', null, 'nor the record');
select throws_ok($$ select public.approve_deletion('requests', current_setting('test.due')) $$, '42501', null, 'they cannot approve');
select throws_ok($$ select public.delete_data('requests', current_setting('test.due')) $$, '42501', null, 'or delete');
select throws_ok('select * from private.data_keepers', '42501', null, 'the two people cannot be read');
select throws_ok('select * from private.deletion_items()', '42501', null, 'the internal list cannot be called');
reset role;
set local role anon;
select throws_ok('select * from public.list_deletion_items()', '42501', null, 'signed-out visitors see no list');
select throws_ok($$ select public.delete_data('project', 'all') $$, '42501', null, 'and cannot delete');
reset role;

-- Before the project has a last day
select pg_temp.sign_in(6);
set local role authenticated;
select results_eq(
  'select kind, round, requests, from_day - pg_temp.today(), status from public.list_deletion_items()',
  $$ values ('participants', 1, null, -3, 'waiting'), ('requests', null, 2, 0, 'waiting'),
    ('requests', null, 1, 1, 'early'), ('project', null, null, null, 'early') $$,
  'only closed rounds and requests closed 30 days ago are due'
);
select throws_ok($$ select public.delete_data('requests', current_setting('test.due')) $$, '55000', null, 'nothing is deleted without approval');
select throws_ok($$ select public.approve_deletion('requests', current_setting('test.due')) $$, '42501', null, 'the admin cannot approve');
select results_eq('select * from public.my_deletion_duty()', $$ values ('admin', 0) $$, 'nothing waits for the admin yet');
reset role;
select pg_temp.sign_in(5);
set local role authenticated;
select results_eq('select * from public.my_deletion_duty()', $$ values ('approver', 2) $$, 'two sets wait for the head of HR');
select throws_ok($$ select public.approve_deletion('project', 'all') $$, '55000', null, 'nothing is approved before it is due');
select throws_ok($$ select public.approve_deletion('requests', (current_setting('test.due')::date + 1)::text) $$, '55000', null, 'not even a day early');
select public.approve_deletion('requests', current_setting('test.due'));
select public.approve_deletion('participants', pg_temp.id(1)::text);
select throws_ok($$ select public.delete_data('requests', current_setting('test.due')) $$, '42501', null, 'the head of HR cannot delete');
reset role;
select is((select count(*) from public.support_requests), 4::bigint, 'approving deletes nothing');

-- Deleting
select pg_temp.sign_in(6);
set local role authenticated;
select results_eq('select * from public.my_deletion_duty()', $$ values ('admin', 2) $$, 'two sets wait for the admin');
select public.delete_data('requests', current_setting('test.due'));
select public.delete_data('participants', pg_temp.id(1)::text);
select throws_ok($$ select public.delete_data('participants', pg_temp.id(1)::text) $$, '55000', null, 'nothing is deleted twice');
select results_eq(
  'select kind, round, counts, approver, deleter from public.list_deletions() order by id',
  $$ values ('requests', null, '{"requests":2}'::jsonb, 'Head', 'Admin'), ('participants', 1, '{"people":2}', 'Head', 'Admin') $$,
  'the record says what was deleted, how much, and by whom'
);
reset role;
select results_eq('select contact from public.support_requests order by 1', $$ values ('four'), ('three') $$, 'the other requests stay');
select results_eq('select viewer_name, request_id from private.support_views', $$ values ('HR', null::uuid) $$, 'so does the record of who looked');
select results_eq('select survey_id from public.survey_participants', 'select pg_temp.id(2)', 'the list of the open round stays');
select is_empty('select * from public.survey_reminders', 'the reminders of the closed round are gone');
select is((select count(*) from public.survey_responses), 3::bigint, 'and no answer is touched');

-- The project ended yesterday, but a round is still open.
insert into private.project (ends_on) values (pg_temp.today() - 1);
select pg_temp.sign_in(5);
set local role authenticated;
select results_eq(
  'select kind, requests, open_requests, by_day - pg_temp.today(), status from public.list_deletion_items()',
  $$ values ('requests', 1, 0, 1, 'early'), ('leftovers', 1, 1, 29, 'waiting'), ('project', null, null, 29, 'unfinished') $$,
  'open requests are due as well, and answers once the last round closes'
);
reset role;
select set_config('test.results', (
  select jsonb_agg(d.departments)::text from public.surveys s, private.survey_summary(s) d where s.round = 1
), true);
update public.surveys set closes_on = pg_temp.today() - 1 where round = 2;
select pg_temp.sign_in(5);
set local role authenticated;
select public.approve_deletion('project', 'all');
select public.approve_deletion('leftovers', 'all');
reset role;
-- Someone asks for HR after the approval.
insert into public.support_requests (user_id, topic, channel, contact, requested_at)
values (pg_temp.id(1), 'mind', 'line', 'late', now() + interval '1 minute');
select pg_temp.sign_in(6);
set local role authenticated;
select results_eq(
  $$ select requests, open_requests, status from public.list_deletion_items() where kind = 'leftovers' $$,
  $$ values (1, 1, 'approved') $$, 'an approval covers only the requests from before it'
);
select public.delete_data('project', 'all');
select public.delete_data('leftovers', 'all');
select is((select counts from public.list_deletions() where kind = 'leftovers'), '{"requests":1}'::jsonb, 'the record counts only those');
select results_eq(
  $$ select requests, status from public.list_deletion_items() where kind = 'leftovers' $$,
  $$ values (1, 'waiting') $$, 'a later request waits for its own approval'
);
select throws_ok($$ select public.delete_data('leftovers', 'all') $$, '55000', null, 'and stays until then');
reset role;
select isnt_empty($$ select from public.support_requests where contact = 'late' $$, 'so HR can still answer it');
-- An approval is left over when its only request is taken back.
insert into private.deletion_approvals values ('leftovers', 'all', 'Head', now());
select pg_temp.sign_in(5);
set local role authenticated;
select lives_ok($$ select public.approve_deletion('leftovers', 'all') $$, 'an old approval does not stand in the way of a new one');
reset role;
update private.deletion_approvals set approved_at = now() + interval '2 minutes';
select pg_temp.sign_in(6);
set local role authenticated;
select lives_ok($$ select public.delete_data('leftovers', 'all') $$, 'which then covers the later request');
select results_eq(
  $$ select counts from public.list_deletions() where kind = 'project' $$,
  $$ values ('{"answers":3,"messages":1,"thanks":0,"pictures":0,"drafts":0,"questions":0}'::jsonb) $$, 'the record counts answers and messages'
);
select results_eq('select kind from public.list_deletion_items()', $$ values ('participants'), ('requests') $$, 'the set is done until something new comes in');
reset role;
select is((select count(*) from public.survey_responses) + (select count(*) from private.survey_texts) + (select count(*) from public.feedback), 0::bigint, 'no answer, text or message is left');
select results_eq('select contact from public.support_requests', $$ values ('three') $$, 'a request closed during the project waits for its own day');
select is_empty($$ select * from private.survey_summaries k where k::text like '%Typed%' $$, 'the summary holds nothing that people typed');

-- The summary
select pg_temp.sign_in(7, '{admin}');
set local role authenticated;
select results_eq(
  'select round, response_count, results from public.survey_results()',
  $$ values (2, 1, '{"q":{"answered":1,"counts":{"5":1}},"t":{"answered":0}}'::jsonb),
    (1, 2, '{"q":{"answered":2,"counts":{"2":1,"4":1}},"t":{"answered":1}}') $$,
  'the results stay, without what people typed'
);
select is(
  (select jsonb_agg(departments)::text from public.survey_results() where round = 1),
  current_setting('test.results'), 'the departments stay as they were'
);
select results_eq('select round, response_count from public.list_surveys()', 'values (2, 1), (1, 2)', 'the number of answers stays');
select throws_ok(
  $$ select public.save_survey(pg_temp.id(1), s.opens_on, s.closes_on, s.closes_at, s.questions - 1) from public.get_survey(pg_temp.id(1)) s $$,
  '55000', null, 'the questions stay locked'
);
select throws_ok(
  $$ select public.save_survey(pg_temp.id(1), s.opens_on, s.closes_on + 90, s.closes_at, s.questions) from public.get_survey(pg_temp.id(1)) s $$,
  '55006', null, 'and so do the dates'
);
reset role;

-- After the project
select private.add_next_survey();
select is((select count(*) from public.surveys), 2::bigint, 'no round opens after the project');
update private.project set ends_on = pg_temp.today() + 60;
select private.add_next_survey();
select is((select count(*) from public.surveys), 3::bigint, 'one does before its end');
insert into public.feedback (id, message) values (gen_random_uuid(), 'Too late');
update private.project set ends_on = pg_temp.today() - 31;
select pg_temp.sign_in(5);
set local role authenticated;
select results_eq(
  $$ select status, overdue from public.list_deletion_items() where kind = 'project' $$,
  $$ values ('waiting', true) $$, 'a late message is due again, with a new approval'
);
reset role;
select is_empty($$ select * from cron.job where command ~* 'delete' $$, 'nothing is deleted without the two people');

select * from finish();
rollback;
