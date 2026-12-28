begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;
-- Starts again with one round, then adds the next one.
create function pg_temp.next_after(opens integer, closes integer)
returns table (round integer, opens_in integer, closes_in integer) language plpgsql as $$
begin
  delete from public.surveys;
  insert into public.surveys (round, opens_on, closes_on, closes_at, questions)
  values (4, pg_temp.today() + opens, pg_temp.today() + closes, '18:00',
    '[{"id":"q","type":"score","prompt":"How are you?","required":true,"max":5}]');
  perform private.add_next_survey();
  return query
    select s.round, s.opens_on - pg_temp.today(), s.closes_on - pg_temp.today()
    from public.surveys s where s.round > 4;
end;
$$;

delete from public.surveys;
select private.add_next_survey();
select is_empty('select * from public.surveys', 'nothing is added before the first round');

select results_eq('select * from pg_temp.next_after(0, 13)', 'values (5, 14, 27)', 'the next round opens two weeks later');
select is(
  (select count(distinct (questions, closes_at)) from public.surveys), 1::bigint,
  'the next round has the same questions and closing time'
);
select private.add_next_survey();
select is((select count(*) from public.surveys), 2::bigint, 'only one round waits at a time');

select is_empty('select * from pg_temp.next_after(3, 16)', 'nothing is added while a round is waiting');
select results_eq('select * from pg_temp.next_after(-14, -1)', 'values (5, 0, 13)', 'a round due today opens today');
select results_eq('select * from pg_temp.next_after(-50, -37)', 'values (5, -8, 5)', 'missed rounds are skipped');
select results_eq('select * from pg_temp.next_after(0, 14)', 'values (5, 28, 42)', 'rounds never overlap');

select results_eq(
  $$ select schedule, active from cron.job where jobname = 'add-next-survey' $$,
  $$ values ('5 17 * * *', true) $$,
  'the check runs every night'
);

select * from finish();
rollback;
