-- B9, B14: Vid Love Tok. Buddy–Budder admins choose the clips, all Staff watch them
-- in TikTok's own player, and a clip can be sent into a chat.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

create table private.clips (
  id uuid primary key,
  -- The number of the video, never the link: a shared link can tell who shared it.
  -- Never changed, because a clip in a chat would turn into another one.
  video_id text not null unique,
  caption text not null,
  position integer not null,
  hidden boolean not null default false,
  -- When TikTok last told someone on the Staff page that the video is gone. Empty
  -- again once an admin has hidden the clip or found that it works.
  failed_at timestamptz
);
-- No policies: only the functions below read or write it.
alter table private.clips enable row level security;

-- In the order Staff see them, together with the hidden ones.
create function public.list_clips_admin()
returns table (id uuid, video_id text, caption text, hidden boolean, failed_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;
  return query
    select c.id, c.video_id, c.caption, c.hidden, c.failed_at
    from private.clips c
    order by c.position, c.id;
end;
$$;

-- Adds a clip at the end, or changes the caption of one. The page makes up the ID,
-- so saving again after a lost connection does not add it twice.
create function public.save_clip(clip_id uuid, video_id text, caption text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_caption text := btrim(coalesce(save_clip.caption, ''), E' \t\r\n');
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;
  if save_clip.clip_id is null
    or coalesce(save_clip.video_id, '') !~ '^[0-9]{10,20}$'
    or char_length(new_caption) not between 1 and 100 then
    raise exception 'Invalid clip' using errcode = '22023';
  end if;

  -- Two admins at once would get the same position, or the same video twice.
  lock table private.clips in share row exclusive mode;
  if exists (
    select from private.clips c where c.video_id = save_clip.video_id and c.id <> save_clip.clip_id
  ) then
    raise exception 'This clip is already there' using errcode = '23505';
  end if;
  if exists (
    select from private.clips c where c.id = save_clip.clip_id and c.video_id <> save_clip.video_id
  ) then
    raise exception 'The video of a clip cannot change' using errcode = '22023';
  end if;

  insert into private.clips as c (id, video_id, caption, position)
  values (
    save_clip.clip_id, save_clip.video_id, new_caption,
    (select coalesce(max(o.position), 0) + 1 from private.clips o)
  )
  on conflict (id) do update set caption = excluded.caption;
end;
$$;

-- Either way someone has looked at the clip, so the notice that it failed goes.
create function public.set_clip_hidden(clip_id uuid, hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;
  if set_clip_hidden.hidden is null then
    raise exception 'Hidden or not?' using errcode = '22023';
  end if;
  update private.clips c
  set hidden = set_clip_hidden.hidden, failed_at = null
  where c.id = set_clip_hidden.clip_id;
  if not found then
    raise exception 'Clip not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Changes places with the clip before or after it. At the end nothing happens.
create function public.move_clip(clip_id uuid, up boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  own integer;
  other private.clips;
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;
  if move_clip.up is null then
    raise exception 'Up or down?' using errcode = '22023';
  end if;

  lock table private.clips in share row exclusive mode;
  select c.position into own from private.clips c where c.id = move_clip.clip_id;
  if not found then
    raise exception 'Clip not found' using errcode = 'P0002';
  end if;
  select * into other from private.clips c
  where case when move_clip.up then c.position < own else c.position > own end
  order by abs(c.position - own)
  limit 1;
  if found then
    update private.clips c
    set position = case when c.id = other.id then own else other.position end
    where c.id in (other.id, move_clip.clip_id);
  end if;
end;
$$;

-- What Staff watch.
create function public.clips()
returns table (id uuid, video_id text, caption text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  return query
    select c.id, c.video_id, c.caption from private.clips c where not c.hidden order by c.position, c.id;
end;
$$;

-- TikTok said that the video is gone. Does not keep who found out.
create function public.clip_failed(clip_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  update private.clips c set failed_at = now() where c.id = clip_failed.clip_id and not c.hidden;
end;
$$;

-- Clips in the chat

alter table private.messages add column clip_id uuid references private.clips (id);
comment on column private.messages.body is 'At most 1,000 characters. Empty only next to a clip.';

-- The same with a clip, which may come without any words. The old version has to
-- go, or there would be two with the same name.
drop function public.send_message(uuid, uuid, text);
create function public.send_message(pair_id uuid, message_id uuid, body text, clip_id uuid default null)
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
  if send_message.message_id is null
    or char_length(given_body) > 1000
    or (given_body = '' and send_message.clip_id is null) then
    raise exception 'Invalid message' using errcode = '22023';
  end if;

  -- One message at a time in a pair, so both see the same order. Ending the pair
  -- waits for the same row, so nothing slips in after it.
  perform from private.pairs p where p.id = send_message.pair_id for update;

  -- Sent again because the answer was lost. Also fine when the pair ended since,
  -- or when the clip was hidden.
  if exists (
    select from private.messages m
    where m.id = send_message.message_id and m.pair_id = send_message.pair_id and m.sender_id = me
  ) then
    return;
  end if;
  if not private.is_open_pair(send_message.pair_id) then
    raise exception 'This chat is closed' using errcode = '55000';
  end if;
  if send_message.clip_id is not null and not exists (
    select from private.clips c where c.id = send_message.clip_id and not c.hidden
  ) then
    raise exception 'Clip not found' using errcode = 'P0002';
  end if;
  if (
    select count(*) from private.messages m
    where m.pair_id = send_message.pair_id and m.sender_id = me
      and m.sent_at > clock_timestamp() - interval '1 minute'
  ) >= 20 then
    raise exception 'Too many messages' using errcode = '54000';
  end if;

  select max(m.sent_at) into last_sent from private.messages m where m.pair_id = send_message.pair_id;
  insert into private.messages (id, pair_id, sender_id, body, sent_at, clip_id)
  values (
    send_message.message_id, send_message.pair_id, me, given_body,
    greatest(clock_timestamp(), last_sent + interval '1 microsecond'), send_message.clip_id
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

-- The same with the clip. Without a caption, the clip was hidden since. Both are
-- null when the message itself is not shown.
drop function public.list_messages(uuid, timestamptz, integer);
create function public.list_messages(
  pair_id uuid,
  before timestamptz default null,
  page_size integer default 30
)
returns table (
  id uuid, body text, sent_at timestamptz, is_mine boolean, status text, clip_id uuid, clip_caption text
)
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
  select m.id, case when s.status = 'shown' then m.body end, m.sent_at, m.sender_id = me, s.status,
    case when s.status = 'shown' then m.clip_id end,
    case when s.status = 'shown' and not c.hidden then c.caption end
  from private.messages m
  left join private.clips c on c.id = m.clip_id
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

-- Now also says which clip a reported message came with, because it can be all
-- there is.
create or replace function private.reports_for_me()
returns table (id uuid, kind text, body text, sender_id uuid, pair_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();

  return query
  select r.id, 'chat', concat_ws(E'\n', nullif(m.body, ''), 'คลิป Vid Love Tok: ' || c.caption),
    m.sender_id, m.pair_id
  from private.message_reports r
  join private.messages m on m.id = r.message_id
  left join private.clips c on c.id = m.clip_id
  where m.sender_id <> private.my_staff_id()
  union all
  select r.id, 'letter', l.body, l.sender_id, l.pair_id
  from private.message_reports r
  join private.letters l on l.id = r.letter_id
  where l.sender_id <> private.my_staff_id();
end;
$$;

revoke execute on function public.list_clips_admin() from public, anon;
revoke execute on function public.save_clip(uuid, text, text) from public, anon;
revoke execute on function public.set_clip_hidden(uuid, boolean) from public, anon;
revoke execute on function public.move_clip(uuid, boolean) from public, anon;
revoke execute on function public.clips() from public, anon;
revoke execute on function public.clip_failed(uuid) from public, anon;
revoke execute on function public.send_message(uuid, uuid, text, uuid) from public, anon;
revoke execute on function public.list_messages(uuid, timestamptz, integer) from public, anon;
grant execute on function public.list_clips_admin() to authenticated;
grant execute on function public.save_clip(uuid, text, text) to authenticated;
grant execute on function public.set_clip_hidden(uuid, boolean) to authenticated;
grant execute on function public.move_clip(uuid, boolean) to authenticated;
grant execute on function public.clips() to authenticated;
grant execute on function public.clip_failed(uuid) to authenticated;
grant execute on function public.send_message(uuid, uuid, text, uuid) to authenticated;
grant execute on function public.list_messages(uuid, timestamptz, integer) to authenticated;

commit;
