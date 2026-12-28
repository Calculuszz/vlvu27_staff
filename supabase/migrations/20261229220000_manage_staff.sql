-- The main system admin gives out roles. They and the Buddy–Budder admins keep
-- the Staff list: importing the file from HR, adding, changing and turning off.

begin;

-- Who changed whose role, and when. Never changed or read by the app.
create table private.role_changes (
  id bigint generated always as identity primary key,
  staff_id uuid not null references private.staff (id) on delete cascade,
  role text not null,
  granted boolean not null,
  changed_by uuid references private.staff (id) on delete set null,
  changed_at timestamptz not null default now()
);
alter table private.role_changes enable row level security;

-- What someone likes to eat: up to five names in one text, with commas between
-- them. string_to_array(favorite_foods, ', ') gives the list.
alter table private.staff add column favorite_foods text check (btrim(favorite_foods) <> '');

-- The same function as before, with the food. It has to be made again, because
-- Postgres does not add a column to what a function returns.
drop function public.my_staff_info();
create function public.my_staff_info()
returns table (
  student_id text, email text, full_name text, nickname text, department text,
  faculty text, major text, year smallint, favorite_foods text, roles text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.student_id, s.email, s.full_name, s.nickname, s.department, s.faculty, s.major, s.year,
    s.favorite_foods,
    array(select r.role from private.staff_roles r where r.staff_id = s.id order by r.role)
  from private.staff s
  where s.id = private.my_staff_id();
$$;
revoke execute on function public.my_staff_info() from public, anon;
grant execute on function public.my_staff_info() to authenticated;

-- Everyone who can get a role. The login tells people with one nickname apart.
create function public.list_staff_roles()
returns table (id uuid, name text, login text, department text, signed_in boolean, roles text[])
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_role('system_admin') then
    raise exception 'Only the main system admin can see roles' using errcode = '42501';
  end if;
  return query
  select s.id, coalesce(s.nickname, s.full_name, s.student_id, s.email), coalesce(s.student_id, s.email),
    s.department, s.user_id is not null,
    array(select r.role from private.staff_roles r where r.staff_id = s.id order by r.role)
  from private.staff s
  where s.active
  order by 2, 3;
end;
$$;

-- Refuses to go on when nobody else could give out roles afterwards. Locks the
-- rows first, so that two admins cannot remove each other at the same time.
create function private.keep_a_system_admin(leaving uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform from private.staff_roles r where r.role = 'system_admin' order by r.staff_id for update;
  perform from private.staff s
  join private.staff_roles r on r.staff_id = s.id and r.role = 'system_admin'
  order by s.id for update of s;
  if exists (
    select from private.staff_roles r where r.staff_id = leaving and r.role = 'system_admin'
  ) and not exists (
    select from private.staff_roles r
    join private.staff s on s.id = r.staff_id
    where r.role = 'system_admin' and s.active and s.user_id is not null and s.id <> leaving
  ) then
    raise exception 'The last main system admin has to stay' using errcode = '55000';
  end if;
end;
$$;
revoke execute on function private.keep_a_system_admin(uuid) from public;

create function public.set_staff_role(staff_id uuid, role text, granted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_role('system_admin') then
    raise exception 'Only the main system admin can change roles' using errcode = '42501';
  end if;
  if set_staff_role.role is null or set_staff_role.granted is null
    or set_staff_role.role not in ('buddy_admin', 'care_admin', 'system_admin') then
    raise exception 'Unknown role' using errcode = '22023';
  end if;
  perform from private.staff s where s.id = set_staff_role.staff_id and s.active;
  if not found then
    raise exception 'No such active person' using errcode = 'P0002';
  end if;

  if granted then
    insert into private.staff_roles values (set_staff_role.staff_id, set_staff_role.role)
    on conflict do nothing;
  else
    if set_staff_role.role = 'system_admin' then
      perform private.keep_a_system_admin(set_staff_role.staff_id);
      -- They may have lost the role while waiting for the lock.
      if not private.has_role('system_admin') then
        raise exception 'Only the main system admin can change roles' using errcode = '42501';
      end if;
    end if;
    delete from private.staff_roles r
    where r.staff_id = set_staff_role.staff_id and r.role = set_staff_role.role;
  end if;

  if found then
    insert into private.role_changes (staff_id, role, granted, changed_by)
    values (set_staff_role.staff_id, set_staff_role.role, set_staff_role.granted, private.my_staff_id());
  end if;
end;
$$;

-- Stops everyone who may not keep the Staff list.
create function private.check_staff_keeper()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not (private.has_role('buddy_admin') or private.has_role('system_admin')) then
    raise exception 'Only admins can see the Staff list' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.check_staff_keeper() from public;

create function public.list_staff()
returns table (
  id uuid, student_id text, email text, full_name text, nickname text, department text,
  faculty text, major text, year smallint, favorite_foods text, active boolean, signed_in boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_staff_keeper();
  return query
  select s.id, s.student_id, s.email, s.full_name, s.nickname, s.department,
    s.faculty, s.major, s.year, s.favorite_foods, s.active, s.user_id is not null
  from private.staff s
  order by s.nickname nulls last, s.student_id, s.email;
end;
$$;

create function public.staff_departments()
returns setof text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_staff_keeper();
  return query select d.name from private.departments d order by d.position;
end;
$$;

-- The rules for one person, after trimming. src/lib/staff/schema.ts has the same
-- ones with a message for each. The year is text, because a file can hold anything.
create function private.valid_staff(
  student_id text, email text, full_name text, nickname text,
  department text, faculty text, major text, year text, favorite_foods text
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select (valid_staff.student_id is not null or valid_staff.email is not null)
    and coalesce(valid_staff.student_id ~ '^[0-9]{10}$', true)
    and coalesce(valid_staff.email ~ '^[^\s@]+@[^\s@]+$', true)
    and coalesce(valid_staff.year ~ '^[1-9]$', true)
    and coalesce(greatest(
      char_length(valid_staff.email), char_length(valid_staff.full_name), char_length(valid_staff.nickname),
      char_length(valid_staff.faculty), char_length(valid_staff.major), char_length(valid_staff.favorite_foods)
    ), 0) <= 200
    and coalesce(cardinality(string_to_array(valid_staff.favorite_foods, ',')) <= 5, true)
    and (
      valid_staff.department is null
      or exists (select from private.departments d where d.name = valid_staff.department)
    );
$$;
revoke execute on function private.valid_staff(text, text, text, text, text, text, text, text, text) from public;

-- What each row of a file would do. Both functions below use it, so what an admin
-- sees first is what then happens. A blank cell keeps what is there. The student
-- ID and email of someone who has signed in or has a role also stay, because
-- they decide who gets in: change those one person at a time.
create function private.staff_import(rows jsonb)
returns table (
  number bigint, staff_id uuid, status text, student_id text, email text, full_name text,
  nickname text, department text, faculty text, major text, year smallint, favorite_foods text
)
language sql
stable
set search_path = ''
as $$
  with given as (
    select item.number,
      lower(nullif(btrim(item.value ->> 'student_id'), '')) as student_id,
      lower(nullif(btrim(item.value ->> 'email'), '')) as email,
      nullif(btrim(item.value ->> 'full_name'), '') as full_name,
      nullif(btrim(item.value ->> 'nickname'), '') as nickname,
      nullif(btrim(item.value ->> 'department'), '') as department,
      nullif(btrim(item.value ->> 'faculty'), '') as faculty,
      nullif(btrim(item.value ->> 'major'), '') as major,
      nullif(btrim(item.value ->> 'year'), '') as year,
      nullif(btrim(item.value ->> 'favorite_foods'), '') as favorite_foods
    from jsonb_array_elements(rows) with ordinality as item (value, number)
  ), matched as (
    select g.*, coalesce(by_id.id, by_email.id) as found_id,
      coalesce(
        by_id.id <> by_email.id
        or (by_id.id is null and by_email.student_id <> g.student_id),
        false
      )
      or (g.student_id is not null and count(*) over (partition by g.student_id) > 1)
      or (g.email is not null and count(*) over (partition by g.email) > 1) as clashes
    from given g
    left join private.staff by_id on by_id.student_id = g.student_id
    left join private.staff by_email on by_email.email = g.email
  ), merged as (
    select m.number, m.found_id, m.clashes,
      private.valid_staff(
        m.student_id, m.email, m.full_name, m.nickname, m.department, m.faculty, m.major, m.year,
        m.favorite_foods
      ) as valid,
      case when fixed.ids then s.student_id else coalesce(m.student_id, s.student_id) end as student_id,
      case when fixed.ids then s.email else coalesce(m.email, s.email) end as email,
      coalesce(m.full_name, s.full_name) as full_name,
      coalesce(m.nickname, s.nickname) as nickname,
      coalesce(m.department, s.department) as department,
      coalesce(m.faculty, s.faculty) as faculty,
      coalesce(m.major, s.major) as major,
      coalesce(m.year, s.year::text) as year,
      coalesce(m.favorite_foods, s.favorite_foods) as favorite_foods,
      count(*) filter (where m.found_id is not null) over (partition by m.found_id) > 1 as repeated,
      s.student_id as old_student_id, s.email as old_email, s.full_name as old_full_name,
      s.nickname as old_nickname, s.department as old_department, s.faculty as old_faculty,
      s.major as old_major, s.year::text as old_year, s.favorite_foods as old_favorite_foods
    from matched m
    left join private.staff s on s.id = m.found_id
    cross join lateral (
      select s.user_id is not null
        or exists (select from private.staff_roles r where r.staff_id = s.id) as ids
    ) fixed
  )
  select m.number, m.found_id,
    case
      when not m.valid then 'invalid'
      when m.clashes or m.repeated then 'clash'
      when m.found_id is null then 'new'
      when (m.student_id, m.email, m.full_name, m.nickname, m.department, m.faculty, m.major, m.year,
        m.favorite_foods)
        is not distinct from (m.old_student_id, m.old_email, m.old_full_name, m.old_nickname,
          m.old_department, m.old_faculty, m.old_major, m.old_year, m.old_favorite_foods) then 'same'
      else 'changed'
    end,
    m.student_id, m.email, m.full_name, m.nickname, m.department, m.faculty, m.major,
    case when m.valid then m.year::smallint end, m.favorite_foods
  from merged m;
$$;
revoke execute on function private.staff_import(jsonb) from public;

create function public.preview_staff_import(rows jsonb)
returns table (number bigint, staff_id uuid, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_staff_keeper();
  return query select i.number, i.staff_id, i.status from private.staff_import(rows) i order by i.number;
end;
$$;

-- All or nothing. Returns how many people were added and changed.
create function public.import_staff(rows jsonb)
returns table (added integer, changed integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_staff_keeper();
  -- One import at a time, or two of them could add the same person.
  lock table private.staff in share row exclusive mode;

  if exists (select from private.staff_import(rows) i where i.status in ('invalid', 'clash')) then
    raise exception 'Some rows are not valid' using errcode = '22023';
  end if;

  return query
  with work as materialized (
    select * from private.staff_import(rows)
  ), inserted as (
    insert into private.staff
      (student_id, email, full_name, nickname, department, faculty, major, year, favorite_foods)
    select w.student_id, w.email, w.full_name, w.nickname, w.department, w.faculty, w.major, w.year,
      w.favorite_foods
    from work w where w.status = 'new'
    returning 1
  ), updated as (
    update private.staff s
    set student_id = w.student_id, email = w.email, full_name = w.full_name, nickname = w.nickname,
      department = w.department, faculty = w.faculty, major = w.major, year = w.year,
      favorite_foods = w.favorite_foods
    from work w
    where w.status = 'changed' and s.id = w.staff_id
    returning 1
  )
  select (select count(*)::integer from inserted), (select count(*)::integer from updated);
end;
$$;

-- Only the main system admin may change who can sign in as someone with a role.
-- Otherwise a Buddy–Budder admin could give that role to another account.
create function private.check_may_change_login(person uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if exists (select from private.staff_roles r where r.staff_id = person)
    and not private.has_role('system_admin') then
    raise exception 'Only the main system admin can change this person' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.check_may_change_login(uuid) from public;

-- Adds someone when there is no staff_id. Here a blank removes what was there.
create function public.save_staff(
  staff_id uuid, student_id text, email text, full_name text, nickname text,
  department text, faculty text, major text, year text, favorite_foods text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  before private.staff;
  after private.staff;
begin
  perform private.check_staff_keeper();
  after.student_id := lower(nullif(btrim(save_staff.student_id), ''));
  after.email := lower(nullif(btrim(save_staff.email), ''));
  after.full_name := nullif(btrim(save_staff.full_name), '');
  after.nickname := nullif(btrim(save_staff.nickname), '');
  after.department := nullif(btrim(save_staff.department), '');
  after.faculty := nullif(btrim(save_staff.faculty), '');
  after.major := nullif(btrim(save_staff.major), '');
  after.favorite_foods := nullif(btrim(save_staff.favorite_foods), '');
  if not private.valid_staff(
    after.student_id, after.email, after.full_name, after.nickname,
    after.department, after.faculty, after.major, nullif(btrim(save_staff.year), ''), after.favorite_foods
  ) then
    raise exception 'Invalid person' using errcode = '22023';
  end if;
  after.year := nullif(btrim(save_staff.year), '')::smallint;

  -- Checked here and not by the unique keys, because Postgres would log the email.
  lock table private.staff in share row exclusive mode;
  if exists (
    select from private.staff s
    where s.id is distinct from save_staff.staff_id
      and (s.student_id = after.student_id or s.email = after.email)
  ) then
    raise exception 'Someone else has this student ID or email' using errcode = '23505';
  end if;

  if save_staff.staff_id is null then
    insert into private.staff
      (student_id, email, full_name, nickname, department, faculty, major, year, favorite_foods)
    values (after.student_id, after.email, after.full_name, after.nickname,
      after.department, after.faculty, after.major, after.year, after.favorite_foods);
    return;
  end if;

  select * into before from private.staff s where s.id = save_staff.staff_id;
  if not found then
    raise exception 'No such person' using errcode = 'P0002';
  end if;
  if (before.student_id, before.email) is distinct from (after.student_id, after.email) then
    perform private.check_may_change_login(before.id);
  end if;
  update private.staff s
  set student_id = after.student_id, email = after.email, full_name = after.full_name,
    nickname = after.nickname, department = after.department, faculty = after.faculty,
    major = after.major, year = after.year, favorite_foods = after.favorite_foods
  where s.id = before.id;
end;
$$;

-- Turning someone off keeps their row, their account and their roles, so turning
-- them on again brings everything back.
create function public.set_staff_active(staff_id uuid, active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.check_staff_keeper();
  perform private.check_may_change_login(set_staff_active.staff_id);
  if set_staff_active.active is null then
    raise exception 'On or off' using errcode = '22023';
  end if;
  if not set_staff_active.active then
    perform private.keep_a_system_admin(set_staff_active.staff_id);
    perform private.check_staff_keeper();
  end if;
  update private.staff s set active = set_staff_active.active where s.id = set_staff_active.staff_id;
  if not found then
    raise exception 'No such person' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.list_staff_roles() from public, anon;
revoke execute on function public.set_staff_role(uuid, text, boolean) from public, anon;
revoke execute on function public.list_staff() from public, anon;
revoke execute on function public.staff_departments() from public, anon;
revoke execute on function public.preview_staff_import(jsonb) from public, anon;
revoke execute on function public.import_staff(jsonb) from public, anon;
revoke execute on function public.save_staff(uuid, text, text, text, text, text, text, text, text, text) from public, anon;
revoke execute on function public.set_staff_active(uuid, boolean) from public, anon;
grant execute on function public.list_staff_roles() to authenticated;
grant execute on function public.set_staff_role(uuid, text, boolean) to authenticated;
grant execute on function public.list_staff() to authenticated;
grant execute on function public.staff_departments() to authenticated;
grant execute on function public.preview_staff_import(jsonb) to authenticated;
grant execute on function public.import_staff(jsonb) to authenticated;
grant execute on function public.save_staff(uuid, text, text, text, text, text, text, text, text, text) to authenticated;
grant execute on function public.set_staff_active(uuid, boolean) to authenticated;

commit;
