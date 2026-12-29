begin;

-- Staff write their own favorite foods, because HR's list does not have them. The
-- rules are the ones in private.valid_staff. Null takes them all away.
create function public.set_my_favorite_foods(foods text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  written text := nullif(btrim(foods), '');
begin
  if me is null then
    raise exception 'not staff' using errcode = '42501';
  end if;
  if char_length(written) > 200 or cardinality(string_to_array(written, ',')) > 5 then
    raise exception 'invalid foods' using errcode = '22023';
  end if;
  update private.staff s set favorite_foods = written where s.id = me;
end;
$$;
revoke execute on function public.set_my_favorite_foods(text) from public, anon;
grant execute on function public.set_my_favorite_foods(text) to authenticated;

commit;
