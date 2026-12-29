begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

create function pg_temp.questions(prompt text) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('id', 'q1', 'type', 'score', 'prompt', prompt, 'required', true, 'max', 5)
  );
$$;

insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
values (
  '00000000-0000-0000-0000-000000000001',
  1,
  (now() at time zone 'Asia/Bangkok')::date,
  (now() at time zone 'Asia/Bangkok')::date + 1,
  '18:00',
  pg_temp.questions('How are you?')
);

-- Staff without the role
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000ad');
insert into private.staff (student_id, user_id) values ('6500000099', '00000000-0000-0000-0000-0000000000ad');
-- Nobody can give themselves a role: neither kind of metadata counts.
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000ad","app_metadata":{"roles":["admin"]},"user_metadata":{"roles":["admin"]}}', true);
set local role authenticated;

select throws_ok('select * from public.list_surveys()', '42501', null, 'Staff cannot list surveys');
select throws_ok(
  $$ select * from public.get_survey('00000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'Staff cannot read a survey'
);
select throws_ok(
  $$ select public.save_survey(null, '2027-01-01', '2027-01-02', '18:00', pg_temp.questions('X')) $$,
  '42501', null, 'Staff cannot create a survey'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('survey-images', 'x.png') $$,
  '42501', null, 'Staff cannot upload survey images'
);

-- Admin
reset role;
insert into private.staff_roles select id, 'admin' from private.staff;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;

select results_eq(
  'select round, status, question_count, response_count from public.list_surveys()',
  $$ values (1, 'open', 1, 0) $$,
  'an admin sees the round that is open'
);
select lives_ok(
  $$ select public.save_survey(null, '2099-01-01', '2099-01-14', '18:00', pg_temp.questions('Next?')) $$,
  'an admin can create a survey'
);
select results_eq(
  'select round, status from public.list_surveys()',
  $$ values (2, 'scheduled'), (1, 'open') $$,
  'a new survey becomes the next round'
);

-- Rounds that overlap. Round 2 is open until 14 January 2099, 18:00.
select throws_ok(
  $$ select public.save_survey(null, '2099-01-14', '2099-01-20', '18:00', pg_temp.questions('X')) $$,
  '23P01', 'The dates overlap with another round', 'a new round cannot open before the last one closes'
);
select throws_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000001', '2098-12-01', '2099-02-01', '18:00', pg_temp.questions('How are you?')) $$,
  '23P01', null, 'nor can a round be moved over another'
);
select is((select count(*) from public.list_surveys()), 2::bigint, 'a refused round is not saved');
select lives_ok(
  $$ select public.save_survey(null, '2099-01-15', '2099-01-28', '18:00', pg_temp.questions('X')) $$,
  'a round can open the day after'
);
select lives_ok(
  $$ select public.save_survey(id, '2099-01-16', '2099-01-28', '18:00', pg_temp.questions('X')) from public.list_surveys() where round = 3 $$,
  'a round does not overlap with itself'
);
reset role;
delete from public.surveys where round = 3;
insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions) values
  ('00000000-0000-0000-0000-000000000003', 3, '2099-01-10', '2099-01-20', '18:00', pg_temp.questions('X'));
set local role authenticated;
select lives_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000003', '2099-01-10', '2099-01-20', '18:00', pg_temp.questions('Y')) $$,
  'rounds that already overlapped can still get new questions'
);
reset role;
delete from public.surveys where round = 3;
insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
select '00000000-0000-0000-0000-000000000003', 3, today - 10, today - 1, '18:00', pg_temp.questions('X')
from (select (now() at time zone 'Asia/Bangkok')::date) t (today);
set local role authenticated;
select lives_ok(
  $$ select public.save_survey(id, opens_on - 5, closes_on, closes_at, pg_temp.questions('How are you?')) from public.list_surveys() where round = 1 $$,
  'a round that has closed is not in the way'
);
reset role;
delete from public.surveys where round = 3;
set local role authenticated;
select throws_ok(
  $$ select public.save_survey(null, '2027-01-02', '2027-01-01', '18:00', pg_temp.questions('X')) $$,
  '23514', null, 'a survey cannot close before it opens'
);
select throws_ok(
  $$ select public.save_survey(null, '2027-01-01', '2027-01-02', '18:00', '[]') $$,
  '23514', null, 'a survey needs a question'
);
select throws_ok(
  $$ select public.save_survey(null, '2027-01-01', '2027-01-02', '18:00', '[{"id":"q","type":"image","prompt":"X","required":true,"options":[{"id":"a","label":"A"},{"id":"b","label":"B"}]}]') $$,
  '23514', null, 'picture options need a picture'
);
select lives_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000001', '2026-01-01', '2026-01-02', '18:00', pg_temp.questions('Changed')) $$,
  'questions can change before the first answer'
);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('survey-images', 'x.png') $$,
  'an admin can upload survey images'
);
select is_empty('select * from public.survey_responses', 'an admin cannot read answers directly');

reset role;
insert into public.survey_responses (survey_id, answers)
values ('00000000-0000-0000-0000-000000000001', '{"q1":4}'), ('00000000-0000-0000-0000-000000000001', '{"q1":5}');
set local role authenticated;

select results_eq(
  $$ select status, response_count from public.list_surveys() where round = 1 $$,
  $$ values ('closed', 2) $$,
  'an admin sees how many people answered'
);
select throws_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000001', '2026-01-01', '2026-01-02', '18:00', pg_temp.questions('Again')) $$,
  '55000', null, 'questions are locked after the first answer'
);
select throws_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000001', '2026-01-01', '2026-02-02', '17:00', pg_temp.questions('Changed')) $$,
  '55006', null, 'the dates are locked once a closed round has an answer'
);

reset role;
select columns_are(
  'public', 'survey_responses', array['id', 'survey_id', 'answers', 'department'],
  'answers hold no user ID and no time'
);

select * from finish();
rollback;
