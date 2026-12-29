begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;

insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
select id::uuid, round, pg_temp.today() + opens, pg_temp.today() + closes, '18:00', '[
  {"id":"mood","type":"image","prompt":"Mood?","required":true,"options":[{"id":"low","label":"Low","image":"battery-1"},{"id":"high","label":"High","image":"battery-5"}]},
  {"id":"why","type":"choice","prompt":"Why?","required":false,"multiple":true,"options":[{"id":"work","label":"Work"},{"id":"study","label":"Study"}]},
  {"id":"score","type":"score","prompt":"Score?","required":false,"max":5},
  {"id":"text","type":"text","prompt":"More?","required":false}
]'::jsonb - case round when 1 then 3 else 2 end
from (values
  ('00000000-0000-0000-0000-000000000001', 1, -40, -27),
  ('00000000-0000-0000-0000-000000000002', 2, -20, -7),
  ('00000000-0000-0000-0000-000000000003', 3, -6, 7),
  ('00000000-0000-0000-0000-000000000004', 4, -60, -47)
) as rounds (id, round, opens, closes);

-- Round 1 has 5 answers, round 2 has 4, round 3 is still open with 6 and
-- nobody answered round 4.
insert into public.survey_responses (survey_id, answers) values
  ('00000000-0000-0000-0000-000000000001', '{"mood":"low","why":["work","study"],"score":2}'),
  ('00000000-0000-0000-0000-000000000001', '{"mood":"low","why":["work"]}'),
  ('00000000-0000-0000-0000-000000000001', '{"mood":"low","score":2}'),
  ('00000000-0000-0000-0000-000000000001', '{"mood":"high","score":5}'),
  ('00000000-0000-0000-0000-000000000001', '{"mood":"high"}');
insert into public.survey_responses (survey_id, answers)
select '00000000-0000-0000-0000-000000000002', '{"mood":"low"}' from generate_series(1, 4);
insert into private.survey_texts (survey_id, question_id, body)
select '00000000-0000-0000-0000-000000000002', 'text', body from unnest(array['b', 'a', 'd', 'c']) body;
insert into public.survey_responses (survey_id, answers)
select '00000000-0000-0000-0000-000000000003', '{"mood":"low"}' from generate_series(1, 6);

-- Staff without the role
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000ad');
insert into private.staff (student_id, user_id) values ('6500000099', '00000000-0000-0000-0000-0000000000ad');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;
select throws_ok('select * from public.survey_results()', '42501', null, 'Staff cannot see results');

-- Admin
reset role;
insert into private.staff_roles select id, 'admin' from private.staff;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;
select results_eq(
  'select round, response_count, results is not null from public.survey_results()',
  'values (4, null::integer, false), (2, 4, true), (1, 5, true)',
  'only closed rounds are listed, however few people answered'
);
select is(
  (select results from public.survey_results() where round = 1),
  '{
    "mood": {"answered": 5, "counts": {"low": 3, "high": 2}},
    "why": {"answered": 2, "counts": {"work": 2, "study": 1}},
    "score": {"answered": 3, "counts": {"2": 2, "5": 1}}
  }'::jsonb,
  'each question is counted on its own'
);
select throws_ok(
  $$ select private.question_tally('00000000-0000-0000-0000-000000000002', '{"id":"mood"}') $$,
  '42501', null, 'an admin cannot count a round directly'
);
select throws_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000001', pg_temp.today() - 40, pg_temp.today() + 1, '18:00', (select questions from public.get_survey('00000000-0000-0000-0000-000000000001'))) $$,
  '55006', null, 'a round cannot reopen once its results are shown'
);
select lives_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000001', pg_temp.today() - 40, pg_temp.today() - 27, '18:00', (select questions from public.get_survey('00000000-0000-0000-0000-000000000001'))) $$,
  'saving such a round without a change is fine'
);
-- Rounds cannot overlap, so round 3 makes way for the next one.
reset role;
update public.surveys set opens_on = pg_temp.today() + 2, closes_on = pg_temp.today() + 9 where round = 3;
set local role authenticated;
select lives_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000004', pg_temp.today() - 60, pg_temp.today() + 1, '18:00', (select questions from public.get_survey('00000000-0000-0000-0000-000000000004'))) $$,
  'a round nobody answered can reopen'
);
select is(
  (select count(*)::integer from public.survey_results() where round = 4), 0,
  'a reopened round is no longer listed'
);

-- One answer, and round 4 closes again
reset role;
insert into public.survey_responses (survey_id, answers)
values ('00000000-0000-0000-0000-000000000004', '{"mood":"low"}');
set local role authenticated;
select lives_ok(
  $$ select public.save_survey('00000000-0000-0000-0000-000000000004', pg_temp.today() - 60, pg_temp.today() - 1, '18:00', (select questions from public.get_survey('00000000-0000-0000-0000-000000000004'))) $$,
  'an open round can close early'
);
select is(
  (select results -> 'text' from public.survey_results() where round = 2),
  '{"answered": 4, "texts": ["a", "b", "c", "d"]}'::jsonb,
  'short texts are sorted, not in the order they arrived'
);
select is(
  (select results #> '{mood,counts}' from public.survey_results() where round = 2),
  '{"low": 4}'::jsonb,
  'an option nobody picked is left out'
);
select is_empty('select * from public.survey_responses', 'an admin still cannot read single answers');

select * from finish();
rollback;
