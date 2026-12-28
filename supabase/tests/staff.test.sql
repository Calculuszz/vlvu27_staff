begin;
create extension if not exists pgtap with schema extensions;
select plan(24);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;

-- 1 is Staff, 2 was turned off, 3 is not on the list.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 3) n;
insert into private.staff (id, student_id, nickname, department, active, user_id) values
  (pg_temp.id(4), '6500000001', 'One', 'Workshop', true, pg_temp.id(1)),
  (pg_temp.id(5), '6500000002', 'Two', 'Merch', false, pg_temp.id(2));

-- The list
select lives_ok($$ insert into private.staff (email) values ('someone@example.test') $$, 'an email is enough');
select lives_ok($$ insert into private.staff (student_id) values ('6500000003') $$, 'a student ID is enough');
select throws_ok($$ insert into private.staff (nickname) values ('Nobody') $$, '23514', null, 'one of the two is needed');
select throws_ok($$ insert into private.staff (student_id) values ('6500000001') $$, '23505', null, 'a student ID is used once');
select throws_ok($$ insert into private.staff (email) values ('someone@example.test') $$, '23505', null, 'an email is used once');
select throws_ok($$ insert into private.staff (email) values ('Someone@example.test') $$, '23514', null, 'an email is stored in lower case');
select throws_ok($$ insert into private.staff (email) values ('someone') $$, '23514', null, 'an email has an @');
select throws_ok($$ insert into private.staff (student_id) values ('') $$, '23514', null, 'a student ID is not blank');
select throws_ok($$ insert into private.staff (student_id) values (' 6500000001') $$, '23514', null, 'a space does not make a second person');
select throws_ok($$ insert into private.staff (student_id, nickname) values ('6500000004', ' ') $$, '23514', null, 'a nickname is not blank');
select throws_ok($$ insert into private.staff (student_id, department) values ('6500000004', 'Not a department') $$, '23503', null, 'the department is on the list');
select throws_ok($$ insert into private.staff (student_id, user_id) values ('6500000004', pg_temp.id(1)) $$, '23505', null, 'an account belongs to one person');

-- Roles
select lives_ok(
  $$ insert into private.staff_roles select pg_temp.id(4), unnest(array['buddy_admin', 'care_admin', 'system_admin']) $$,
  'someone can have several roles'
);
select throws_ok($$ insert into private.staff_roles values (pg_temp.id(4), 'care_admin') $$, '23505', null, 'but each only once');
select throws_ok($$ insert into private.staff_roles values (pg_temp.id(4), 'staff') $$, '23514', null, 'an unknown role is refused');

-- Who is signed in
select pg_temp.sign_in(1);
select is(private.my_staff_id(), pg_temp.id(4), 'finds the person who is signed in');
select pg_temp.sign_in(2);
select is(private.my_staff_id(), null, 'someone who was turned off is not found');
select pg_temp.sign_in(3);
select is(private.my_staff_id(), null, 'neither is someone who is not on the list');
select set_config('request.jwt.claims', '', true);
select is(private.my_staff_id(), null, 'nor a signed-out visitor');

-- Nobody reads the tables, not even someone with every role
select pg_temp.sign_in(1);
set local role authenticated;
select throws_ok('select * from private.staff', '42501', null, 'the list cannot be read');
select throws_ok('select * from private.staff_roles', '42501', null, 'the roles cannot be read');
select throws_ok(
  $$ insert into private.staff_roles values ('00000000-0000-0000-0000-000000000005', 'system_admin') $$,
  '42501', null, 'nobody can give out roles'
);
reset role;
set local role anon;
select throws_ok('select * from private.staff', '42501', null, 'signed-out visitors cannot read the list');
reset role;

-- An account is deleted
delete from auth.users where id = pg_temp.id(1);
select is((select user_id from private.staff where id = pg_temp.id(4)), null, 'the person stays on the list without an account');

select * from finish();
rollback;
