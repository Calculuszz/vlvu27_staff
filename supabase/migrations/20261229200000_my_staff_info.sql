-- What HR has written about the person who is signed in, for the profile page.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Takes no argument on purpose, so nobody can ask about someone else. Returns no
-- row for someone who is not on the list or was turned off.
create function public.my_staff_info()
returns table (
  student_id text,
  email text,
  full_name text,
  nickname text,
  department text,
  faculty text,
  major text,
  year smallint,
  roles text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.student_id, s.email, s.full_name, s.nickname, s.department, s.faculty, s.major, s.year,
    array(select r.role from private.staff_roles r where r.staff_id = s.id order by r.role)
  from private.staff s
  where s.id = private.my_staff_id();
$$;
revoke execute on function public.my_staff_info() from public, anon;
grant execute on function public.my_staff_info() to authenticated;

commit;
