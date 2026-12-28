begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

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

-- Another admin
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000ad');
insert into private.staff (student_id, user_id) values ('6500000099', '00000000-0000-0000-0000-0000000000ad');
insert into private.staff_roles select id, 'buddy_admin' from private.staff where user_id = '00000000-0000-0000-0000-0000000000ad';
-- Nobody can give themselves a role: neither kind of metadata counts.
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000ad","app_metadata":{"roles":["care_admin"]},"user_metadata":{"roles":["care_admin"]}}', true);
set local role authenticated;

select throws_ok('select * from public.list_surveys()', '42501', null, 'other roles cannot list surveys');
select throws_ok(
  $$ select * from public.get_survey('00000000-0000-0000-0000-000000000001') $$,
  '42501', null, 'other roles cannot read a survey'
);
select throws_ok(
  $$ select public.save_survey(null, '2027-01-01', '2027-01-02', '18:00', pg_temp.questions('X')) $$,
  '42501', null, 'other roles cannot create a survey'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('survey-images', 'x.png') $$,
  '42501', null, 'other roles cannot upload survey images'
);

-- Mental Health admin
reset role;
insert into private.staff_roles select id, 'care_admin' from private.staff;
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
