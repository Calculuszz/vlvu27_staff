begin;
create extension if not exists pgtap with schema extensions;
select plan(53);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;
-- A letter ID, the way a browser makes one up.
create function pg_temp.letter(n integer) returns uuid language sql as $$
  select ('10000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;

-- 1 is the buddy of 2, and 2 is the buddy of 3. 4 has no pair. 5 is the
-- Buddy–Budder admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 5) n;
insert into private.staff (id, student_id, nickname, full_name, department, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Nick' || n, 'Person' || n || ' Family' || n, 'Workshop', pg_temp.id(n)
from generate_series(1, 5) n;
insert into private.staff_roles values (pg_temp.id(5), 'buddy_admin');
insert into private.buddy_profiles (staff_id, alias) values (pg_temp.id(1), 'Mango'), (pg_temp.id(3), 'Papaya');
create temp table pair as
  select private.add_pair(pg_temp.id(1), pg_temp.id(2)) as a, private.add_pair(pg_temp.id(2), pg_temp.id(3)) as b;
grant select on pair to authenticated;
set local role authenticated;

-- Sending
select pg_temp.sign_in(1);
select throws_ok('select * from private.letters', '42501', null, 'nobody reads the letters directly');
select lives_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(1), E'  dear\nyou  ') $$, 'the buddy sends a letter'
);
select results_eq(
  'select id, is_mine, signed_as, is_open, status, body from public.read_letter(pg_temp.letter(1))',
  $$ values (pg_temp.letter(1), true, 'Mango', null::boolean, 'shown', E'dear\nyou') $$,
  'it is signed with the alias, and the sender can read it but not whether it was opened'
);
select lives_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(1), 'again') $$, 'sending again is fine'
);
select is((select count(*)::int from public.my_letters()), 1, 'and does not add a letter');
select throws_ok(
  'select public.open_letter(pg_temp.letter(1))', 'P0002', null, 'the sender cannot open it for the receiver'
);

-- The envelope and opening it
select pg_temp.sign_in(2);
select results_eq(
  'select id, my_role, is_mine, signed_as, is_open from public.my_letters()',
  $$ values (pg_temp.letter(1), 'budder', false, 'Mango', false) $$, 'the budder gets a closed envelope'
);
select is(
  (select string_agg(k, ',' order by k) from (select jsonb_object_keys(to_jsonb(l)) k from public.my_letters() l) keys),
  'id,is_mine,is_open,my_role,pair_id,real_name,sent_at,signed_as,status', 'the list never has what is inside'
);
select results_eq(
  'select is_open, body from public.read_letter(pg_temp.letter(1))', 'values (false, null::text)',
  'nor does the letter before it is opened'
);
select is((select is_open from public.my_letters()), false, 'and looking does not open it');
select lives_ok('select public.open_letter(pg_temp.letter(1))', 'the budder opens it');
select results_eq(
  'select is_open, body from public.read_letter(pg_temp.letter(1))', $$ values (true, E'dear\nyou') $$, 'and reads it'
);
reset role;
update private.letters set opened_at = '2026-12-01';
set local role authenticated;
select lives_ok('select public.open_letter(pg_temp.letter(1))', 'opening it again is fine');
reset role;
select is((select opened_at from private.letters), '2026-12-01'::timestamptz, 'and only the first time is kept');
set local role authenticated;
select is_empty(
  $$ select from public.read_letter(pg_temp.letter(1)) l where to_jsonb(l)::text ~ 'Nick|Person|00000000-0000-0000-0000-|65000000' $$,
  'nothing in it says who the sender is'
);

-- Not for others
select pg_temp.sign_in(3);
select is_empty('select from public.my_letters()', 'another pair does not get it');
select is_empty('select from public.read_letter(pg_temp.letter(1))', 'or read it');
select throws_ok('select public.open_letter(pg_temp.letter(1))', 'P0002', null, 'or open it');
select throws_ok($$ select public.report_letter(pg_temp.letter(1), 'abusive') $$, 'P0002', null, 'or report it');
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), 'x') $$, '42501', null, 'or write in that pair'
);
select pg_temp.sign_in(5);
select is_empty('select from public.read_letter(pg_temp.letter(1))', 'nor does an admin read it');
select is((select letters from public.pair_impact((select a from pair))), 1, 'who only sees how many there are');
set local role anon;
select throws_ok('select * from public.my_letters()', '42501', null, 'signed out: no letters');
set local role authenticated;

