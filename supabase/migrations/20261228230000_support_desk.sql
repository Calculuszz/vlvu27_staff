-- C10: the two people in HR who answer the requests from C4, and what they do
-- with them. Everyone else, including Mental Health admins, sees nothing.

-- One main person and one backup. Being in this table is what gives access, so
-- it is only changed with SQL (see README). There can never be a third.
create table private.support_handlers (
  duty text primary key check (duty in ('main', 'backup')),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  name text not null
);
alter table private.support_handlers enable row level security;

alter table public.support_requests
  add column updated_at timestamptz not null default now(),
  -- Until someone takes it, a request belongs to the main person, and to the
  -- backup once it is overdue.
  add column taken_by text,
  add column contacted_at timestamptz;

-- Every time a contact was opened (D4). It outlives the request, and never says
-- who asked.
create table private.support_views (
  id bigint generated always as identity primary key,
  request_id uuid references public.support_requests (id) on delete set null,
  viewer_id uuid references auth.users (id) on delete set null,
  -- Kept as it was, in case HR changes the two people later.
  viewer_name text not null,
  channel text not null,
  viewed_at timestamptz not null default now()
);
create index support_views_request_idx on private.support_views (request_id);
alter table private.support_views enable row level security;

create function private.support_duty()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select h.duty from private.support_handlers h where h.user_id = auth.uid();
$$;
revoke execute on function private.support_duty() from public;

create function private.bangkok_day(moment timestamptz)
returns date
language sql
stable
set search_path = ''
as $$
  select (moment at time zone 'Asia/Bangkok')::date;
$$;
revoke execute on function private.bangkok_day(timestamptz) from public;

-- HR has two working days, not counting the day of the request.
create function private.support_due(request public.support_requests)
returns date
language sql
stable
set search_path = ''
as $$
  select private.add_working_days(private.bangkok_day(request.requested_at), 2);
$$;
revoke execute on function private.support_due(public.support_requests) from public;

create function private.support_overdue(request public.support_requests)
returns boolean
language sql
stable
set search_path = ''
as $$
  select request.closed_at is null
    and request.contacted_at is null
    and private.bangkok_day(now()) > private.support_due(request);
$$;
revoke execute on function private.support_overdue(public.support_requests) from public;

-- Nobody can ask until both people are there to answer.
create function public.support_is_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select count(*) = 2 from private.support_handlers;
$$;

-- What the person who asked can see also says how far HR has come.
drop function public.my_support_request();
create function public.my_support_request()
returns table (
  topic text,
  channel text,
  contact text,
  details text,
  requested_on date,
  due_on date,
  opened_on date,
  contacted_on date,
  overdue boolean
)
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
    select r.topic, r.channel, r.contact, r.details,
      private.bangkok_day(r.requested_at),
      private.support_due(r),
      (select private.bangkok_day(min(v.viewed_at)) from private.support_views v where v.request_id = r.id),
      private.bangkok_day(r.contacted_at),
      private.support_overdue(r)
    from public.support_requests r
    where r.user_id = auth.uid() and r.closed_at is null;
end;
$$;

