-- Four hints that everyone writes about themselves, and that their partner gets
-- one at a time: the first with the pair, and one more every Monday after that.
-- One that has not come yet, or was not opened, never leaves the database.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- The questions are in src/lib/hints/schema.ts.
create table private.hints (
  staff_id uuid not null references private.staff (id) on delete cascade,
  number smallint not null check (number between 1 and 4),
  body text not null check (body <> '' and char_length(body) <= 200),
  primary key (staff_id, number)
);

-- Who has opened which hint of their partner. Of the pair, so that a new partner
-- starts with closed envelopes.
create table private.opened_hints (
  pair_id uuid not null,
  reader_id uuid not null,
  number smallint not null check (number between 1 and 4),
  primary key (pair_id, reader_id, number),
  foreign key (pair_id, reader_id) references private.pair_members (pair_id, staff_id) on delete cascade
);

-- No policies on purpose: both tables are reachable only through functions.
alter table private.hints enable row level security;
alter table private.opened_hints enable row level security;

-- The first hint waits for this day when a pair was made before it. Empty means
-- that hints start with the pair.
alter table private.project add column hints_from date;

-- The day in Bangkok on which a hint opens for a pair that started then.
create function private.hint_opens_on(started_at timestamptz, number integer)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when hint_opens_on.number = 1 then f.first_day
    -- A week starts on Monday.
    else date_trunc('week', f.first_day::timestamp)::date + 7 * (hint_opens_on.number - 1)
  end
  from (
    select greatest(
      (hint_opens_on.started_at at time zone 'Asia/Bangkok')::date,
      (select p.hints_from from private.project p)
    ) as first_day
  ) f;
$$;
revoke execute on function private.hint_opens_on(timestamptz, integer) from public;

