-- The chat of a pair (B4). Nobody sees a real name or a Staff ID here, because
-- until the reveal they would tell who the partner is.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

create table private.messages (
  -- Made up by the sender's browser, so sending again after a lost connection
  -- does not leave the same message twice.
  id uuid primary key,
  pair_id uuid not null,
  sender_id uuid not null,
  -- 1 to 1,000 characters. Checked by send_message and not here, because Postgres
  -- logs the whole row when a table constraint refuses it.
  body text not null,
  -- Never the same twice in a pair, so it is also the order of the messages.
  sent_at timestamptz not null,
  -- Nobody can write in a pair they are not in.
  foreign key (pair_id, sender_id) references private.pair_members (pair_id, staff_id) on delete cascade
);
create index messages_pair_idx on private.messages (pair_id, sent_at desc);

-- What the one who received a message reported to the Buddy–Budder admins. The
-- letters (B5) use the same table; the card that adds them makes letter_id a
-- reference.
create table private.message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid unique references private.messages (id) on delete cascade,
  letter_id uuid unique,
  reporter_id uuid not null references private.staff (id),
  reason text not null,
  -- In the reporter's own words, or empty.
  details text,
  reported_at timestamptz not null default clock_timestamp(),
  -- Empty until an admin has decided. This alone says whether a message is hidden.
  review text check (review in ('hidden', 'cleared')),
  reviewed_by uuid references private.staff (id),
  reviewed_at timestamptz,
  check (num_nonnulls(message_id, letter_id) = 1)
);

-- No policies on purpose: both tables are reachable only through functions.
alter table private.messages enable row level security;
alter table private.message_reports enable row level security;

-- Whether the signed-in person is or was in this pair. Enough to read, not to
-- write: a chat stays readable after the pair ended.
create function private.in_pair(pair_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select from private.pair_members m
    where m.pair_id = in_pair.pair_id and m.staff_id = private.my_staff_id()
  );
$$;
revoke execute on function private.in_pair(uuid) from public;

-- Whether something can still be sent in this pair.
create function private.is_open_pair(pair_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    is_open_pair.pair_id in (private.my_pair_id('buddy'), private.my_pair_id('budder')), false
  );
$$;
revoke execute on function private.is_open_pair(uuid) from public;

