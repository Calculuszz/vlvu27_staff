begin;
create extension if not exists pgtap with schema extensions;
select plan(27);

create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;
create function pg_temp.sign_in(person text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', person)::text, true);
$$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');
insert into private.staff (student_id, user_id) values
  ('6500000001', '00000000-0000-0000-0000-00000000000a'),
  ('6500000002', '00000000-0000-0000-0000-00000000000b');

insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
select id::uuid, round, pg_temp.today() + opens, pg_temp.today() + closes, '18:00', '[
  {"id":"mood","type":"image","prompt":"Mood?","required":true,"options":[{"id":"low","label":"Low","image":"battery-1"},{"id":"high","label":"High","image":"battery-5"}]},
  {"id":"why","type":"choice","prompt":"Why?","required":false,"multiple":true,"options":[{"id":"work","label":"Work"},{"id":"study","label":"Study"}]},
  {"id":"score","type":"score","prompt":"Score?","required":false,"max":5}
]'::jsonb
from (values
  ('00000000-0000-0000-0000-000000000001', 1, -20, -7),
  ('00000000-0000-0000-0000-000000000002', 2, -6, 7),
  ('00000000-0000-0000-0000-000000000003', 3, 8, 21)
) as rounds (id, round, opens, closes);

create function pg_temp.submit(answers text, round text default '2') returns text language sql as $$
  select format('select public.submit_survey(%L, %L)', '00000000-0000-0000-0000-00000000000' || round, answers);
$$;

-- Signed out
set local role anon;
select throws_ok('select * from public.current_survey()', '42501', null, 'signed-out visitors cannot read a survey');
select throws_ok(pg_temp.submit('{"mood":"low"}'), '42501', null, 'signed-out visitors cannot answer');

-- Staff A
reset role;
set local role authenticated;
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000a');

select results_eq(
  'select round, status, answered, remind, next_opens_on from public.current_survey()',
  $$ values (2, 'open', false, true, pg_temp.today() + 8) $$,
  'Staff see the open round, its pop-up and the next round'
);

select lives_ok($$ select public.survey_reminder_shown('00000000-0000-0000-0000-000000000002') $$, 'the pop-up is recorded');
select is((select remind from public.current_survey()), false, 'the pop-up does not return the same day');

reset role;
update public.survey_reminders set shown_on = shown_on - 1;
set local role authenticated;
select is((select remind from public.current_survey()), true, 'the pop-up returns once on a later day');
select lives_ok($$ select public.survey_reminder_shown('00000000-0000-0000-0000-000000000002') $$, 'the second pop-up is recorded');
reset role;
update public.survey_reminders set shown_on = shown_on - 1;
set local role authenticated;
select is((select remind from public.current_survey()), false, 'there is no third pop-up');
select is((select answered from public.current_survey()), false, 'a skipped round can still be answered');

select throws_ok(pg_temp.submit('{}'), '22023', null, 'a required answer cannot be missing');
select throws_ok(pg_temp.submit('{"mood":"other"}'), '22023', null, 'an unknown option is refused');
select throws_ok(pg_temp.submit('{"mood":["low"]}'), '22023', null, 'a single choice takes one option');
select throws_ok(pg_temp.submit('{"mood":"low","why":["work","work"]}'), '22023', null, 'an option counts once');
select throws_ok(pg_temp.submit('{"mood":"low","score":6}'), '22023', null, 'a score stays in its range');
select throws_ok(pg_temp.submit('{"mood":"low","user":"a"}'), '22023', null, 'nothing extra can be stored with an answer');
select throws_ok(pg_temp.submit('{"mood":"low"}', '1'), '55000', null, 'a closed round takes no answers');
select throws_ok(pg_temp.submit('{"mood":"low"}', '3'), '55000', null, 'a scheduled round takes no answers');

select lives_ok(pg_temp.submit('{"mood":"low","why":["study","work"],"score":2}'), 'Staff can answer the open round');
select is((select answered from public.current_survey()), true, 'an answered round says so');
select throws_ok(pg_temp.submit('{"mood":"high"}'), '23505', null, 'nobody can answer a round twice');

select is_empty('select * from public.survey_participants', 'Staff cannot read who answered');
select is_empty('select * from public.survey_responses', 'Staff cannot read answers');

-- Staff B
select pg_temp.sign_in('00000000-0000-0000-0000-00000000000b');
select lives_ok(pg_temp.submit('{"mood":"high"}'), 'another person can answer the same round');

reset role;
select results_eq(
  'select count(*)::integer from public.survey_participants union all select count(*)::integer from public.survey_responses',
  'values (2), (2)',
  'each person adds one name and one answer'
);
select is_empty('select * from public.survey_reminders', 'the pop-up date is gone once someone has answered');
select columns_are(
  'public', 'survey_participants', array['survey_id', 'user_id'],
  'the list of who answered holds no time and no answer ID'
);
select columns_are(
  'public', 'survey_responses', array['id', 'survey_id', 'answers', 'department'],
  'answers hold no user ID and no time'
);

select * from finish();
rollback;
