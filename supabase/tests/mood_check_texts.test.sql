begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.submit(person integer, answers jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(person)
  )::text, true);
  select public.submit_survey(pg_temp.id(2), answers);
$$;

insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 3) n;
insert into private.staff (student_id, department, user_id)
select (6500000000 + n)::text, 'Workshop', pg_temp.id(n) from generate_series(1, 3) n;
insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions) values (
  pg_temp.id(2), 2, current_date - 7, current_date + 7, '18:00',
  '[{"id":"mood","type":"score","prompt":"Mood?","required":true,"max":5},
    {"id":"why","type":"choice","prompt":"Why?","required":false,"multiple":true,"options":[{"id":"work","label":"งาน"},{"id":"other","label":"อื่น ๆ"}]},
    {"id":"text","type":"text","prompt":"More?","required":false}]'
);

set local role authenticated;
select pg_temp.submit(1, '{"mood":1,"why":["work","other"],"why:other":" Moving house ","text":"Tired"}');
select pg_temp.submit(2, '{"mood":4,"text":"Fine"}');
select pg_temp.submit(3, '{"mood":5}');
select throws_ok('select * from private.survey_texts', '42501', null, 'nobody can read the texts directly');
reset role;

select results_eq(
  'select answers, department from public.survey_responses order by answers -> ''mood''',
  $$ values ('{"mood":1,"why":["work","other"]}'::jsonb, 'Workshop'), ('{"mood":4}', 'Workshop'), ('{"mood":5}', 'Workshop') $$,
  'the answers keep the department, without anything typed'
);
select results_eq(
  'select question_id, body from private.survey_texts order by 1, 2',
  $$ values ('text', 'Fine'), ('text', 'Tired'), ('why', 'Moving house') $$,
  'the texts are kept on their own, and stay when more people answer'
);
select columns_are(
  'private', 'survey_texts', array['id', 'survey_id', 'question_id', 'body'],
  'a text holds no department, no person, no time and no answer ID'
);
select is_empty(
  'select from private.survey_texts t join public.survey_responses r on r.id = t.id',
  'and its own ID is not that of an answer'
);

update public.surveys set closes_on = current_date - 1;
insert into private.staff_roles select id, 'care_admin' from private.staff where user_id = pg_temp.id(3);
select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(3))::text, true);
set local role authenticated;
select is(
  (select results from public.survey_results() where round = 2),
  '{"mood":{"answered":3,"counts":{"1":1,"4":1,"5":1}},
    "why":{"answered":1,"counts":{"work":1,"other":1},"texts":["Moving house"]},
    "text":{"answered":2,"texts":["Fine","Tired"]}}'::jsonb,
  'admins see the same results as before'
);
select is(
  (select departments from public.survey_results() where round = 2),
  '[{"name":"Workshop","responses":3,"results":{
    "mood":{"answered":3,"counts":{"1":1,"4":1,"5":1}},
    "why":{"answered":1,"counts":{"work":1,"other":1}}}}]'::jsonb,
  'and so for each department, without the texts'
);
reset role;

delete from public.survey_responses where answers ->> 'mood' = '5';
select is((select count(*) from private.survey_texts), 3::bigint, 'the texts do not follow a single answer');
truncate public.survey_responses;
select is_empty('select * from private.survey_texts', 'deleting every answer deletes the texts too');
select is(private.text_key('{"id":"a","type":"choice"}'), 'a:other', 'the text of a choice is sent next to it');

select * from finish();
rollback;
