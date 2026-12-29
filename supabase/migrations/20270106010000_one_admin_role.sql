-- One admin role instead of three: whoever is an admin can do everything that
-- admins do. The people in private.support_handlers and private.data_keepers
-- stay apart from it, so requests to HR and deletions do not open up.

begin;

-- Everyone who had any of the three roles is an admin now. private.role_changes
-- keeps the old names, because it says what happened then.
alter table private.staff_roles drop constraint staff_roles_role_check;
insert into private.staff_roles select distinct r.staff_id, 'admin' from private.staff_roles r;
delete from private.staff_roles where role <> 'admin';
alter table private.staff_roles add constraint staff_roles_role_check check (role = 'admin');

-- What calls these two by their old name is changed below.
alter function private.is_care_admin() rename to is_admin;
alter function private.keep_a_system_admin(uuid) rename to keep_an_admin;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('admin');
$$;

create or replace function private.keep_an_admin(leaving uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform from private.staff_roles r where r.role = 'admin' order by r.staff_id for update;
  perform from private.staff s
  join private.staff_roles r on r.staff_id = s.id and r.role = 'admin'
  order by s.id for update of s;
  if exists (
    select from private.staff_roles r where r.staff_id = leaving and r.role = 'admin'
  ) and not exists (
    select from private.staff_roles r
    join private.staff s on s.id = r.staff_id
    where r.role = 'admin' and s.active and s.user_id is not null and s.id <> leaving
  ) then
    raise exception 'The last admin has to stay' using errcode = '55000';
  end if;
end;
$$;

create or replace function private.check_staff_keeper()
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can see the Staff list' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.set_staff_role(staff_id uuid, role text, granted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'Only admins can change roles' using errcode = '42501';
  end if;
  if set_staff_role.granted is null or set_staff_role.role is distinct from 'admin' then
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
    perform private.keep_an_admin(set_staff_role.staff_id);
    -- They may have lost the role while waiting for the lock.
    if not private.is_admin() then
      raise exception 'Only admins can change roles' using errcode = '42501';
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

-- Only the check changes in the other functions, so they are not repeated here.
-- private.check_may_change_login goes: it kept Buddy–Budder admins from changing
-- how other admins sign in, and every admin may do that now.
do $do$
declare
  target regprocedure;
  definition text;
begin
  for target in
    select p.oid from pg_proc p
    where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
      and p.prosrc ~ '(buddy|care|system)_admin''|is_care_admin|keep_a_system_admin|check_may_change_login\('
  loop
    definition := pg_get_functiondef(target);
    definition := regexp_replace(definition, 'private\.has_role\(''(buddy|care|system)_admin''\)', 'private.is_admin()', 'g');
    definition := replace(definition, 'private.is_care_admin()', 'private.is_admin()');
    definition := replace(definition, 'private.keep_a_system_admin(', 'private.keep_an_admin(');
    definition := regexp_replace(definition,
      '\s+if \(before\.student_id, before\.email\) is distinct from \(after\.student_id, after\.email\) then\s+perform private\.check_may_change_login\(before\.id\);\s+end if;', '');
    definition := replace(definition, E'\n  perform private.check_may_change_login(set_staff_active.staff_id);', '');
    execute definition;
  end loop;

  drop function private.check_may_change_login(uuid);

  select p.oid into target from pg_proc p
  where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace)
    and p.prosrc ~ '(buddy|care|system)_admin''|is_care_admin|keep_a_system_admin|check_may_change_login'
  limit 1;
  if found then
    raise exception '% still asks for an old role', target;
  end if;
end;
$do$;

drop policy "Mental Health admins upload survey images" on storage.objects;
create policy "Admins upload survey images" on storage.objects for insert to authenticated
with check (bucket_id = 'survey-images' and private.is_admin());
drop policy "Buddy–Budder admins upload announcement pictures" on storage.objects;
create policy "Admins upload announcement pictures" on storage.objects for insert to authenticated
with check (bucket_id = 'announcement-images' and private.is_admin());

commit;
