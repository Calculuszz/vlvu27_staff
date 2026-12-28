-- C5, C11: Staff thank each other, with or without their name, in words, with a
-- picture or with a song. The sender can take a message back and the receiver
-- can report it. Mental Health admins see reported messages only.

create table public.thanks (
  -- Made up by the sender's browser, so sending again after a lost connection
  -- does not leave the same message twice.
  id uuid primary key,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  -- '' when there is only a picture or a song.
  message text not null,
  -- A link to one song, without anything that tells who shared it.
  song text,
  -- A JPEG. Kept here and not in Supabase Storage, which would note who uploaded
  -- it and when, and keep it after the message is gone.
  picture bytea,
  -- Both empty when the sender chose not to say. Then nothing here, or in the
  -- logs of the API, says who it was, not even to admins.
  sender_id uuid references auth.users (id) on delete set null,
  sender_name text,
  -- Takes back a message without a name. Only the browser that sent it knows it.
  takeback_key uuid,
  -- Only the day, because the exact time could be compared with a log.
  sent_on date not null default private.bangkok_day(now()),
  report_reason text,
  -- What the admins decided about the report: 'hidden' or 'cleared'.
  review text,
  -- Taken back by the sender, and kept only for the admins because of a report.
  withdrawn boolean not null default false
);
create index thanks_recipient_idx on public.thanks (recipient_id);
create index thanks_sender_idx on public.thanks (sender_id);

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
  song text,
  picture text,
  sender_id uuid,
  sender_name text,
  takeback_key uuid
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  given_message text := coalesce(btrim(add_thanks.message, E' \t\r\n'), '');
  given_picture bytea := decode(add_thanks.picture, 'base64');
  other uuid;
begin
  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if add_thanks.thanks_id is null
    or char_length(given_message) > 500
    or (given_message = '' and add_thanks.song is null and given_picture is null) then
    raise exception 'Invalid message' using errcode = '22023';
  end if;
  -- The forms that songLink in src/lib/thanks/song.ts makes. Anything more in a
  -- link could tell who shared it.
  if add_thanks.song !~ ('^https://(www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}'
    || '|open\.spotify\.com/track/[A-Za-z0-9]{22}'
    || '|music\.apple\.com/[a-z]{2}/(album/[0-9]{1,20}\?i=[0-9]{1,20}|song/[0-9]{1,20}))$') then
    raise exception 'Invalid song' using errcode = '22023';
  end if;
  if octet_length(given_picture) > 400000
    or substring(given_picture from 1 for 3) <> '\xffd8ff'::bytea then
    raise exception 'Invalid picture' using errcode = '22023';
  end if;
  if not exists (select from private.staff_people() p where p.id = add_thanks.recipient_id) then
    raise exception 'Receiver not found' using errcode = 'P0002';
  end if;

  -- One at a time, so that two messages cannot block each other below.
  lock table public.thanks in share row exclusive mode;

  insert into public.thanks (id, recipient_id, message, song, picture, sender_id, sender_name, takeback_key)
  values (add_thanks.thanks_id, add_thanks.recipient_id, given_message, add_thanks.song, given_picture,
    add_thanks.sender_id, add_thanks.sender_name, add_thanks.takeback_key)
  on conflict do nothing;

  -- As in 20261228200000_anonymous_feedback.sql: writing every row again in a
  -- random order hides the order messages came in. Postgres stores pictures
  -- apart, so those of the day are written again too. Older ones were mixed on
  -- their own day.
  for other in select t.id from public.thanks t order by random() loop
    update public.thanks t
    set message = t.message,
      picture = case when t.sent_on = private.bangkok_day(now()) then t.picture || ''::bytea else t.picture end
    where t.id = other;
  end loop;
end;
$$;
revoke execute on function private.add_thanks(uuid, uuid, text, text, text, uuid, text, uuid) from public;

-- Signed with the name in the Staff list. The picture is in base64.
create function public.send_thanks(
  thanks_id uuid,
  recipient_id uuid,
  message text,
  song text default null,
  picture text default null
)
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
  perform private.add_thanks(thanks_id, recipient_id, message, song, picture, auth.uid(), my_name, null);
end;
$$;

