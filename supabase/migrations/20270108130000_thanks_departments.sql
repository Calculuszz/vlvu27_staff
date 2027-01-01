begin;

-- Every department on the chart, in its order, even one where nobody can be
-- thanked yet. A group of small ones, which only Mood Check uses, is not one.
create function public.thanks_departments()
returns setof text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  return query
    select d.name from private.departments d
    where not exists (select from private.departments small where small.part_of = d.name)
    order by d.position;
end;
$$;

-- The sender types a name, so people with one name in one department have to be
-- told apart. Nobody else's year and faculty are given.
drop function public.thanks_people();
create function public.thanks_people()
returns table (id uuid, name text, department text, is_me boolean, detail text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if private.my_staff_id() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  return query
    select p.id, p.name, p.department, p.id = auth.uid(),
      case when count(*) over (partition by lower(regexp_replace(p.name, '\s', '', 'g')), p.department) > 1
        then nullif(concat_ws(' ', 'ปี ' || s.year, s.faculty), '')
      end
    from private.staff_people() p
    join private.staff s on s.user_id = p.id
    order by p.name, p.department, p.id;
end;
$$;

revoke execute on function public.thanks_departments() from public, anon;
revoke execute on function public.thanks_people() from public, anon;
grant execute on function public.thanks_departments() to authenticated;
grant execute on function public.thanks_people() to authenticated;

commit;
