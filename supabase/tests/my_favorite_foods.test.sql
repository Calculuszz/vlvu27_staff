begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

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
insert into private.staff (id, student_id, favorite_foods, active, user_id) values
  (pg_temp.id(5), '6500000001', null, true, pg_temp.id(1)),
  (pg_temp.id(6), '6500000002', 'Rice', true, pg_temp.id(2)),
  (pg_temp.id(7), '6500000003', 'Soup', false, pg_temp.id(3));

set local role authenticated;
select pg_temp.sign_in(1);
select lives_ok($$ select public.set_my_favorite_foods(' Tea, Rice, Soup, Cake, Ice ') $$, 'someone can write five foods');
select is((select favorite_foods from public.my_staff_info()), 'Tea, Rice, Soup, Cake, Ice', 'and sees them');
select throws_ok($$ select public.set_my_favorite_foods('a, b, c, d, e, f') $$, '22023', null, 'six are too many');
select throws_ok($$ select public.set_my_favorite_foods(repeat('a', 201)) $$, '22023', null, 'so is a very long text');
select is((select favorite_foods from public.my_staff_info()), 'Tea, Rice, Soup, Cake, Ice', 'what was refused changes nothing');
select public.set_my_favorite_foods('');
select is((select favorite_foods from public.my_staff_info()), null, 'a blank takes them away');

select pg_temp.sign_in(3);
select throws_ok($$ select public.set_my_favorite_foods('Tea') $$, '42501', null, 'someone who was turned off cannot write');
select pg_temp.sign_in(4);
select throws_ok($$ select public.set_my_favorite_foods('Tea') $$, '42501', null, 'neither can someone who is not on the list');
reset role;

select set_config('request.jwt.claims', '', true);
set local role anon;
select throws_ok($$ select public.set_my_favorite_foods('Tea') $$, '42501', null, 'nor a signed-out visitor');
reset role;

select is((select favorite_foods from private.staff where id = pg_temp.id(6)), 'Rice', 'other people keep theirs');
select is((select favorite_foods from private.staff where id = pg_temp.id(7)), 'Soup', 'also when they were turned off');

select * from finish();
rollback;
