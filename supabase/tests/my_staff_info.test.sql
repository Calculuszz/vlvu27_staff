begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;

-- 1 and 2 are Staff, 3 was turned off, 4 is not on the list.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 4) n;
insert into private.staff (id, student_id, full_name, nickname, department, faculty, major, year, favorite_foods, active, user_id) values
  (pg_temp.id(5), '6500000001', 'First Person', 'One', 'Workshop', 'Engineering', 'Civil', 2, 'Tea, Rice', true, pg_temp.id(1)),
  (pg_temp.id(6), '6500000002', 'Second Person', 'Two', 'Merch', null, null, null, null, true, pg_temp.id(2)),
  (pg_temp.id(7), '6500000003', 'Third Person', 'Three', 'Merch', null, null, null, null, false, pg_temp.id(3));
insert into private.staff_roles values (pg_temp.id(5), 'system_admin'), (pg_temp.id(5), 'care_admin');

set local role authenticated;
select pg_temp.sign_in(1);
select results_eq(
  'select student_id, full_name, nickname, department, faculty, major, year::int, favorite_foods, roles from public.my_staff_info()',
  $$ values ('6500000001', 'First Person', 'One', 'Workshop', 'Engineering', 'Civil', 2, 'Tea, Rice', array['care_admin', 'system_admin']) $$,
  'someone sees their own row, with their roles'
);
select is((select count(*)::int from public.my_staff_info()), 1, 'and nobody else''s');

select pg_temp.sign_in(2);
select is((select nickname from public.my_staff_info()), 'Two', 'the next person sees their own');
select is((select roles from public.my_staff_info()), '{}', 'someone without a role has an empty list');

select pg_temp.sign_in(3);
select is_empty('select * from public.my_staff_info()', 'someone who was turned off sees nothing');
select pg_temp.sign_in(4);
select is_empty('select * from public.my_staff_info()', 'neither does someone who is not on the list');
reset role;

select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok('select * from public.my_staff_info()', '42501', null, 'signed-out visitors cannot ask');
reset role;

select is(
  (select pronargs::int from pg_proc where oid = 'public.my_staff_info'::regproc),
  0, 'nobody can ask about someone else'
);

select * from finish();
rollback;
