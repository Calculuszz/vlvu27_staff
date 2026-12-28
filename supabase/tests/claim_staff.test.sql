begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
-- An account as Supabase makes it after signing in with a provider.
create function pg_temp.account(n integer, email text, provider text default 'google', verified boolean default true)
returns void language sql as $$
  insert into auth.users (id, email) values (pg_temp.id(n), email);
  insert into auth.identities (user_id, provider, provider_id, identity_data) values
    (pg_temp.id(n), provider, n::text, json_build_object('sub', n::text, 'email', email, 'email_verified', verified));
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;
create function pg_temp.person(n integer) returns text language sql security definer as $$
  select coalesce(student_id, email) from private.staff where user_id = pg_temp.id(n);
$$;

insert into private.staff (student_id, email, active) values
  ('6500000001', null, true),
  (null, 'one@example.test', true),
  ('6500000002', null, false),
  ('6500000003', null, true),
  ('6500000004', 'four@example.test', true),
  -- Not how student emails work: the list wins over the address.
  (null, '6500000009@student.chula.ac.th', true);
select pg_temp.account(1, '6500000001@student.chula.ac.th');
select pg_temp.account(2, 'ONE@Example.test');
select pg_temp.account(3, 'stranger@example.test');
select pg_temp.account(4, '6500000002@student.chula.ac.th');
select pg_temp.account(5, '6500000001@Student.Chula.ac.th');
select pg_temp.account(6, '6500000003@student.chula.ac.th', 'email');
select pg_temp.account(7, '6500000003@student.chula.ac.th.example.test');
select pg_temp.account(8, '6500000004@student.chula.ac.th', 'google', false);

set local role anon;
select throws_ok('select public.claim_staff()', '42501', null, 'signed-out visitors claim nobody');
reset role;
set local role authenticated;

select pg_temp.sign_in(1);
select is((select roles from public.my_staff_info()), null, 'nobody is Staff before they are found on the list');
select is(public.claim_staff(), true, 'a student is found by the ID in the email');
select is(pg_temp.person(1), '6500000001', 'and gets their own row');
select is((select roles from public.my_staff_info()), '{}', 'as ordinary Staff');
select is(public.claim_staff(), true, 'signing in again is fine');

select pg_temp.sign_in(2);
select is(public.claim_staff(), true, 'someone without a student email is found by the whole address, in any case');
select is(pg_temp.person(2), 'one@example.test', 'and gets their own row');

select pg_temp.sign_in(3);
select is(public.claim_staff(), false, 'a stranger is refused');
select pg_temp.sign_in(4);
select is(public.claim_staff(), false, 'someone who was turned off is refused');

select pg_temp.sign_in(5);
select is(public.claim_staff(), false, 'a second account cannot take the row of the first');
select is(pg_temp.person(1), '6500000001', 'which keeps it');

select pg_temp.sign_in(6);
select is(public.claim_staff(), false, 'an account made with a password does not prove its email');
select pg_temp.sign_in(7);
select is(public.claim_staff(), false, 'a look-alike domain is refused');
select pg_temp.sign_in(8);
select is(public.claim_staff(), false, 'so is an email that Google has not verified');

-- Turned off later
reset role;
update private.staff set active = false where student_id = '6500000001';
select pg_temp.sign_in(1);
set local role authenticated;
select is(public.claim_staff(), false, 'someone turned off later is refused');
select is((select roles from public.my_staff_info()), null, 'and has no roles');

select * from finish();
rollback;
