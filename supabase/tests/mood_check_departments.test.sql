begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;
create function pg_temp.fill(round integer, department text, people integer) returns void language sql as $$
  insert into public.survey_responses (survey_id, answers, department)
  select ('00000000-0000-0000-0000-00000000000' || fill.round)::uuid, '{"score":4,"text":"hi"}', fill.department
  from generate_series(1, people);
$$;
create function pg_temp.shown(round integer) returns text language sql as $$
  select string_agg(d ->> 'name' || ' ' || (d ->> 'responses'), ', ')
  from public.survey_results() r, jsonb_array_elements(r.departments) d
  where r.round = shown.round;
$$;
create function pg_temp.sign_in(person text) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', '00000000-0000-0000-0000-00000000000' || person
  )::text, true);
$$;

-- B comes before A here, to check that the list's own order is used.
insert into private.departments (name, position) values ('B', 101), ('A', 102), ('C', 103);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c');
insert into private.staff (student_id, department, user_id) values
  ('6500000001', 'Event', '00000000-0000-0000-0000-00000000000a'),
  ('6500000002', 'Workshop', '00000000-0000-0000-0000-00000000000b'),
  ('6500000003', null, '00000000-0000-0000-0000-00000000000c');
insert into private.staff_roles select id, 'care_admin' from private.staff where student_id = '6500000003';

-- Rounds 1 and 6 are open, the others are closed.
insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
select
  ('00000000-0000-0000-0000-00000000000' || round)::uuid, round,
  pg_temp.today() - 20, pg_temp.today() + case when round in (1, 6) then 7 else -7 end, '18:00',
  '[{"id":"score","type":"score","prompt":"Score?","required":true,"max":5},{"id":"text","type":"text","prompt":"More?","required":false}]'
from generate_series(1, 6) round;

-- Staff answer
set local role authenticated;
select pg_temp.sign_in('a');
select public.submit_survey('00000000-0000-0000-0000-000000000001', '{"score":3}');
select public.submit_survey('00000000-0000-0000-0000-000000000006', '{"score":3}');
select pg_temp.sign_in('b');
select public.submit_survey('00000000-0000-0000-0000-000000000006', '{"score":3}');
select pg_temp.sign_in('c');
select public.submit_survey('00000000-0000-0000-0000-000000000006', '{"score":3}');
select throws_ok('select * from private.departments', '42501', null, 'the list is not open to everyone');
reset role;
select is((select count(*)::integer from private.departments where position between 1 and 99), 34, 'every department in the chart is listed');
select is(
  (select count(*)::integer from private.departments where position < 100 and part_of is null), 24,
  'the small ones are grouped, which leaves 24 to choose from'
);
select is(
  (select department from public.survey_responses where survey_id = '00000000-0000-0000-0000-000000000001'),
  null, 'the first round stores no department'
);
select results_eq(
  $$ select department from public.survey_responses where survey_id = '00000000-0000-0000-0000-000000000006' order by 1 $$,
  $$ values ('Workshop'), ('ทีมบริหาร'), (null) $$,
  'later rounds store the department on the Staff list, the group for a small one, or nothing when it is unknown'
);
select set_config('request.jwt.claims', '{}', true);
select is(private.my_department(), null, 'someone without a department has none');

-- 3 and 4 have small departments, and 5 has only a few answers.
select pg_temp.fill(2, 'A', 5), pg_temp.fill(2, 'B', 6);
select pg_temp.fill(3, 'A', 5), pg_temp.fill(3, 'B', 6), pg_temp.fill(3, 'C', 1);
select pg_temp.fill(4, 'A', 5), pg_temp.fill(4, 'B', 2), pg_temp.fill(4, null, 3);
select pg_temp.fill(5, 'A', 4);

set local role authenticated;
select pg_temp.sign_in('c');
select is(pg_temp.shown(2), 'B 6, A 5', 'departments are listed in the order of the chart');
select is(pg_temp.shown(3), 'B 6, A 5, C 1', 'a department with one answer is shown');
select is(pg_temp.shown(4), 'B 2, A 5', 'answers without a department are only in the total');
select is(pg_temp.shown(5), 'A 4', 'a round with few answers is split too');
select is(
  (select departments #> '{1,results}' from public.survey_results() where round = 2),
  '{"score": {"answered": 5, "counts": {"4": 5}}}'::jsonb,
  'a department counts its own answers and leaves out short texts'
);
select * from finish();
rollback;
