-- What people see about their partner (B3). What the partner keeps secret until
-- the reveal never leaves the database.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- When everyone finds out who their partner is. Empty means not yet known, and
-- then nothing is revealed. The reveal can be known before the end of the
-- project; without an end the deletions work as if there were no row.
alter table private.project add column reveal_at timestamptz;
alter table private.project alter column ends_on drop not null;

-- When a partner sees each of these. HR has not decided yet (VLV-3), so this
-- shows the least; change a row and it counts at once. The names are not here on
-- purpose: they always wait for the reveal.
create table private.partner_fields (
  field text primary key,
  shown text not null check (shown in ('always', 'after_reveal', 'never'))
);
insert into private.partner_fields (field, shown) values
  ('hint', 'always'),
  ('favorite_foods', 'always'),
  ('photo', 'after_reveal'),
  ('department', 'after_reveal'),
  ('faculty', 'after_reveal'),
  ('year', 'after_reveal'),
  ('major', 'after_reveal'),
  ('expectation', 'never'),
  ('birthday', 'never');
-- No policies on purpose: reachable only through functions.
alter table private.partner_fields enable row level security;

create function private.revealed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(now() >= (select p.reveal_at from private.project p), false);
$$;
revoke execute on function private.revealed() from public;

-- The partners of the signed-in person: one row for each role they have or had,
-- with the pair that is open, or else the last one. Takes no argument, so nobody
-- can ask about someone else, and returns no ID of the partner.
--
-- state is 'ready', 'not_joined' (the partner has not chosen an alias, and the
-- names are still secret) or 'left' (the pair ended or the partner was turned
-- off, without saying which). Everything about the partner is null unless ready.
-- locked names what waits for the reveal, whether or not there is anything, so a
-- null that is not in it was never filled in.
create function public.my_partner_profiles()
returns table (
  pair_id uuid,
  my_role text,
  state text,
  alias text,
  hint text,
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
    case when 'hint' = any (f.open) then b.hint end,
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

commit;
