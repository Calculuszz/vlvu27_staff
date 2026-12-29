begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;

insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 12) n;
insert into private.staff (student_id, nickname, user_id)
select (6500000000 + n)::text, 'P' || n, pg_temp.id(n) from generate_series(1, 12) n;
insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions) values (
  pg_temp.id(1), 2, current_date - 7, current_date + 7, '18:00',
  '[{"id":"mood","type":"score","prompt":"Mood?","required":true,"max":5},
    {"id":"text","type":"text","prompt":"More?","required":false}]'
);
insert into private.feedback_passes (day) values (private.bangkok_day(now())) on conflict do nothing;
-- Sent yesterday, by the two messages that were the first to come in.
insert into public.thanks (id, recipient_id, message, sent_on)
select pg_temp.id(100 + n), pg_temp.id(1), 'Old', private.bangkok_day(now()) - 1 from generate_series(1, 2) n;

-- Twelve people, one after the other. The order is right by chance less than
-- once in a million.
do $$
declare
  pass uuid := (select p.pass from private.feedback_passes p where p.day = private.bangkok_day(now()));
begin
  for n in 1..12 loop
    perform set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
    perform public.submit_survey(pg_temp.id(1), jsonb_build_object('mood', 1 + n % 5, 'text', lpad(n::text, 3, '0')));
    perform public.submit_feedback(pass, pg_temp.id(n), lpad(n::text, 3, '0') || repeat('ก', 400), 'work', null);
    perform public.send_unnamed_thanks(pass, pg_temp.id(n), pg_temp.id(99), pg_temp.id(1), lpad(n::text, 3, '0') || repeat('ก', 200),
      null, encode('\xffd8ff'::bytea || convert_to(repeat(md5(n::text), 100), 'UTF8'), 'base64'));
  end loop;
end;
$$;

-- cmin counts the statements of a transaction. Rows written one by one would each
-- have their own, and could stay on the page they were on.
select results_eq(
  'select count(*), count(distinct cmin::text) from public.survey_responses', 'values (12::bigint, 1::bigint)',
  'one statement writes every answer again'
);
select results_eq(
  'select count(*), count(distinct cmin::text) from public.feedback', 'values (12::bigint, 1::bigint)',
  'and every anonymous message'
);
select results_eq(
  $$ select count(*), count(distinct cmin::text) from public.thanks where message <> 'Old' $$, 'values (12::bigint, 1::bigint)',
  'and every thank-you message of the day'
);
select isnt(
  (select array_agg(left(message, 3) order by ctid) from public.feedback),
  (select array_agg(left(message, 3) order by message) from public.feedback),
  'the anonymous messages are not in the order they came in'
);
select isnt(
  (select array_agg(left(message, 3) order by ctid) from public.thanks where message <> 'Old'),
  (select array_agg(left(message, 3) order by message) from public.thanks where message <> 'Old'),
  'nor are the thank-you messages'
);
select isnt(
  (select array_agg(id order by pg_column_toast_chunk_id(picture)) from public.thanks where message <> 'Old'),
  (select array_agg(id order by id) from public.thanks where message <> 'Old'),
  'nor their pictures, which are stored apart'
);
select isnt(
  (select array_agg(answers ->> 'mood' order by ctid) from public.survey_responses),
  (select array_agg((1 + n % 5)::text order by n) from generate_series(1, 12) n),
  'nor are the answers'
);
select isnt(
  (select array_agg(body order by ctid) from private.survey_texts),
  (select array_agg(body order by body) from private.survey_texts),
  'nor what people typed'
);
select is(
  (select count(*) from public.thanks where message = 'Old' and sent_on < private.bangkok_day(now())), 2::bigint,
  'older messages keep their day'
);

-- The API loads safeupdate, which refuses this. These tests cannot load it.
select is_empty(
  $$ select oid::regprocedure from pg_proc
    where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosrc ~* 'delete from [a-z_.]+;' $$,
  'no function empties a table without a condition'
);

select * from finish();
rollback;