-- Called without a session: the API logs who makes each request, and when. The
-- pass of the anonymous messages proves that the sender was signed in.
create function public.send_unnamed_thanks(
  pass uuid,
  thanks_id uuid,
  takeback_key uuid,
  recipient_id uuid,
  message text,
  song text default null,
  picture text default null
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
  perform private.add_thanks(thanks_id, recipient_id, message, song, picture, null, null, takeback_key);
end;
$$;

-- What someone sent with their name. Says nothing about reports, so nobody
-- learns from it that they were reported.
create function public.my_sent_thanks()
returns table (id uuid, to_name text, message text, song text, has_picture boolean, sent_on date)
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
    select t.id, p.name, t.message, t.song, t.picture is not null, t.sent_on
    from public.thanks t
    left join private.staff_people() p on p.id = t.recipient_id
    where t.sender_id = auth.uid() and not t.withdrawn
    order by t.sent_on desc, t.id;
end;
$$;

-- Deletes the message, unless there is a report that an admin has not cleared:
-- taking it back must not get rid of what was reported. The receiver no longer
-- sees it either way.
create function private.withdraw_thanks(thanks_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.thanks t
  set withdrawn = true
  where t.id = withdraw_thanks.thanks_id
    and t.report_reason is not null and t.review is distinct from 'cleared';
  if not found then
    delete from public.thanks t where t.id = withdraw_thanks.thanks_id;
  end if;
end;
$$;
revoke execute on function private.withdraw_thanks(uuid) from public;

-- Both ways to take a message back say nothing when it is already gone, so
-- trying again after a lost connection is fine.
create function public.take_back_thanks(thanks_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  perform private.withdraw_thanks(t.id)
  from public.thanks t
  where t.id = take_back_thanks.thanks_id and t.sender_id = auth.uid();
end;
$$;

-- Called without a session, like sending. The key is what proves the sender.
create function public.take_back_unnamed_thanks(thanks_id uuid, takeback_key uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.withdraw_thanks(t.id)
  from public.thanks t
  where t.id = take_back_unnamed_thanks.thanks_id
    and t.takeback_key = take_back_unnamed_thanks.takeback_key;
$$;

-- The messages to someone, without the hidden ones. What is in a reported
-- message is left out until an admin has looked at it.
create function public.my_thanks()
returns table (id uuid, message text, song text, has_picture boolean, sender_name text, status text)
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
      case when s.status <> 'reported' then t.song end,
      s.status <> 'reported' and t.picture is not null,
      t.sender_name,
      s.status
    from public.thanks t
    cross join lateral (
      select case
        when t.report_reason is null then 'new'
        else coalesce(t.review, 'reported')
      end as status
    ) s
    where t.recipient_id = auth.uid() and s.status <> 'hidden' and not t.withdrawn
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
  where t.id = report_thanks.thanks_id and t.recipient_id = auth.uid() and not t.withdrawn;
  if not found then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;
end;
$$;

-- For whoever may see the message it belongs to: the receiver, the sender of a
-- signed one, and admins once it is reported. In base64, or null.
create function public.thanks_picture(thanks_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select encode(t.picture, 'base64')
  from public.thanks t
  where t.id = thanks_picture.thanks_id
    and (
      (t.sender_id = auth.uid() and not t.withdrawn)
      or (t.recipient_id = auth.uid() and not t.withdrawn
        and (t.report_reason is null or t.review is not distinct from 'cleared'))
      or (t.report_reason is not null and private.is_care_admin())
    );
$$;

-- For admins: how many messages were sent, hidden ones included and the ones
-- taken back left out.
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
  return (select count(*) from public.thanks t where not t.withdrawn);
end;
$$;

-- For admins: reported messages, without who wrote or received them.
create function public.list_reported_thanks()
returns table (
  id uuid,
  message text,
  song text,
  has_picture boolean,
  reason text,
  status text,
  withdrawn boolean
)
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
    select t.id, t.message, t.song, t.picture is not null, t.report_reason, coalesce(t.review, 'waiting'), t.withdrawn
    from public.thanks t
    where t.report_reason is not null
    order by t.review is not null, t.sent_on desc, t.id;
end;
$$;

-- An admin can change their mind, so nothing is deleted. The exception is a
-- message without a problem that the sender took back: only the report kept it.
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

  delete from public.thanks t
  where t.id = review_thanks.thanks_id and t.withdrawn and t.review = 'cleared';
end;
$$;

revoke execute on function public.thanks_people() from public, anon;
revoke execute on function public.send_thanks(uuid, uuid, text, text, text) from public, anon;
revoke execute on function public.send_unnamed_thanks(uuid, uuid, uuid, uuid, text, text, text) from public, authenticated;
revoke execute on function public.my_sent_thanks() from public, anon;
revoke execute on function public.take_back_thanks(uuid) from public, anon;
revoke execute on function public.take_back_unnamed_thanks(uuid, uuid) from public, authenticated;
revoke execute on function public.my_thanks() from public, anon;
revoke execute on function public.thanks_picture(uuid) from public, anon;
revoke execute on function public.report_thanks(uuid, text) from public, anon;
revoke execute on function public.count_thanks() from public, anon;
revoke execute on function public.list_reported_thanks() from public, anon;
revoke execute on function public.review_thanks(uuid, text) from public, anon;
grant execute on function public.thanks_people() to authenticated;
grant execute on function public.send_thanks(uuid, uuid, text, text, text) to authenticated;
grant execute on function public.send_unnamed_thanks(uuid, uuid, uuid, uuid, text, text, text) to anon;
grant execute on function public.my_sent_thanks() to authenticated;
grant execute on function public.take_back_thanks(uuid) to authenticated;
grant execute on function public.take_back_unnamed_thanks(uuid, uuid) to anon;
grant execute on function public.my_thanks() to authenticated;
grant execute on function public.thanks_picture(uuid) to authenticated;
grant execute on function public.report_thanks(uuid, text) to authenticated;
grant execute on function public.count_thanks() to authenticated;
grant execute on function public.list_reported_thanks() to authenticated;
grant execute on function public.review_thanks(uuid, text) to authenticated;
