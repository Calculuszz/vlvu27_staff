-- C9: Mental Health admins read the anonymous messages, sort them into
-- categories and record how far each one has got. Still nothing about who sent
-- a message, or when (D1).

-- 'new', 'considering' or 'done'. Checked in review_feedback and not by the
-- table, because Postgres logs the whole row when a table constraint refuses it.
alter table public.feedback add column status text not null default 'new';

-- A heading of one's own for a message about something else. Never required.
alter table public.feedback add column topic text;

create function private.valid_feedback_topic(category text, topic text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(btrim(topic, E' \t\r\n'), '') = ''
    or (category is not distinct from 'other' and char_length(btrim(topic, E' \t\r\n')) <= 40);
$$;
revoke execute on function private.valid_feedback_topic(text, text) from public;

-- The same as before, with the topic added.
drop function public.submit_feedback(uuid, uuid, text, text);

-- Called without a session: the API logs who makes each request, and when.
create function public.submit_feedback(
  pass uuid,
  feedback_id uuid,
  message text,
  category text default null,
  topic text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  other uuid;
begin
  -- Yesterday's pass still works, for a page that was open past midnight.
  if not exists (
    select from private.feedback_passes p
    where p.pass = submit_feedback.pass
      and p.day >= (now() at time zone 'Asia/Bangkok')::date - 1
  ) then
    raise exception 'Open the page again' using errcode = '42501';
  end if;

  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if feedback_id is null
    or coalesce(char_length(btrim(submit_feedback.message, E' \t\r\n')), 0) not between 1 and 1000
    or submit_feedback.category not in ('work', 'people', 'place', 'other')
    or not private.valid_feedback_topic(submit_feedback.category, submit_feedback.topic) then
    raise exception 'Invalid feedback' using errcode = '22023';
  end if;

  -- One at a time, so that two messages cannot block each other below.
  lock table public.feedback in share row exclusive mode;

  insert into public.feedback (id, message, category, topic)
  values (
    feedback_id,
    btrim(submit_feedback.message, E' \t\r\n'),
    submit_feedback.category,
    nullif(btrim(submit_feedback.topic, E' \t\r\n'), '')
  )
  on conflict do nothing;

  -- Postgres keeps rows in the order they arrive and marks each with its
  -- transaction, which could be compared with the times in a log. Writing every
  -- row again in a random order leaves neither to compare.
  for other in select f.id from public.feedback f order by random() loop
    update public.feedback f set message = f.message where f.id = other;
  end loop;
end;
$$;

revoke execute on function public.submit_feedback(uuid, uuid, text, text, text) from public, authenticated;
grant execute on function public.submit_feedback(uuid, uuid, text, text, text) to anon;

create function public.list_feedback()
returns table (id uuid, message text, category text, topic text, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  -- The IDs are random, so this order says nothing about when messages came in.
  return query
    select f.id, f.message, f.category, f.topic, f.status
    from public.feedback f
    order by array_position(array['new', 'considering', 'done'], f.status), f.id;
end;
$$;

create function public.review_feedback(
  feedback_id uuid,
  category text,
  status text,
  topic text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  -- The category may stay empty, as Staff do not have to choose one.
  if review_feedback.category not in ('work', 'people', 'place', 'other')
    or not private.valid_feedback_topic(review_feedback.category, review_feedback.topic)
    or review_feedback.status is null
    or review_feedback.status not in ('new', 'considering', 'done') then
    raise exception 'Invalid review' using errcode = '22023';
  end if;

  update public.feedback f
  set category = review_feedback.category,
    topic = nullif(btrim(review_feedback.topic, E' \t\r\n'), ''),
    status = review_feedback.status
  where f.id = review_feedback.feedback_id;

  if not found then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.list_feedback() from public, anon;
revoke execute on function public.review_feedback(uuid, text, text, text) from public, anon;
grant execute on function public.list_feedback() to authenticated;
grant execute on function public.review_feedback(uuid, text, text, text) to authenticated;
