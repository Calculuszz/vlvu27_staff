-- C3: Staff drop anonymous messages in a letterbox. Nothing here, or in the
-- logs of the API, may link a message to the account that sent it (D1).

-- No user, no time, and nothing that hints at the order messages came in.
create table public.feedback (
  -- Made up by the sender's browser, so sending again after a lost connection
  -- does not leave the same message twice.
  id uuid primary key,
  message text not null,
  category text
);

-- No policies on purpose: the table is reachable only through the functions below.
alter table public.feedback enable row level security;

-- Everyone who opens the page on the same day gets the same pass, so a pass
-- proves that its holder was signed in without saying who they are.
create table private.feedback_passes (
  day date primary key,
  pass uuid not null default gen_random_uuid()
);

create function public.feedback_pass()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  today date := (now() at time zone 'Asia/Bangkok')::date;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  insert into private.feedback_passes (day) values (today) on conflict do nothing;
  delete from private.feedback_passes p where p.day < today - 1;
  return (select p.pass from private.feedback_passes p where p.day = today);
end;
$$;

-- Called without a session: the API logs who makes each request, and when.
create function public.submit_feedback(
  pass uuid,
  feedback_id uuid,
  message text,
  category text default null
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
    or submit_feedback.category not in ('work', 'people', 'place', 'other') then
    raise exception 'Invalid feedback' using errcode = '22023';
  end if;

  -- One at a time, so that two messages cannot block each other below.
  lock table public.feedback in share row exclusive mode;

  insert into public.feedback (id, message, category)
  values (feedback_id, btrim(submit_feedback.message, E' \t\r\n'), submit_feedback.category)
  on conflict do nothing;

  -- Postgres keeps rows in the order they arrive and marks each with its
  -- transaction, which could be compared with the times in a log. Writing every
  -- row again in a random order leaves neither to compare.
  for other in select f.id from public.feedback f order by random() loop
    update public.feedback f set message = f.message where f.id = other;
  end loop;
end;
$$;

revoke execute on function public.feedback_pass() from public, anon;
revoke execute on function public.submit_feedback(uuid, uuid, text, text) from public, authenticated;
grant execute on function public.feedback_pass() to authenticated;
grant execute on function public.submit_feedback(uuid, uuid, text, text) to anon;