-- What cannot be sent
select pg_temp.sign_in(1);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), E' \n ') $$, '22023', null, 'an empty letter'
);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), repeat('ก', 3001)) $$, '22023', null,
  'more than 3,000 characters'
);
select throws_ok(
  $$ select public.send_letter((select a from pair), null, 'x') $$, '22023', null, 'a letter without an ID'
);
select pg_temp.sign_in(2);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), 'x') $$, '22023', null,
  'without an alias there is nothing to sign with'
);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(1), 'x', 'Someone') $$, '22023', null,
  'the ID of someone else''s letter is refused'
);

-- Names for one letter
select pg_temp.sign_in(1);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), 'x', 'pa paya!') $$, '23505', null,
  'not the alias of someone else, however it is written'
);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), 'x', 'nick1') $$, '23514', null, 'not the real name'
);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), 'x', 'shitty') $$, '23514', null, 'not a rude word'
);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), 'x', 'a') $$, '22023', null, 'not one letter'
);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), 'x', '') $$, '22023', null, 'nor nothing'
);
select lives_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(2), repeat('ก', 3000), ' Night  owl ', true) $$,
  'any other name is fine, and so are 3,000 characters'
);

-- The real name
select pg_temp.sign_in(2);
select public.open_letter(pg_temp.letter(2));
select results_eq(
  'select signed_as, real_name from public.read_letter(pg_temp.letter(2))', $$ values ('Night owl', null::text) $$,
  'allowed, but the reveal has no date: no real name'
);
reset role;
insert into private.project (reveal_at) values (now() + interval '1 day')
on conflict (only_row) do update set reveal_at = excluded.reveal_at;
set local role authenticated;
select is_empty(
  $$ select from public.my_letters() l where to_jsonb(l)::text ~ 'Nick|Person' $$, 'nor the day before it'
);
select is(public.reveal_date(), now() + interval '1 day', 'the date itself is not a secret');
reset role;
update private.project set reveal_at = now();
set local role authenticated;
select results_eq(
  'select id, real_name from public.my_letters()',
  $$ values (pg_temp.letter(2), 'Person1 Family1 (Nick1)'), (pg_temp.letter(1), null) $$,
  'after the reveal it is there, only where the sender allowed it'
);

-- Five a day
select pg_temp.sign_in(1);
select lives_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(10 + n), 'x') from generate_series(1, 3) n $$,
  'five letters in a day are fine'
);
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(20), 'x') $$, '54000', null, 'one more is too many'
);
select lives_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(13), 'x') $$, 'sending again does not count'
);
reset role;
update private.letters set sent_at = sent_at - interval '1 day' where id = pg_temp.letter(11);
set local role authenticated;
select lives_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(20), 'x') $$, 'nor do the ones of yesterday'
);

-- Reporting
select throws_ok(
  $$ select public.report_letter(pg_temp.letter(2), 'abusive') $$, 'P0002', null, 'not one''s own letter'
);
select pg_temp.sign_in(2);
select throws_ok(
  $$ select public.report_letter(pg_temp.letter(2), 'boring') $$, '22023', null, 'not without a known reason'
);
select lives_ok($$ select public.report_letter(pg_temp.letter(2), 'other', ' it hurt ') $$, 'one that came can be');
select results_eq(
  'select body, signed_as, real_name, status from public.read_letter(pg_temp.letter(2))',
  $$ values (null::text, null::text, null::text, 'reported') $$, 'the reporter no longer sees it'
);
select pg_temp.sign_in(1);
select is(
  (select status from public.read_letter(pg_temp.letter(2))), 'shown', 'the sender does not notice'
);

-- Someone leaves, or the pair ends
reset role;
update private.staff set active = false where id = pg_temp.id(2);
set local role authenticated;
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(30), 'x') $$, '55000', null, 'nobody writes to someone who left'
);
reset role;
update private.staff set active = true where id = pg_temp.id(2);
select private.close_pair((select a from pair));
set local role authenticated;
select throws_ok(
  $$ select public.send_letter((select a from pair), pg_temp.letter(30), 'x') $$, '55000', null, 'nor after the pair ended'
);
select pg_temp.sign_in(2);
select is(
  (select body from public.read_letter(pg_temp.letter(1))), E'dear\nyou', 'but the old letters can still be read'
);
select lives_ok('select public.open_letter(pg_temp.letter(20))', 'and opened');

-- Someone who is not Staff any more
reset role;
update private.staff set active = false where id = pg_temp.id(2);
set local role authenticated;
select is_empty('select from public.my_letters()', 'someone who was turned off reads nothing');
select is(public.reveal_date(), null, 'and is not told the date');

select * from finish();
rollback;
