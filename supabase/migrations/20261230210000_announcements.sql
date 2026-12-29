-- B7, B14: news and onsite events. Buddy–Budder admins write them, and all Staff
-- read the ones that are published.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

create table private.announcements (
  id uuid primary key,
  kind text not null check (kind in ('news', 'event')),
  title text not null,
  body text not null,
  -- Kept apart, so a draft can have one without the other. Always Thai time.
  day date,
  clock time,
  starts_at timestamptz generated always as ((day + clock) at time zone 'Asia/Bangkok') stored,
  place text not null,
  -- The name of a file in the announcement-images bucket.
  picture text,
  -- Empty while it is a draft.
  published_at timestamptz,
  -- What Staff saw before the last change, to show it crossed out.
  previous_starts_at timestamptz,
  previous_place text,
  -- When the time or the place last changed.
  changed_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  updated_at timestamptz not null default now(),
  -- Only facts that no input can break: Postgres logs the whole row when a
  -- constraint refuses it. The functions check the rest.
  check (kind = 'event' or (day is null and clock is null and place = '')),
  check (kind = 'news' or published_at is null or (starts_at is not null and place <> '')),
  check (cancelled_at is null or (kind = 'event' and published_at is not null))
);
-- No policies: only the functions below read or write it.
alter table private.announcements enable row level security;

-- Drafts first, then the newest.
create function public.list_announcements_admin()
returns table (
  id uuid,
  kind text,
  title text,
  body text,
  day date,
  clock text,
  place text,
  picture text,
  published boolean,
  cancelled boolean
)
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
    select a.id, a.kind, a.title, a.body, a.day, to_char(a.clock, 'HH24:MI'), a.place, a.picture,
      a.published_at is not null, a.cancelled_at is not null
    from private.announcements a
    order by a.published_at desc nulls first, a.updated_at desc, a.id;
end;
$$;

