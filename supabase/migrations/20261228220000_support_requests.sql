-- C4: Staff ask HR to get in touch. These requests name the person, so they are
-- kept apart from the anonymous messages and the Mood Check: nothing here points
-- to either of them (D3).

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  topic text not null,
  channel text not null,
  contact text not null,
  details text,
  requested_at timestamptz not null default now(),
  closed_at timestamptz
);

-- One open request per person. Sending again changes that request.
create unique index support_requests_open_idx
  on public.support_requests (user_id) where closed_at is null;

-- No policies on purpose: the table is reachable only through the functions below.
alter table public.support_requests enable row level security;

-- Skips Saturdays and Sundays, but knows nothing about public holidays.
create function private.add_working_days(start date, days integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select d.day
  from (
    select start + n as day
    from generate_series(1, days * 7) n
    where extract(isodow from start + n) < 6
  ) d
  order by d.day
  offset days - 1
  limit 1;
$$;
revoke execute on function private.add_working_days(date, integer) from public;

-- Only one's own open request, or no rows.
create function public.my_support_request()
returns table (
  topic text,
  channel text,
  contact text,
  details text,
  requested_on date,
  due_on date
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
    select r.topic, r.channel, r.contact, r.details, d.day, private.add_working_days(d.day, 2)
    from public.support_requests r
    cross join lateral (select (r.requested_at at time zone 'Asia/Bangkok')::date as day) d
    where r.user_id = auth.uid() and r.closed_at is null;
end;
$$;

create function public.request_support(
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

  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if coalesce(request_support.topic, '') not in ('project', 'study', 'relationship', 'mind', 'unsure')
    or coalesce(request_support.channel, '') not in ('phone', 'line', 'meet')
    or coalesce(char_length(given_contact), 0) not between 1 and 100
    or (request_support.channel = 'phone' and given_contact !~ '^0[0-9]{9}$')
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
    details = excluded.details;
end;
$$;

-- Deletes the open request, so nothing is kept about someone who changed their mind.
create function public.cancel_support_request()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  delete from public.support_requests r
  where r.user_id = auth.uid() and r.closed_at is null;
end;
$$;

revoke execute on function public.my_support_request() from public, anon;
revoke execute on function public.request_support(text, text, text, text) from public, anon;
revoke execute on function public.cancel_support_request() from public, anon;
grant execute on function public.my_support_request() to authenticated;
grant execute on function public.request_support(text, text, text, text) to authenticated;
grant execute on function public.cancel_support_request() to authenticated;
