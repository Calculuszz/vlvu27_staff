-- C5: One thank-you to several people, a department or everyone. Each receiver
-- gets a copy of their own and is not told about the others. All copies of a
-- message share takeback_key, signed ones too from now on, so the sender takes
-- them back together and an admin hides them together. It says nothing about who
-- sent a message without a name.

begin;

create index thanks_takeback_idx on public.thanks (takeback_key);

-- The checks are those of private.add_thanks in
-- 20270103110000_mix_anonymous_rows.sql. Returns who has a copy now: people who
-- left the Staff list in the meantime are passed over.
create function private.add_thanks_to_many(
  thanks_ids uuid[],
  recipient_ids uuid[],
  message text,
  song text,
  picture text,
  sender_id uuid,
  sender_name text,
  takeback_key uuid
)
returns uuid[]
language plpgsql
set search_path = ''
as $$
declare
  given_message text := coalesce(btrim(add_thanks_to_many.message, E' \t\r\n'), '');
  given_picture bytea := decode(add_thanks_to_many.picture, 'base64');
  today date := private.bangkok_day(now());
  receivers uuid[];
  kept public.thanks[];
begin
  if coalesce(cardinality(thanks_ids), 0) not between 1 and 1000
    or cardinality(recipient_ids) is distinct from cardinality(thanks_ids)
    or array_position(thanks_ids, null) is not null
    or char_length(given_message) > 500
    or (given_message = '' and add_thanks_to_many.song is null and given_picture is null) then
    raise exception 'Invalid message' using errcode = '22023';
  end if;
  if add_thanks_to_many.song !~ ('^https://(www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}'
    || '|open\.spotify\.com/track/[A-Za-z0-9]{22}'
    || '|music\.apple\.com/[a-z]{2}/(album/[0-9]{1,20}\?i=[0-9]{1,20}|song/[0-9]{1,20}))$') then
    raise exception 'Invalid song' using errcode = '22023';
  end if;
  -- Every copy stores the picture, so it cannot go to everyone.
  if octet_length(given_picture) > 400000
    or substring(given_picture from 1 for 3) <> '\xffd8ff'::bytea
    or (given_picture is not null and cardinality(thanks_ids) > 20) then
    raise exception 'Invalid picture' using errcode = '22023';
  end if;

  select array_agg(distinct p.id) into receivers
  from private.staff_people() p
  where p.id = any (add_thanks_to_many.recipient_ids);
  if receivers is null then
    raise exception 'Receiver not found' using errcode = 'P0002';
  end if;

  -- One at a time, so that two messages cannot block each other below.
  lock table public.thanks in share row exclusive mode;

  insert into public.thanks (id, recipient_id, message, song, picture, sender_id, sender_name, takeback_key)
  select distinct on (copy.recipient) copy.id, copy.recipient, given_message, add_thanks_to_many.song, given_picture,
    add_thanks_to_many.sender_id, add_thanks_to_many.sender_name, add_thanks_to_many.takeback_key
  from unnest(add_thanks_to_many.thanks_ids, add_thanks_to_many.recipient_ids) copy (id, recipient)
  where copy.recipient = any (receivers)
  order by copy.recipient, copy.id
  on conflict do nothing;

  -- Mixed as before, so the order messages came in is not kept.
  select array_agg(t) into kept from public.thanks t where t.sent_on = today;
  delete from public.thanks t where t.sent_on = today;
  insert into public.thanks
  select thank.* from unnest(kept) thank order by random();
  update public.thanks t set message = t.message where t.sent_on <> today;

  return receivers;
end;
$$;
revoke execute on function private.add_thanks_to_many(uuid[], uuid[], text, text, text, uuid, text, uuid) from public;