-- Adds or changes an announcement. Without publish it is a draft. News that Staff
-- can see goes back to being a draft that way, but an event has to be cancelled,
-- so the people who saw it find out.
create function public.save_announcement(
  announcement_id uuid,
  kind text,
  title text,
  body text,
  day date,
  clock time,
  place text,
  picture text,
  publish boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  is_event boolean := save_announcement.kind = 'event';
  new_title text := btrim(coalesce(save_announcement.title, ''), E' \t\r\n');
  new_body text := btrim(coalesce(save_announcement.body, ''), E' \t\r\n');
  new_place text := case when is_event then btrim(coalesce(save_announcement.place, ''), E' \t\r\n') else '' end;
  new_day date := case when is_event then save_announcement.day end;
  new_clock time := case when is_event then save_announcement.clock end;
  new_start timestamptz := (new_day + new_clock) at time zone 'Asia/Bangkok';
  old private.announcements;
  live boolean;
  moved boolean;
  relocated boolean;
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;

  if announcement_id is null
    or publish is null
    or save_announcement.kind is null
    or save_announcement.kind not in ('news', 'event')
    or char_length(new_title) > 100
    or char_length(new_body) > 2000
    or char_length(new_place) > 200
    or save_announcement.picture !~ '^[0-9a-f-]{36}\.jpg$'
    or (publish and new_title = '')
    or (publish and is_event and (new_start is null or new_place = ''))
    or (publish and not is_event and new_body = '') then
    raise exception 'Invalid announcement' using errcode = '22023';
  end if;

  select * into old from private.announcements a where a.id = announcement_id for update;
  live := old.published_at is not null;
  if old.cancelled_at is not null
    or (live and old.kind <> save_announcement.kind)
    or (live and old.kind = 'event' and not publish) then
    raise exception 'Staff have already seen this' using errcode = '55000';
  end if;

  moved := live and is_event and old.starts_at <> new_start;
  relocated := live and is_event and old.place <> new_place;
  if publish and is_event and new_start <= now() and (moved or not live) then
    raise exception 'The time has passed' using errcode = '22008';
  end if;

  insert into private.announcements as a (id, kind, title, body, day, clock, place, picture, published_at)
  values (
    announcement_id, save_announcement.kind, new_title, new_body, new_day, new_clock, new_place,
    save_announcement.picture, case when publish then now() end
  )
  on conflict (id) do update
  set kind = excluded.kind,
    title = excluded.title,
    body = excluded.body,
    day = excluded.day,
    clock = excluded.clock,
    place = excluded.place,
    picture = excluded.picture,
    published_at = case when publish then coalesce(a.published_at, now()) end,
    previous_starts_at = case when moved then old.starts_at else a.previous_starts_at end,
    previous_place = case when relocated then old.place else a.previous_place end,
    changed_at = case when moved or relocated then now() else a.changed_at end,
    updated_at = now();
end;
$$;

-- Stays in the list, so the people who saw it find out.
create function public.cancel_announcement(announcement_id uuid, reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_reason text := btrim(coalesce(reason, ''), E' \t\r\n');
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;
  if char_length(new_reason) > 500 then
    raise exception 'Invalid reason' using errcode = '22023';
  end if;

  update private.announcements a
  set cancelled_at = now(), cancel_reason = nullif(new_reason, ''), updated_at = now()
  where a.id = announcement_id
    and a.kind = 'event'
    and a.published_at is not null
    and a.cancelled_at is null;
  if not found then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Only drafts, so nothing Staff can see disappears for good by mistake.
create function public.delete_announcement(announcement_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;
  delete from private.announcements a where a.id = announcement_id and a.published_at is null;
  if not found then
    raise exception 'Draft not found' using errcode = 'P0002';
  end if;
end;
$$;

-- What Staff read. The next events come first, then the latest news of any kind:
-- a change or a cancellation counts as news.
create function public.announcements()
returns table (
  id uuid,
  kind text,
  title text,
  body text,
  starts_at timestamptz,
  previous_starts_at timestamptz,
  place text,
  previous_place text,
  picture text,
  changed_at timestamptz,
  cancelled boolean,
  cancel_reason text,
  -- Not over yet. An event counts until the end of its day.
  upcoming boolean,
  news_at timestamptz
)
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
    select a.id, a.kind, a.title, a.body, a.starts_at, a.previous_starts_at, a.place, a.previous_place,
      a.picture, a.changed_at, a.cancelled_at is not null, a.cancel_reason, u.upcoming, u.news_at
    from private.announcements a
    cross join lateral (
      select
        a.kind = 'event' and a.cancelled_at is null
          and a.day >= (now() at time zone 'Asia/Bangkok')::date as upcoming,
        greatest(a.published_at, a.changed_at, a.cancelled_at) as news_at
    ) u
    where a.published_at is not null
    order by u.upcoming desc, case when u.upcoming then a.starts_at end, u.news_at desc, a.id;
end;
$$;

-- One of them, or nothing for a draft.
create function public.get_announcement(announcement_id uuid)
returns table (
  id uuid,
  kind text,
  title text,
  body text,
  starts_at timestamptz,
  previous_starts_at timestamptz,
  place text,
  previous_place text,
  picture text,
  changed_at timestamptz,
  cancelled boolean,
  cancel_reason text,
  upcoming boolean,
  news_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from public.announcements() a where a.id = announcement_id;
$$;

revoke execute on function public.list_announcements_admin() from public, anon;
revoke execute on function public.save_announcement(uuid, text, text, text, date, time, text, text, boolean) from public, anon;
revoke execute on function public.cancel_announcement(uuid, text) from public, anon;
revoke execute on function public.delete_announcement(uuid) from public, anon;
revoke execute on function public.announcements() from public, anon;
revoke execute on function public.get_announcement(uuid) from public, anon;
grant execute on function public.list_announcements_admin() to authenticated;
grant execute on function public.save_announcement(uuid, text, text, text, date, time, text, text, boolean) to authenticated;
grant execute on function public.cancel_announcement(uuid, text) to authenticated;
grant execute on function public.delete_announcement(uuid) to authenticated;
grant execute on function public.announcements() to authenticated;
grant execute on function public.get_announcement(uuid) to authenticated;

-- Pictures of events. Anyone with the address can view one, but the address is
-- random and only shown with the announcement.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('announcement-images', 'announcement-images', true, 524288, array['image/jpeg']);

-- A policy runs as the person who is uploading.
grant execute on function private.has_role(text) to authenticated;

create policy "Buddy–Budder admins upload announcement pictures"
on storage.objects for insert to authenticated
with check (bucket_id = 'announcement-images' and private.has_role('buddy_admin'));

commit;