-- After the reveal there is nothing left to wait for.
create function private.hint_is_out(started_at timestamptz, number integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.revealed()
    or private.bangkok_today() >= private.hint_opens_on(hint_is_out.started_at, hint_is_out.number);
$$;
revoke execute on function private.hint_is_out(timestamptz, integer) from public;

-- The four hints of the partner in an open pair of the signed-in person, or no
-- rows. state is 'locked' (its day has not come), 'empty' (the partner has not
-- written it), 'new' or 'read'. The body is null unless read.
create function public.partner_hints(pair_id uuid)
returns table (number integer, opens_on date, state text, body text)
language sql
stable
security definer
set search_path = ''
as $$
  select n.number, private.hint_opens_on(p.started_at, n.number), s.state,
    case when s.state = 'read' then h.body end
  from private.pairs p
  join private.pair_members other on other.pair_id = p.id and other.staff_id <> private.my_staff_id()
  cross join generate_series(1, 4) as n (number)
  left join private.hints h on h.staff_id = other.staff_id and h.number = n.number
  left join private.opened_hints o
    on o.pair_id = p.id and o.reader_id = private.my_staff_id() and o.number = n.number
  cross join lateral (
    select case
      when not private.hint_is_out(p.started_at, n.number) then 'locked'
      when h.body is null then 'empty'
      when o.number is null then 'new'
      else 'read'
    end as state
  ) s
  where p.id = partner_hints.pair_id and private.is_open_pair(p.id)
  order by n.number;
$$;

-- Returns what is inside. Opening one again changes nothing.
create function public.open_hint(pair_id uuid, number integer)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_body text;
begin
  if private.my_staff_id() is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  select h.body into found_body
  from private.pairs p
  join private.pair_members other on other.pair_id = p.id and other.staff_id <> private.my_staff_id()
  join private.hints h on h.staff_id = other.staff_id and h.number = open_hint.number
  where p.id = open_hint.pair_id
    and private.is_open_pair(p.id)
    and private.hint_is_out(p.started_at, open_hint.number);
  if not found then
    raise exception 'Hint not found' using errcode = 'P0002';
  end if;
  insert into private.opened_hints (pair_id, reader_id, number)
  values (open_hint.pair_id, private.my_staff_id(), open_hint.number)
  on conflict do nothing;
  return found_body;
end;
$$;

-- Whether a hint of this person has come out for one of their partners.
create function private.hint_was_sent(staff_id uuid, number integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select from private.pair_members m
    join private.pairs p on p.id = m.pair_id
    where m.staff_id = hint_was_sent.staff_id and m.active
      and private.hint_is_out(p.started_at, hint_was_sent.number)
  );
$$;
revoke execute on function private.hint_was_sent(uuid, integer) from public;

-- What the signed-in person wrote. A hint that is sent can no longer be changed,
-- but one that was still empty on its day can be written later.
create function public.my_hints()
returns table (number integer, body text, sent boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select n.number, h.body, h.body is not null and private.hint_was_sent(me.id, n.number)
  from (select private.my_staff_id() as id) me
  cross join generate_series(1, 4) as n (number)
  left join private.hints h on h.staff_id = me.id and h.number = n.number
  where me.id is not null
  order by n.number;
$$;

-- All four in order, null or blank for one that is not written. Refuses with
-- 22023 what the page should have stopped, and with 55000 a change to a hint that
-- was sent while the page was open. Then nothing is saved.
create function public.save_hints(bodies text[])
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  given text;
  saved text;
begin
  if me is null then
    raise exception 'Only Staff write hints' using errcode = '42501';
  end if;
  if coalesce(cardinality(save_hints.bodies), 0) <> 4 then
    raise exception 'Invalid hints' using errcode = '22023';
  end if;

  for n in 1..4 loop
    given := nullif(btrim(save_hints.bodies[n], E' \t\r\n'), '');
    if char_length(given) > 200 then
      raise exception 'Invalid hints' using errcode = '22023';
    end if;
    select h.body into saved from private.hints h where h.staff_id = me and h.number = n;
    continue when saved is not distinct from given;
    if saved is not null and private.hint_was_sent(me, n) then
      raise exception 'This hint was sent' using errcode = '55000';
    end if;
    if given is null then
      delete from private.hints h where h.staff_id = me and h.number = n;
    else
      insert into private.hints as h (staff_id, number, body) values (me, n, given)
      on conflict (staff_id, number) do update set body = excluded.body;
    end if;
  end loop;
end;
$$;

-- The one hint that people could write so far becomes the first of the four.
insert into private.hints (staff_id, number, body)
select p.staff_id, 1, p.hint from private.buddy_profiles p where p.hint is not null;

-- The profile without the hint.
drop function public.my_buddy_profile();
create function public.my_buddy_profile()
returns table (alias text, expectation text, birthday date, photo text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.alias, p.expectation, p.birthday, encode(p.photo, 'base64')
  from private.buddy_profiles p
  where p.staff_id = private.my_staff_id();
$$;

drop function public.save_buddy_profile(text, text, text, date, text);
create function public.save_buddy_profile(
  alias text,
  expectation text default null,
  birthday date default null,
  photo text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  new_expectation text := nullif(btrim(save_buddy_profile.expectation), '');
  new_photo bytea := decode(save_buddy_profile.photo, 'base64');
begin
  if me is null then
    raise exception 'Only Staff have a profile' using errcode = '42501';
  end if;

  if char_length(new_expectation) > 300
    or save_buddy_profile.birthday not between '1950-01-01' and private.bangkok_today()
    or octet_length(new_photo) > 400000
    or substring(new_photo from 1 for 3) <> '\xffd8ff'::bytea then
    raise exception 'Invalid profile' using errcode = '22023';
  end if;

  insert into private.buddy_profiles as p (staff_id, alias, expectation, birthday, photo)
  values (
    me, private.checked_name(me, save_buddy_profile.alias),
    new_expectation, save_buddy_profile.birthday, new_photo
  )
  on conflict (staff_id) do update set
    alias = excluded.alias,
    expectation = excluded.expectation,
    birthday = excluded.birthday,
    photo = excluded.photo,
    updated_at = now();
end;
$$;

-- As before, without the hint, which has days of its own now.
drop function public.my_partner_profiles();
create function public.my_partner_profiles()
returns table (
  pair_id uuid,
  my_role text,
  state text,
  alias text,
  favorite_foods text,
  photo text,
  department text,
  faculty text,
  year smallint,
  major text,
  nickname text,
  full_name text,
  expectation text,
  -- Without the year, which would tell the age.
  birthday text,
  locked text[],
  reveal_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  with mine as (
    select distinct on (me.role) me.pair_id, me.role, me.active, other.staff_id
    from private.pair_members me
    join private.pair_members other on other.pair_id = me.pair_id and other.staff_id <> me.staff_id
    join private.pairs p on p.id = me.pair_id
    where me.staff_id = private.my_staff_id()
    order by me.role, me.active desc, p.started_at desc
  )
  select
    m.pair_id,
    m.role,
    st.state,
    case when st.state = 'ready' then b.alias end,
    case when 'favorite_foods' = any (f.open) then s.favorite_foods end,
    case when 'photo' = any (f.open) then encode(b.photo, 'base64') end,
    case when 'department' = any (f.open) then s.department end,
    case when 'faculty' = any (f.open) then s.faculty end,
    case when 'year' = any (f.open) then s.year end,
    case when 'major' = any (f.open) then s.major end,
    case when st.state = 'ready' and r.revealed then s.nickname end,
    case when st.state = 'ready' and r.revealed then s.full_name end,
    case when 'expectation' = any (f.open) then b.expectation end,
    case when 'birthday' = any (f.open) then to_char(b.birthday, 'MM-DD') end,
    f.locked,
    (select p.reveal_at from private.project p)
  from mine m
  join private.staff s on s.id = m.staff_id
  left join private.buddy_profiles b on b.staff_id = m.staff_id
  cross join (select private.revealed() as revealed) r
  cross join lateral (
    select case
      when not (m.active and s.active) then 'left'
      when b.alias is null and not r.revealed then 'not_joined'
      else 'ready'
    end as state
  ) st
  cross join lateral (
    select
      array(
        select p.field from private.partner_fields p
        where st.state = 'ready' and (p.shown = 'always' or p.shown = 'after_reveal' and r.revealed)
      ) as open,
      array(
        select p.field from private.partner_fields p
        where st.state = 'ready' and p.shown = 'after_reveal' and not r.revealed
        union all
        select name from unnest(array['nickname', 'full_name']) name
        where st.state = 'ready' and not r.revealed
        order by 1
      ) as locked
  ) f
  order by m.role desc;
$$;
revoke execute on function public.my_partner_profiles() from public, anon;
grant execute on function public.my_partner_profiles() to authenticated;

delete from private.partner_fields where field = 'hint';
alter table private.buddy_profiles drop column hint;

revoke execute on function public.partner_hints(uuid) from public, anon;
revoke execute on function public.open_hint(uuid, integer) from public, anon;
revoke execute on function public.my_hints() from public, anon;
revoke execute on function public.save_hints(text[]) from public, anon;
revoke execute on function public.my_buddy_profile() from public, anon;
revoke execute on function public.save_buddy_profile(text, text, date, text) from public, anon;
grant execute on function public.partner_hints(uuid) to authenticated;
grant execute on function public.open_hint(uuid, integer) to authenticated;
grant execute on function public.my_hints() to authenticated;
grant execute on function public.save_hints(text[]) to authenticated;
grant execute on function public.my_buddy_profile() to authenticated;
grant execute on function public.save_buddy_profile(text, text, date, text) to authenticated;

commit;