-- Still called by pages that were open before this change.
create or replace function private.add_thanks(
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
language sql
set search_path = ''
as $$
  select private.add_thanks_to_many(array[thanks_id], array[recipient_id], message, song, picture,
    sender_id, sender_name, takeback_key);
$$;

-- Signed with the name in the Staff list. The picture is in base64.
create function public.send_thanks_to_many(
  thanks_ids uuid[],
  takeback_key uuid,
  recipient_ids uuid[],
  message text,
  song text default null,
  picture text default null
)
returns uuid[]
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
  if takeback_key is null or auth.uid() = any (recipient_ids) then
    raise exception 'Not to oneself' using errcode = '22023';
  end if;
  return private.add_thanks_to_many(thanks_ids, recipient_ids, message, song, picture, auth.uid(), my_name, takeback_key);
end;
$$;

-- Called without a session, as send_unnamed_thanks in 20261229020000_thanks.sql.
create function public.send_unnamed_thanks_to_many(
  pass uuid,
  thanks_ids uuid[],
  takeback_key uuid,
  recipient_ids uuid[],
  message text,
  song text default null,
  picture text default null
)
returns uuid[]
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select from private.feedback_passes p
    where p.pass = send_unnamed_thanks_to_many.pass and p.day >= private.bangkok_day(now()) - 1
  ) then
    raise exception 'Open the page again' using errcode = '42501';
  end if;
  if takeback_key is null then
    raise exception 'Invalid message' using errcode = '22023';
  end if;
  return private.add_thanks_to_many(thanks_ids, recipient_ids, message, song, picture, null, null, takeback_key);
end;
$$;

-- What someone sent with their name, once for all its receivers. As before, it
-- says nothing about reports.
create function public.list_sent_thanks()
returns table (id uuid, to_names text[], receivers integer, message text, song text, has_picture boolean, sent_on date)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  return query
    select (array_agg(t.id order by t.id))[1],
      coalesce(array_agg(p.name order by p.name) filter (where p.name is not null), '{}'),
      count(*)::integer, t.message, t.song, t.picture is not null, max(t.sent_on)
    from public.thanks t
    left join private.staff_people() p on p.id = t.recipient_id
    where t.sender_id = auth.uid() and not t.withdrawn
    group by coalesce(t.takeback_key, t.id), t.message, t.song, t.picture is not null
    order by 7 desc, 1;
end;
$$;

-- Takes back every copy of the message this one belongs to.
create or replace function public.take_back_thanks(thanks_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  perform private.withdraw_thanks(t.id)
  from public.thanks one
  join public.thanks t on t.id = one.id or t.takeback_key = one.takeback_key
  where one.id = take_back_thanks.thanks_id and one.sender_id = auth.uid() and t.sender_id = auth.uid();
end;
$$;

-- The key alone is enough, and the first copy may be gone with its receiver.
create or replace function public.take_back_unnamed_thanks(thanks_id uuid, takeback_key uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.withdraw_thanks(t.id)
  from public.thanks t
  where t.takeback_key = take_back_unnamed_thanks.takeback_key and t.sender_id is null;
$$;

-- An admin decides about one copy, which one receiver reported. Hiding it hides
-- the others too, until the admin changes their mind.
create function private.thanks_hidden(thank public.thanks)
returns boolean
language sql
stable
set search_path = ''
as $$
  select thank.review is not distinct from 'hidden' or exists (
    select from public.thanks t
    where t.takeback_key = thank.takeback_key and t.review = 'hidden'
  );
$$;
revoke execute on function private.thanks_hidden(public.thanks) from public;

-- Unchanged, except for thanks_hidden.
create or replace function public.my_thanks()
returns table (id uuid, message text, song text, has_picture boolean, sender_name text, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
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
    where t.recipient_id = auth.uid() and not t.withdrawn and not private.thanks_hidden(t)
    order by t.sent_on desc, t.id;
end;
$$;

-- Unchanged, except for thanks_hidden.
create or replace function public.thanks_picture(thanks_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select encode(t.picture, 'base64')
  from public.thanks t
  where t.id = thanks_picture.thanks_id
    and private.my_staff_id() is not null
    and (
      (t.sender_id = auth.uid() and not t.withdrawn)
      or (t.recipient_id = auth.uid() and not t.withdrawn and not private.thanks_hidden(t)
        and (t.report_reason is null or t.review is not distinct from 'cleared'))
      or (t.report_reason is not null and private.is_admin())
    );
$$;

revoke execute on function public.send_thanks_to_many(uuid[], uuid, uuid[], text, text, text) from public, anon;
revoke execute on function public.send_unnamed_thanks_to_many(uuid, uuid[], uuid, uuid[], text, text, text) from public, authenticated;
revoke execute on function public.list_sent_thanks() from public, anon;
grant execute on function public.send_thanks_to_many(uuid[], uuid, uuid[], text, text, text) to authenticated;
grant execute on function public.send_unnamed_thanks_to_many(uuid, uuid[], uuid, uuid[], text, text, text) to anon;
grant execute on function public.list_sent_thanks() to authenticated;

commit;