-- The chats of the signed-in person, open ones first. partner_alias is null when
-- the partner has not chosen one yet. state is 'open', 'ended' (the pair was
-- ended) or 'left' (the partner was turned off, which can be undone).
create function public.my_chats()
returns table (id uuid, my_role text, partner_alias text, state text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, me.role, private.alias_of(other.staff_id), s.state
  from private.pair_members me
  join private.pair_members other on other.pair_id = me.pair_id and other.staff_id <> me.staff_id
  join private.pairs p on p.id = me.pair_id
  cross join lateral (
    select case
      when p.ended_at is not null then 'ended'
      when private.is_open_pair(p.id) then 'open'
      else 'left'
    end as state
  ) s
  where me.staff_id = private.my_staff_id()
  order by p.ended_at desc nulls first, me.role desc, p.id;
$$;

-- Takes the pair from the page, unlike the rest of B10, and checks it. If it were
-- looked up here, a page that was open while an admin changed the pair would send
-- its message to the new partner.
create function public.send_message(pair_id uuid, message_id uuid, body text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  given_body text := coalesce(btrim(send_message.body, E' \t\r\n'), '');
  last_sent timestamptz;
begin
  if me is null or not private.in_pair(send_message.pair_id) then
    raise exception 'Not in this pair' using errcode = '42501';
  end if;
  if send_message.message_id is null or char_length(given_body) not between 1 and 1000 then
    raise exception 'Invalid message' using errcode = '22023';
  end if;

  -- One message at a time in a pair, so both see the same order. Ending the pair
  -- waits for the same row, so nothing slips in after it.
  perform from private.pairs p where p.id = send_message.pair_id for update;

  -- Sent again because the answer was lost. Also fine when the pair ended since.
  if exists (
    select from private.messages m
    where m.id = send_message.message_id and m.pair_id = send_message.pair_id and m.sender_id = me
  ) then
    return;
  end if;
  if not private.is_open_pair(send_message.pair_id) then
    raise exception 'This chat is closed' using errcode = '55000';
  end if;
  if (
    select count(*) from private.messages m
    where m.pair_id = send_message.pair_id and m.sender_id = me
      and m.sent_at > clock_timestamp() - interval '1 minute'
  ) >= 20 then
    raise exception 'Too many messages' using errcode = '54000';
  end if;

  select max(m.sent_at) into last_sent from private.messages m where m.pair_id = send_message.pair_id;
  insert into private.messages (id, pair_id, sender_id, body, sent_at)
  values (
    send_message.message_id, send_message.pair_id, me, given_body,
    greatest(clock_timestamp(), last_sent + interval '1 microsecond')
  )
  on conflict (id) do nothing;
  if not found then
    raise exception 'Invalid message' using errcode = '22023';
  end if;

  -- Only says that there is something new. The browsers then ask list_messages,
  -- so what people write never passes through Realtime.
  perform realtime.send('{}'::jsonb, 'new', 'pair:' || send_message.pair_id, true);
end;
$$;

-- A page of messages, newest first: the ones before a time, or the latest. status
-- is 'shown', 'hidden' (by an admin, for both) or 'reported' (waiting for an
-- admin, and only said to the one who reported it). The body is null unless shown.
create function public.list_messages(
  pair_id uuid,
  before timestamptz default null,
  page_size integer default 30
)
returns table (id uuid, body text, sent_at timestamptz, is_mine boolean, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
begin
  if me is null or not private.in_pair(list_messages.pair_id) then
    raise exception 'Not in this pair' using errcode = '42501';
  end if;

  return query
  select m.id, case when s.status = 'shown' then m.body end, m.sent_at, m.sender_id = me, s.status
  from private.messages m
  left join private.message_reports r on r.message_id = m.id
  cross join lateral (
    select case
      when r.review = 'hidden' then 'hidden'
      when r.review is null and r.reporter_id = me then 'reported'
      else 'shown'
    end as status
  ) s
  where m.pair_id = list_messages.pair_id
    and (list_messages.before is null or m.sent_at < list_messages.before)
  order by m.sent_at desc
  limit least(greatest(coalesce(list_messages.page_size, 30), 1), 100);
end;
$$;

-- Only the one who received a message can report it, and only once. Sends no
-- Realtime signal: the partner's browser would get it too, and they must not find
-- out that they were reported.
create function public.report_message(message_id uuid, reason text, details text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  given_details text := nullif(btrim(report_message.details, E' \t\r\n'), '');
begin
  if me is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  if coalesce(report_message.reason, '') not in ('uncomfortable', 'abusive', 'private', 'other')
    or char_length(given_details) > 300 then
    raise exception 'Invalid report' using errcode = '22023';
  end if;
  if not exists (
    select from private.messages m
    where m.id = report_message.message_id and m.sender_id <> me and private.in_pair(m.pair_id)
  ) then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;

  insert into private.message_reports (message_id, reporter_id, reason, details)
  values (report_message.message_id, me, report_message.reason, given_details)
  on conflict do nothing;
end;
$$;

-- Now also counts the messages.
create or replace function public.pair_impact(pair_id uuid)
returns table (messages integer, letters integer, missions integer, points integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  return query
  select (select count(*)::integer from private.messages m where m.pair_id = p.id), 0, 0, 0
  from private.pairs p
  where p.id = pair_impact.pair_id and p.ended_at is null;
end;
$$;

revoke execute on function public.my_chats() from public, anon;
revoke execute on function public.send_message(uuid, uuid, text) from public, anon;
revoke execute on function public.list_messages(uuid, timestamptz, integer) from public, anon;
revoke execute on function public.report_message(uuid, text, text) from public, anon;
grant execute on function public.my_chats() to authenticated;
grant execute on function public.send_message(uuid, uuid, text) to authenticated;
grant execute on function public.list_messages(uuid, timestamptz, integer) to authenticated;
grant execute on function public.report_message(uuid, text, text) to authenticated;

-- Realtime asks this policy when a browser joins the private channel of a pair.
-- There is none for insert, so browsers can only listen.
create function private.can_hear(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select from private.pair_members m
    where 'pair:' || m.pair_id = can_hear.topic and m.staff_id = private.my_staff_id()
  );
$$;
revoke execute on function private.can_hear(text) from public;
grant execute on function private.can_hear(text) to authenticated;

create policy "The two of a pair hear about new messages"
  on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select private.can_hear(realtime.topic())));

commit;
