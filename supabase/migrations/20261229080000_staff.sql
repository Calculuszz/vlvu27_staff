-- The shared Staff list and roles. Sign-in (A1), roles (A3), pairs (B10) and the
-- Mental Health results by department all read from here.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

create table private.staff (
  id uuid primary key default gen_random_uuid(),
  -- The part before the @ of a student email. Lower case like emails, so both
  -- can be compared as they are.
  student_id text unique check (student_id ~ '^\S+$' and student_id = lower(student_id)),
  -- For people without a student email, who are added one by one.
  email text unique check (email ~ '^[^\s@]+@[^\s@]+$' and email = lower(email)),
  -- Secret until the reveal day. Empty when HR has not told us, never ''.
  full_name text check (btrim(full_name) <> ''),
  nickname text check (btrim(nickname) <> ''),
  department text references private.departments (name) on update cascade,
  faculty text check (btrim(faculty) <> ''),
  major text check (btrim(major) <> ''),
  year smallint check (year > 0),
  -- Turned off instead of deleting the row, because pairs and scores refer to it.
  active boolean not null default true,
  -- Filled in at the first sign-in.
  user_id uuid unique references auth.users (id) on delete set null,
  check (student_id is not null or email is not null)
);

-- Someone without a row here is ordinary Staff.
create table private.staff_roles (
  staff_id uuid not null references private.staff (id) on delete cascade,
  role text not null check (role in ('buddy_admin', 'care_admin', 'system_admin')),
  primary key (staff_id, role)
);

-- No policies on purpose: both tables are reachable only through functions.
alter table private.staff enable row level security;
alter table private.staff_roles enable row level security;

-- These two were left out when they were made. Only functions that run as the
-- owner read them, so nothing else changes.
alter table private.departments enable row level security;
alter table private.feedback_passes enable row level security;

-- Who is signed in, or null for someone who is not on the list or was turned off.
create function private.my_staff_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id from private.staff s where s.user_id = auth.uid() and s.active;
$$;
revoke execute on function private.my_staff_id() from public;

commit;