create or replace function public.request_support(
  topic text,
  channel text,
  contact text,
  details text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  given_contact text := btrim(request_support.contact, E' \t\r\n');
  given_details text := nullif(btrim(request_support.details, E' \t\r\n'), '');
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  if not public.support_is_ready() then
    raise exception 'Nobody can answer requests yet' using errcode = '55000';
  end if;

  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if coalesce(request_support.topic, '') not in ('project', 'study', 'relationship', 'mind', 'unsure')
    or coalesce(request_support.channel, '') not in ('line', 'instagram')
    or coalesce(char_length(given_contact), 0) not between 1 and 100
    or char_length(given_details) > 1000 then
    raise exception 'Invalid request' using errcode = '22023';
  end if;

  -- Sending again after a lost connection must not make a second request, and
  -- changing the contact must not move the date HR has to answer by.
  insert into public.support_requests as r (user_id, topic, channel, contact, details)
  values (auth.uid(), request_support.topic, request_support.channel, given_contact, given_details)
  on conflict (user_id) where closed_at is null do update
  set topic = excluded.topic,
    channel = excluded.channel,
    contact = excluded.contact,
    details = excluded.details,
    updated_at = now()
  -- HR is told about changes, so saving the same thing again is not one.
  where (r.topic, r.channel, r.contact, r.details)
    is distinct from (excluded.topic, excluded.channel, excluded.contact, excluded.details);
end;
$$;

-- One row for the two people in HR, and none for anyone else.
create function public.my_support_duty()
returns table (duty text, waiting integer, overdue integer)
language sql
stable
security definer
set search_path = ''
as $$
  select d.duty,
    (select count(*)::integer from public.support_requests r where r.closed_at is null and r.contacted_at is null),
    (select count(*)::integer from public.support_requests r where private.support_overdue(r))
  from private.support_duty() d (duty)
  where d.duty is not null;
$$;

-- Without the contact or the details: reading those is recorded.
create function public.list_support_requests()
returns table (
  id uuid,
  topic text,
  channel text,
  status text,
  handler text,
  mine boolean,
  due_on date,
  days_left integer,
  contacted_on date,
  delete_on date,
  changed boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  my_duty text := private.support_duty();
begin
  if my_duty is null then
    raise exception 'Only the two people in HR can see requests' using errcode = '42501';
  end if;

  return query
    select r.id, r.topic, r.channel, s.status, h.name, coalesce(r.taken_by = my_duty, false),
      private.support_due(r),
      private.support_due(r) - private.bangkok_day(now()),
      private.bangkok_day(r.contacted_at),
      private.bangkok_day(r.closed_at) + 30,
      r.closed_at is null and coalesce(
        r.updated_at > (select max(v.viewed_at) from private.support_views v where v.request_id = r.id),
        false
      )
    from public.support_requests r
    cross join lateral (
      select case
        when r.closed_at is not null then 'closed'
        when r.contacted_at is not null then 'caring'
        else 'waiting'
      end as status
    ) s
    left join private.support_handlers h on h.duty = coalesce(
      r.taken_by,
      case when private.support_overdue(r) then 'backup' else 'main' end
    )
    order by array_position(array['waiting', 'caring', 'closed'], s.status),
      r.closed_at desc, r.requested_at, r.id;
end;
$$;

-- Records who looked in the same step, so nobody can look without a trace.
create function public.open_support_request(request_id uuid)
returns table (channel text, contact text, details text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_request public.support_requests;
begin
  if private.support_duty() is null then
    raise exception 'Only the two people in HR can see requests' using errcode = '42501';
  end if;

  select * into found_request from public.support_requests r
  where r.id = open_support_request.request_id and r.closed_at is null
  for update;
  if not found then
    raise exception 'No such open request' using errcode = 'P0002';
  end if;

  insert into private.support_views (request_id, viewer_id, viewer_name, channel)
  select found_request.id, h.user_id, h.name, found_request.channel
  from private.support_handlers h where h.user_id = auth.uid();

  return query select found_request.channel, found_request.contact, found_request.details;
end;
$$;

-- "waiting" takes back a contact that was marked by mistake.
create function public.update_support_request(request_id uuid, step text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_duty text := private.support_duty();
  found_request public.support_requests;
begin
  if my_duty is null then
    raise exception 'Only the two people in HR can see requests' using errcode = '42501';
  end if;
  if coalesce(step, '') not in ('take', 'contacted', 'waiting', 'close') then
    raise exception 'Unknown step' using errcode = '22023';
  end if;

  select * into found_request from public.support_requests r
  where r.id = update_support_request.request_id and r.closed_at is null
  for update;
  if not found then
    raise exception 'No such open request' using errcode = 'P0002';
  end if;
  if step = 'close' and found_request.contacted_at is null then
    raise exception 'Get in touch before closing' using errcode = '55000';
  end if;

  update public.support_requests r
  set taken_by = case when step in ('take', 'contacted') then my_duty else r.taken_by end,
    contacted_at = case step
      when 'contacted' then coalesce(r.contacted_at, now())
      when 'waiting' then null
      else r.contacted_at
    end,
    closed_at = case when step = 'close' then now() end
  where r.id = found_request.id;
end;
$$;

create function public.list_support_views()
returns table (id bigint, viewer text, channel text, viewed_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.support_duty() is null then
    raise exception 'Only the two people in HR can see requests' using errcode = '42501';
  end if;

  return query
    select v.id, v.viewer_name, v.channel, v.viewed_at
    from private.support_views v
    order by v.viewed_at desc, v.id desc
    limit 50;
end;
$$;

revoke execute on function public.support_is_ready() from public, anon;
revoke execute on function public.my_support_request() from public, anon;
revoke execute on function public.my_support_duty() from public, anon;
revoke execute on function public.list_support_requests() from public, anon;
revoke execute on function public.open_support_request(uuid) from public, anon;
revoke execute on function public.update_support_request(uuid, text) from public, anon;
revoke execute on function public.list_support_views() from public, anon;
grant execute on function public.support_is_ready() to authenticated;
grant execute on function public.my_support_request() to authenticated;
grant execute on function public.my_support_duty() to authenticated;
grant execute on function public.list_support_requests() to authenticated;
grant execute on function public.open_support_request(uuid) to authenticated;
grant execute on function public.update_support_request(uuid, text) to authenticated;
grant execute on function public.list_support_views() to authenticated;
