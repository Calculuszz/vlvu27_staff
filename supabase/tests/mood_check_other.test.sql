begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create function pg_temp.valid(answers jsonb) returns boolean language sql as $$
  select private.valid_survey_answers('[
    {"id":"many","type":"choice","prompt":"Why?","required":false,"multiple":true,"options":[{"id":"work","label":"งาน"},{"id":"other","label":"อื่น ๆ"}]},
    {"id":"one","type":"choice","prompt":"Why?","required":false,"multiple":false,"options":[{"id":"work","label":"งาน"},{"id":"other","label":" อื่นๆ"}]},
    {"id":"text","type":"text","prompt":"More?","required":false}
  ]', answers);
$$;

select ok(pg_temp.valid('{"many":["work","other"],"many:other":"ย้ายหอ"}'), 'a text can go with "อื่น ๆ" among several options');
select ok(pg_temp.valid('{"one":"other","one:other":"ย้ายหอ"}'), 'a text can go with "อื่นๆ" as the only option');
select ok(pg_temp.valid('{"many":["other"]}'), 'the text can be left out');
select ok(not pg_temp.valid('{"many":["work"],"many:other":"x"}'), 'a text needs "อื่น ๆ" to be picked');
select ok(not pg_temp.valid('{"many:other":"x"}'), 'a text needs an answer');
select ok(not pg_temp.valid('{"many":["other"],"many:other":"  "}'), 'an empty text is refused');
select ok(not pg_temp.valid(jsonb_build_object('one', 'other', 'one:other', repeat('x', 101))), 'a long text is refused');
select ok(not pg_temp.valid('{"one":"other","one:other":["x"]}'), 'only text can be typed');
select ok(not pg_temp.valid('{"text":"hi","text:other":"x"}'), 'other kinds of question take no extra text');

insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
values ('00000000-0000-0000-0000-000000000001', 1, current_date - 20, current_date - 7, '18:00',
  '[{"id":"why","type":"choice","prompt":"Why?","required":true,"multiple":true,"options":[{"id":"work","label":"งาน"},{"id":"other","label":"อื่น ๆ"}]}]');
insert into public.survey_responses (survey_id, answers, department)
select '00000000-0000-0000-0000-000000000001', answers, 'Workshop'
from (values ('{"why":["other"]}'::jsonb), ('{"why":["work","other"]}'), ('{"why":["other"]}')) as given (answers);
insert into private.survey_texts (survey_id, question_id, body)
select '00000000-0000-0000-0000-000000000001', 'why', body from unnest(array['b', 'a']) body;

insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000ad');
insert into private.staff (student_id, user_id) values ('6500000099', '00000000-0000-0000-0000-0000000000ad');
insert into private.staff_roles select id, 'care_admin' from private.staff where user_id = '00000000-0000-0000-0000-0000000000ad';
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000ad"}', true);
set local role authenticated;
select is(
  (select results -> 'why' from public.survey_results()),
  '{"answered": 3, "counts": {"work": 1, "other": 3}, "texts": ["a", "b"]}'::jsonb,
  'admins see what was typed, sorted, next to the counts'
);
select is(
  (select departments #> '{0,results,why}' from public.survey_results()),
  '{"answered": 3, "counts": {"work": 1, "other": 3}}'::jsonb,
  'a department leaves out what was typed'
);
reset role;
select is(private.is_other_option('{"label":"เรื่องอื่น"}'), false, 'only a label that starts with อื่น counts');

select * from finish();
rollback;
