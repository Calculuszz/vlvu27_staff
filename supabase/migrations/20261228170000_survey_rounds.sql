-- A new Mood Check round every two weeks without anyone creating it. The next
-- round is made as soon as the last one opens, so Staff can see its date and
-- Mental Health admins have two weeks to change its questions or dates.

create function private.add_next_survey()
returns void
language sql
set search_path = ''
as $$
  insert into public.surveys (round, opens_on, closes_on, closes_at, questions)
  select
    (select max(s.round) + 1 from public.surveys s),
    last.opens_on + shift.days,
    last.closes_on + shift.days,
    last.closes_at,
    last.questions
  from (
    select * from public.surveys s order by s.opens_on desc, s.round desc limit 1
  ) last
  -- Two weeks, or the next multiple that neither overlaps the last round nor
  -- has already closed.
  cross join lateral (
    select 14 * greatest(
      1,
      (last.closes_on - last.opens_on) / 14 + 1,
      ((now() at time zone 'Asia/Bangkok')::date - last.closes_on) / 14 + 1
    ) as days
  ) shift
  where private.survey_status(last) <> 'scheduled';
$$;
revoke execute on function private.add_next_survey() from public;

create extension if not exists pg_cron with schema pg_catalog;

-- 17:05 UTC is 00:05 in Thailand, just after a round opens.
select cron.schedule('add-next-survey', '5 17 * * *', 'select private.add_next_survey()');
