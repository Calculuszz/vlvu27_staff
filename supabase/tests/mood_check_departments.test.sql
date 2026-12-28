begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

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
create function pg_temp.sign_in(claims jsonb) returns void language sql as $$
  select set_config('request.jwt.claims', ('{"role":"authenticated"}'::jsonb || claims)::text, true);
$$;

-- B comes before A here, to check that the list's own order is used.
insert into private.departments (name, position) values ('B', 101), ('A', 102), ('C', 103);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b'),
  ('00000000-0000-0000-0000-00000000000c');

-- Rounds 1 and 6 are open, the others are closed.
insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions)
select
  ('00000000-0000-0000-0000-00000000000' || round)::uuid, round,
  pg_temp.today() - 20, pg_temp.today() + case when round in (1, 6) then 7 else -7 end, '18:00',
  '[{"id":"score","type":"score","prompt":"Score?","required":true,"max":5},{"id":"text","type":"text","prompt":"More?","required":false}]'
from generate_series(1, 6) round;

-- Staff answer
set local role authenticated;
select pg_temp.sign_in('{"sub":"00000000-0000-0000-0000-00000000000a","app_metadata":{"department":" Event "},"user_metadata":{"department":"Fake"}}');
select public.submit_survey('00000000-0000-0000-0000-000000000001', '{"score":3}');
select public.submit_survey('00000000-0000-0000-0000-000000000006', '{"score":3}');
select pg_temp.sign_in('{"sub":"00000000-0000-0000-0000-00000000000b","app_metadata":{"department":"Workshop"}}');
select public.submit_survey('00000000-0000-0000-0000-000000000006', '{"score":3}');
select pg_temp.sign_in('{"sub":"00000000-0000-0000-0000-00000000000c","app_metadata":{"department":"Not a department"}}');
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
  'later rounds store the department an admin set, the group for a small one, or nothing when it is unknown'
);
select set_config('request.jwt.claims', '{}', true);
select is(private.my_department(), null, 'someone without a department has none');

-- 2: two large departments. 3: a small one that subtracting would reveal.
-- 4: two small ones that are 5 together. 5: too few answers for any result.
select pg_temp.fill(2, 'A', 5), pg_temp.fill(2, 'B', 6);
select pg_temp.fill(3, 'A', 5), pg_temp.fill(3, 'B', 6), pg_temp.fill(3, 'C', 1);
select pg_temp.fill(4, 'A', 5), pg_temp.fill(4, 'B', 2), pg_temp.fill(4, null, 3);
select pg_temp.fill(5, 'A', 4);

set local role authenticated;
select pg_temp.sign_in('{"app_metadata":{"roles":["care_admin"]}}');
select is(pg_temp.shown(2), 'B 6, A 5', 'departments with 5 answers are shown');
select is(pg_temp.shown(3), 'B 6', 'the smallest one is hidden too when subtracting would reveal a small one');
select is(pg_temp.shown(4), 'A 5', 'small departments can hide among 5 answers');
select is(pg_temp.shown(5), null, 'a round with hidden results shows no department');
select is(
  (select departments #> '{1,results}' from public.survey_results() where round = 2),
  '{"score": {"answered": 5, "counts": {"4": 5}}}'::jsonb,
  'a department counts its own answers and leaves out short texts'
);
select throws_ok(
  'select private.clear_small_departments()', '42501', null, 'an admin cannot run the nightly job'
);

reset role;
select lives_ok('select private.clear_small_departments()', 'the nightly job runs');
select results_eq(
  $$ select s.round, r.department, count(*)::integer
     from public.survey_responses r join public.surveys s on s.id = r.survey_id
     where s.round > 1 group by 1, 2 order by 1, 2 $$,
  $$ values (2, 'A', 5), (2, 'B', 6), (3, 'B', 6), (3, null, 6), (4, 'A', 5), (4, null, 5), (5, null, 4), (6, 'Workshop', 1), (6, 'ทีมบริหาร', 1), (6, null, 1) $$,
  'the departments that cannot be shown are forgotten once a round closes'
);
set local role authenticated;
select is(pg_temp.shown(3), 'B 6', 'the job changes nothing an admin sees');
reset role;
select is(
  (select count(*)::integer from cron.job where jobname = 'clear-small-departments'), 1,
  'the job is scheduled'
);

select * from finish();
rollback;
