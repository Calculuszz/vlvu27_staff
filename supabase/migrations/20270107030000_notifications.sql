-- What is new for someone: messages from a partner, a mission that opened and a
-- letter (VLV-38). Nothing here says what a message or a letter says, or who the
-- partner is.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Until when someone has read a chat, a mission or a letter. What there is to read
-- comes from the tables themselves, so the two can never disagree. The other one
-- of the pair is never told.
create table private.notification_reads (
  staff_id uuid not null references private.staff (id) on delete cascade,
  -- The ID of a pair, a mission or a letter. A row that was deleted since leaves
  -- one behind that nothing looks at.
  item_id uuid not null,
  read_at timestamptz not null,
  primary key (staff_id, item_id)
);
-- No policies: only the functions below read or write it.
alter table private.notification_reads enable row level security;

-- Everyone starts with the chats they already have as read.
insert into private.notification_reads (staff_id, item_id, read_at)
select m.staff_id, m.pair_id, clock_timestamp() from private.pair_members m;

-- The latest first, one for each chat, mission and letter. new_messages is only
-- for a chat, is_open only for a letter. A mission has no clock, so happened_at is
-- the start of its first day.
create function public.my_notifications()
returns table (
  kind text,
  id uuid,
  my_role text,
  partner_alias text,
  title text,
  week_no smallint,
  new_messages integer,
  is_open boolean,
  is_unread boolean,
  happened_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  since date;
begin
  if me is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  -- Empty without an open pair, and then there is nobody to do a mission with.
  select private.bangkok_day(min(p.started_at)) into since
  from private.pairs p where p.id in (private.my_pair_id('buddy'), private.my_pair_id('budder'));

  return query
  with item as (
    -- The same messages as list_messages shows: not one that was reported.
    select 'chat' as kind, mine.pair_id as id, mine.role as my_role,
      private.alias_of(other.staff_id) as partner_alias, null::text as title, null::smallint as week_no,
      (count(*) filter (where r.read_at is null or m.sent_at > r.read_at))::integer as new_messages,
      null::boolean as is_open,
      coalesce(bool_or(r.read_at is null or m.sent_at > r.read_at), false) as is_unread,
      max(m.sent_at) as happened_at
    from private.pair_members mine
    join private.pair_members other on other.pair_id = mine.pair_id and other.staff_id <> me
    join private.messages m on m.pair_id = mine.pair_id and m.sender_id = other.staff_id
    left join private.message_reports report on report.message_id = m.id
    left join private.notification_reads r on r.staff_id = me and r.item_id = mine.pair_id
    where mine.staff_id = me and private.is_open_pair(mine.pair_id)
      and (report.id is null or report.review = 'cleared')
    group by mine.pair_id, mine.role, other.staff_id
    union all
    select 'mission', m.id, null, null, m.title, m.week_no, null, null,
      private.mission_status(m) = 'open' and not exists (
        select from private.notification_reads r where r.staff_id = me and r.item_id = m.id
      ),
      m.starts_on::timestamp at time zone 'Asia/Bangkok'
    from private.missions m
    where private.mission_status(m) in ('open', 'closed') and m.ends_on >= since
    union all
    select 'letter', l.id, null, null, null, null, null, l.is_open,
      not l.is_open and not exists (
        select from private.notification_reads r where r.staff_id = me and r.item_id = l.id
      ),
      l.sent_at
    from private.letters_for_me() l
    where not l.is_mine and l.status = 'shown'
  )
  select * from item i
  order by i.happened_at desc, i.id
  limit 50;
end;
$$;

-- Remembers that the signed-in person has read some of these. A page passes the
-- time of the last message it showed, so that one which came in since stays new.
create function public.read_notifications(ids uuid[], until timestamptz default null)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.notification_reads as r (staff_id, item_id, read_at)
  select private.my_staff_id(), n.id, coalesce(read_notifications.until, clock_timestamp())
  from public.my_notifications() n
  where n.id = any (read_notifications.ids) and n.is_unread
  on conflict (staff_id, item_id) do update set read_at = greatest(r.read_at, excluded.read_at);
$$;

revoke execute on function public.my_notifications() from public, anon;
revoke execute on function public.read_notifications(uuid[], timestamptz) from public, anon;
grant execute on function public.my_notifications() to authenticated;
grant execute on function public.read_notifications(uuid[], timestamptz) to authenticated;

-- Tells the browsers of the one who got it that there is something new, and
-- nothing else. They then ask my_notifications.
create function private.tell_receiver()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  receiver uuid;
begin
  select s.user_id into receiver
  from private.pair_members m join private.staff s on s.id = m.staff_id
  where m.pair_id = new.pair_id and m.staff_id <> new.sender_id;
  if receiver is not null then
    perform realtime.send('{}'::jsonb, 'new', 'person:' || receiver, true);
  end if;
  return null;
end;
$$;
revoke execute on function private.tell_receiver() from public;
create trigger tell_receiver after insert on private.messages
  for each row execute function private.tell_receiver();
create trigger tell_receiver after insert on private.letters
  for each row execute function private.tell_receiver();

-- Now also the channel of the visitor alone.
create or replace function private.can_hear(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.my_staff_id() is not null and (
    can_hear.topic = 'person:' || auth.uid()
    or exists (
      select from private.pair_members m
      where 'pair:' || m.pair_id = can_hear.topic and m.staff_id = private.my_staff_id()
    )
  );
$$;

commit;
