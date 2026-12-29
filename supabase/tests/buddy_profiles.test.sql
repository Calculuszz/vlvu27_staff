begin;
create extension if not exists pgtap with schema extensions;
select plan(35);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;
create function pg_temp.alias_of(n integer) returns text language sql security definer as $$
  select private.alias_of(pg_temp.id(n));
$$;

-- 1 and 2 are Staff, 3 was turned off, 4 has an account but is not on the list.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 4) n;
insert into private.staff (id, student_id, nickname, full_name, user_id, active) values
  (pg_temp.id(1), '6500000001', 'มะปราง', 'Somying Jaidee', pg_temp.id(1), true),
  (pg_temp.id(2), '6500000002', null, null, pg_temp.id(2), true),
  (pg_temp.id(3), '6500000003', 'Three', null, pg_temp.id(3), false);

-- Who can do what
set local role anon;
select throws_ok($$ select public.save_buddy_profile('Mango') $$, '42501', null, 'signed-out visitors cannot save');
select throws_ok('select * from public.my_buddy_profile()', '42501', null, 'nor read');
select throws_ok('select public.my_alias()', '42501', null, 'nor ask for an alias');
reset role;
set local role authenticated;
select pg_temp.sign_in(1);
select throws_ok('select * from private.buddy_profiles', '42501', null, 'Staff cannot read the table');
select throws_ok('select * from private.blocked_words', '42501', null, 'nor the blocked words');
select throws_ok('select private.alias_of(pg_temp.id(2))', '42501', null, 'nor ask for the alias of someone else');
select pg_temp.sign_in(3);
select throws_ok($$ select public.save_buddy_profile('Mango') $$, '42501', null, 'someone who was turned off cannot save');
select pg_temp.sign_in(4);
select throws_ok($$ select public.save_buddy_profile('Mango') $$, '42501', null, 'nor someone who is not on the list');

-- Saving
select pg_temp.sign_in(1);
select is_empty('select * from public.my_buddy_profile()', 'nobody has a profile at first');
select is(public.my_alias(), null, 'or an alias');
select lives_ok($$ select public.save_buddy_profile('  Mango   Run ') $$, 'an alias is enough');
select results_eq(
  'select * from public.my_buddy_profile()',
  $$ values ('Mango Run', null::text, null::text, null::date, null::text) $$,
  'and is stored without extra spaces'
);
select is(public.my_alias(), 'Mango Run', 'the alias can be read alone');
select lives_ok(
  $$ select public.save_buddy_profile('Mango', ' I like cats ', ' ', '2005-03-01', '/9j/') $$,
  'everything can be changed later'
);
select results_eq(
  'select * from public.my_buddy_profile()',
  $$ values ('Mango', 'I like cats', null::text, '2005-03-01'::date, '/9j/') $$,
  'and a blank counts as empty'
);
select pg_temp.sign_in(2);
select is_empty('select * from public.my_buddy_profile()', 'nobody sees the profile of someone else');

-- Taken
select throws_ok($$ select public.save_buddy_profile('Mango') $$, '23505', null, 'an alias is only for one person');
select throws_ok($$ select public.save_buddy_profile('mango') $$, '23505', null, 'also with other capitals');
select throws_ok($$ select public.save_buddy_profile('man go') $$, '23505', null, 'also with spaces');
select throws_ok($$ select public.save_buddy_profile('m.an-go!') $$, '23505', null, 'also with punctuation');
select throws_ok($$ select public.save_buddy_profile(U&'Man\200Bgo') $$, '23505', null, 'also with what nobody can see');
select lives_ok($$ select public.save_buddy_profile('มะปราง') $$, 'the nickname of someone else is fine');
select is(pg_temp.alias_of(1), 'Mango', 'saving never changes the profile of someone else');

-- Not allowed
select pg_temp.sign_in(1);
select throws_ok($$ select public.save_buddy_profile('ไอ้ เ หี้ ย') $$, '23514', null, 'a rude word is refused, also with spaces');
select throws_ok($$ select public.save_buddy_profile('FuCk it') $$, '23514', null, 'and in English');
select throws_ok($$ select public.save_buddy_profile('มะ ปราง') $$, '23514', null, 'so is the own nickname');
select throws_ok($$ select public.save_buddy_profile('somying') $$, '23514', null, 'and a part of the real name');
select throws_ok($$ select public.save_buddy_profile('m') $$, '22023', null, 'one letter is too short');
select throws_ok($$ select public.save_buddy_profile('! ! !') $$, '22023', null, 'and so are signs only');
select throws_ok($$ select public.save_buddy_profile(repeat('m', 21)) $$, '22023', null, '21 letters are too long');
select throws_ok($$ select public.save_buddy_profile('see example.com') $$, '22023', null, 'a link is refused');
select throws_ok($$ select public.save_buddy_profile('Mango', repeat('m', 201)) $$, '22023', null, 'a long hint is refused');
select throws_ok($$ select public.save_buddy_profile('Mango', birthday => '2999-01-01') $$, '22023', null, 'so is a birthday to come');
select throws_ok($$ select public.save_buddy_profile('Mango', photo => 'AAAA') $$, '22023', null, 'and a file that is not a JPEG');
select is((select hint from public.my_buddy_profile()), 'I like cats', 'what was refused changes nothing');

select * from finish();
rollback;
