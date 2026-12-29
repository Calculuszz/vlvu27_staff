-- The pager on the Overview has a hand on it until someone has opened the event.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Who has opened which event. Not when, because nobody needs that.
create table private.opened_events (
  announcement_id uuid not null references private.announcements (id) on delete cascade,
  staff_id uuid not null references private.staff (id) on delete cascade,
  primary key (announcement_id, staff_id)
);
create index on private.opened_events (staff_id);
-- No policies: only the functions below read or write it.
alter table private.opened_events enable row level security;

-- True the first time. Does nothing for news, or for an event Staff cannot see.
create function public.open_event(event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
begin
  if me is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  insert into private.opened_events (announcement_id, staff_id)
  select a.id, me from private.announcements a
  where a.id = open_event.event_id and a.kind = 'event' and a.published_at is not null
  on conflict do nothing;
  return found;
end;
$$;

-- Only about whoever is asking.
create function public.event_opened(event_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
begin
  if me is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  return exists (
    select from private.opened_events o
    where o.announcement_id = event_opened.event_id and o.staff_id = me
  );
end;
$$;

revoke execute on function public.open_event(uuid) from public, anon;
revoke execute on function public.event_opened(uuid) from public, anon;
grant execute on function public.open_event(uuid) to authenticated;
grant execute on function public.event_opened(uuid) to authenticated;

commit;
