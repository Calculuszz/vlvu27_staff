-- C5, C11: Staff thank each other, with or without their name. The receiver can
-- report a message, and Mental Health admins see reported messages only.

create table public.thanks (
  -- Made up by the sender's browser, so sending again after a lost connection
  -- does not leave the same message twice.
  id uuid primary key,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  message text not null,
  -- Empty when the sender chose not to say. Then nothing here, or in the logs
  -- of the API, says who it was, not even to admins.
  sender_name text,
  -- Only the day, because the exact time could be compared with a log.
  sent_on date not null default private.bangkok_day(now()),
  report_reason text,
  -- What the admins decided about the report: 'hidden' or 'cleared'.
  review text
);
create index thanks_recipient_idx on public.thanks (recipient_id);

-- No policies on purpose: the table is reachable only through the functions below.
alter table public.thanks enable row level security;

-- Everyone who can be thanked. Reads app_metadata, which users cannot change
-- themselves, so nobody can sign with another name. When the shared Staff list
-- (B10) lands, only this function has to change.
create function private.staff_people()
returns table (id uuid, name text, department text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, p.name, nullif(btrim(u.raw_app_meta_data ->> 'department'), '')
  from auth.users u
  cross join lateral (select nullif(btrim(u.raw_app_meta_data ->> 'nickname'), '') as name) p
  where p.name is not null;
$$;
revoke execute on function private.staff_people() from public;

create function public.thanks_people()
returns table (id uuid, name text, department text, is_me boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  return query
    select p.id, p.name, p.department, p.id = auth.uid()
    from private.staff_people() p
    order by p.name, p.department, p.id;
end;
$$;

create function private.add_thanks(
  thanks_id uuid,
  recipient_id uuid,
  message text,
  sender_name text
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  given_message text := btrim(add_thanks.message, E' \t\r\n');
  other uuid;
begin
  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if add_thanks.thanks_id is null
    or coalesce(char_length(given_message), 0) not between 1 and 500 then
    raise exception 'Invalid message' using errcode = '22023';
  end if;
  if not exists (select from private.staff_people() p where p.id = add_thanks.recipient_id) then
    raise exception 'Receiver not found' using errcode = 'P0002';
  end if;

  -- One at a time, so that two messages cannot block each other below.
  lock table public.thanks in share row exclusive mode;

  insert into public.thanks (id, recipient_id, message, sender_name)
  values (add_thanks.thanks_id, add_thanks.recipient_id, given_message, add_thanks.sender_name)
  on conflict do nothing;

  -- As in 20261228200000_anonymous_feedback.sql: writing every row again in a
  -- random order hides the order messages came in.
  for other in select t.id from public.thanks t order by random() loop
    update public.thanks t set message = t.message where t.id = other;
  end loop;
end;
$$;
revoke execute on function private.add_thanks(uuid, uuid, text, text) from public;

-- Signed with the name in the Staff list.
create function public.send_thanks(thanks_id uuid, recipient_id uuid, message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_name text := (select p.name from private.staff_people() p where p.id = auth.uid());
begin
  if my_name is null then
    raise exception 'Only Staff with a name can sign' using errcode = '42501';
  end if;
  if send_thanks.recipient_id = auth.uid() then
    raise exception 'Not to oneself' using errcode = '22023';
  end if;
  perform private.add_thanks(thanks_id, recipient_id, message, my_name);
end;
$$;

-- Called without a session: the API logs who makes each request, and when. The
-- pass of the anonymous messages proves that the sender was signed in.
create function public.send_unnamed_thanks(
  pass uuid,
  thanks_id uuid,
  recipient_id uuid,
  message text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Yesterday's pass still works, for a page that was open past midnight.
  if not exists (
    select from private.feedback_passes p
    where p.pass = send_unnamed_thanks.pass and p.day >= private.bangkok_day(now()) - 1
  ) then
    raise exception 'Open the page again' using errcode = '42501';
  end if;
  perform private.add_thanks(thanks_id, recipient_id, message, null);
end;
$$;

-- One's own messages, without the hidden ones. The text of a reported message
-- is left out until an admin has looked at it.
create function public.my_thanks()
returns table (id uuid, message text, sender_name text, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  return query
    select t.id,
      case when s.status <> 'reported' then t.message end,
      t.sender_name,
      s.status
    from public.thanks t
    cross join lateral (
      select case
        when t.report_reason is null then 'new'
        else coalesce(t.review, 'reported')
      end as status
    ) s
    where t.recipient_id = auth.uid() and s.status <> 'hidden'
    order by t.sent_on desc, t.id;
end;
$$;

-- Only the receiver can report a message, and only once.
create function public.report_thanks(thanks_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if coalesce(report_thanks.reason, '') not in ('uncomfortable', 'abusive', 'private', 'other') then
    raise exception 'Invalid reason' using errcode = '22023';
  end if;

  update public.thanks t
  set report_reason = coalesce(t.report_reason, report_thanks.reason)
  where t.id = report_thanks.thanks_id and t.recipient_id = auth.uid();
  if not found then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;
end;
$$;

-- For admins: how many messages were sent, hidden ones included.
create function public.count_thanks()
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;
  return (select count(*) from public.thanks);
end;
$$;

-- For admins: reported messages, without who wrote or received them.
create function public.list_reported_thanks()
returns table (id uuid, message text, reason text, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  return query
    select t.id, t.message, t.report_reason, coalesce(t.review, 'waiting')
    from public.thanks t
    where t.report_reason is not null
    order by t.review is not null, t.sent_on desc, t.id;
end;
$$;

-- An admin can change their mind, so nothing is deleted.
create function public.review_thanks(thanks_id uuid, decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;
  if coalesce(review_thanks.decision, '') not in ('hidden', 'cleared') then
    raise exception 'Invalid decision' using errcode = '22023';
  end if;

  update public.thanks t
  set review = review_thanks.decision
  where t.id = review_thanks.thanks_id and t.report_reason is not null;
  if not found then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.thanks_people() from public, anon;
revoke execute on function public.send_thanks(uuid, uuid, text) from public, anon;
revoke execute on function public.send_unnamed_thanks(uuid, uuid, uuid, text) from public, authenticated;
revoke execute on function public.my_thanks() from public, anon;
revoke execute on function public.report_thanks(uuid, text) from public, anon;
revoke execute on function public.count_thanks() from public, anon;
revoke execute on function public.list_reported_thanks() from public, anon;
revoke execute on function public.review_thanks(uuid, text) from public, anon;
grant execute on function public.thanks_people() to authenticated;
grant execute on function public.send_thanks(uuid, uuid, text) to authenticated;
grant execute on function public.send_unnamed_thanks(uuid, uuid, uuid, text) to anon;
grant execute on function public.my_thanks() to authenticated;
grant execute on function public.report_thanks(uuid, text) to authenticated;
grant execute on function public.count_thanks() to authenticated;
grant execute on function public.list_reported_thanks() to authenticated;
grant execute on function public.review_thanks(uuid, text) to authenticated;
