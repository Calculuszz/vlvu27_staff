-- B8, B14: says what an import really keeps, and lets an admin say that a clip
-- works without showing one that another admin has hidden.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- Now also gives the student ID and email that someone has afterwards. A file does
-- not change those of someone who has signed in or has a role, and the page cannot
-- know who has one.
drop function public.preview_staff_import(jsonb);
create function public.preview_staff_import(rows jsonb)
returns table (number bigint, staff_id uuid, status text, student_id text, email text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_staff_keeper();
  return query
  select i.number, i.staff_id, i.status, i.student_id, i.email
  from private.staff_import(rows) i
  order by i.number;
end;
$$;

-- An admin looked at a clip that Staff could not open, and it plays. Whether it is
-- hidden stays, because someone else may have hidden it in the meantime.
create function public.clip_works(clip_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_role('buddy_admin') then
    raise exception 'Buddy–Budder admins only' using errcode = '42501';
  end if;
  update private.clips c set failed_at = null where c.id = clip_works.clip_id;
  if not found then
    raise exception 'Clip not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.preview_staff_import(jsonb) from public, anon;
revoke execute on function public.clip_works(uuid) from public, anon;
grant execute on function public.preview_staff_import(jsonb) to authenticated;
grant execute on function public.clip_works(uuid) to authenticated;

commit;
