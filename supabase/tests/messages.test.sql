begin;
create extension if not exists pgtap with schema extensions;
select plan(64);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;
-- A message ID, the way a browser makes one up.
create function pg_temp.msg(n integer) returns uuid language sql as $$
  select ('10000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;

-- 1 is the buddy of 2, and 2 is the buddy of 3. 4 has no pair and 5 no Staff
-- entry. 6 is an admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 6) n;
insert into private.staff (id, student_id, nickname, department, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, 'Workshop', pg_temp.id(n)
from generate_series(1, 6) n where n <> 5;
insert into private.staff_roles values (pg_temp.id(6), 'admin');
insert into private.buddy_profiles (staff_id, alias) values (pg_temp.id(1), 'Mango'), (pg_temp.id(3), 'Papaya');
create temp table pair as
  select private.add_pair(pg_temp.id(1), pg_temp.id(2)) as a, private.add_pair(pg_temp.id(2), pg_temp.id(3)) as b;
grant select on pair to authenticated;

set local role authenticated;

-- Which chats someone has
select pg_temp.sign_in(1);
select results_eq(
  'select id, my_role, state from public.my_chats()',
  $$ select a, 'buddy', 'open' from pair $$,
  'someone with one pair has one chat'
);
select pg_temp.sign_in(2);
select results_eq(
  'select id, my_role, state from public.my_chats()',
  $$ select b, 'buddy', 'open' from pair union all select a, 'budder', 'open' from pair $$,
  'someone with two pairs has two'
);
select results_eq(
  'select partner_alias from public.my_chats()', $$ values ('Papaya'), ('Mango') $$, 'each with the alias of the partner'
);
select pg_temp.sign_in(1);
select is((select partner_alias from public.my_chats()), null, 'or none, when the partner has not chosen one');
select pg_temp.sign_in(4);
select is_empty('select from public.my_chats()', 'someone without a pair has none');
select pg_temp.sign_in(5);
select is_empty('select from public.my_chats()', 'nor someone who is not on the Staff list');

-- Sending and reading
select pg_temp.sign_in(1);
select throws_ok('select * from private.messages', '42501', null, 'nobody reads the messages directly');
select throws_ok(
  $$ insert into private.messages values (pg_temp.msg(1), (select a from pair), pg_temp.id(1), 'x', now()) $$,
  '42501', null, 'nor writes one'
);
select throws_ok('select * from private.message_reports', '42501', null, 'nor reads the reports');
select lives_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(1), E'  hello\nyou  ') $$, 'the buddy sends'
);
select results_eq(
  'select id, body, is_mine, status from public.list_messages((select a from pair))',
  $$ values (pg_temp.msg(1), E'hello\nyou', true, 'shown') $$,
  'and sees it as their own, without the spaces around it'
);
select pg_temp.sign_in(2);
select results_eq(
  'select id, body, is_mine, status from public.list_messages((select a from pair))',
  $$ values (pg_temp.msg(1), E'hello\nyou', false, 'shown') $$,
  'the budder sees it as the other''s'
);
select is_empty('select from public.list_messages((select b from pair))', 'and it is not in their other chat');
select lives_ok($$ select public.send_message((select a from pair), pg_temp.msg(2), 'hi') $$, 'the budder answers');
select results_eq(
  'select id from public.list_messages((select a from pair))', 'values (pg_temp.msg(2)), (pg_temp.msg(1))',
  'the newest is first'
);

-- What comes back tells nobody who the partner is
select is(
  (select string_agg(k, ',' order by k)
   from (select jsonb_object_keys(to_jsonb(m)) k from public.list_messages((select a from pair), null, 1) m) keys),
  'body,clip_caption,clip_id,id,is_mine,sent_at,status', 'a message has no user in it'
);
select is_empty(
  $$ select from public.my_chats() c where to_jsonb(c)::text like any (array['%00000000-0000-0000-0000-%', '%65000000%']) $$,
  'nor does a chat'
);

-- Not for others
select pg_temp.sign_in(3);
select throws_ok('select * from public.list_messages((select a from pair))', '42501', null, 'another pair cannot read');
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(3), 'x') $$, '42501', null, 'nor send'
);
select pg_temp.sign_in(4);
select throws_ok('select * from public.list_messages((select a from pair))', '42501', null, 'nor someone without a pair');
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(3), 'x') $$, '42501', null, 'who cannot send either'
);
select throws_ok($$ select public.send_message(null, pg_temp.msg(3), 'x') $$, '42501', null, 'nor without saying where');
set local role anon;
select throws_ok('select * from public.my_chats()', '42501', null, 'signed out: no chats');
select throws_ok('select * from public.list_messages((select a from pair))', '42501', null, 'signed out: no messages');
set local role authenticated;

-- The same message twice
select pg_temp.sign_in(1);
select lives_ok($$ select public.send_message((select a from pair), pg_temp.msg(1), 'hello again') $$, 'sending again is fine');
select is((select count(*)::int from public.list_messages((select a from pair))), 2, 'and does not add a message');
select is(
  (select body from public.list_messages((select a from pair)) where id = pg_temp.msg(1)), E'hello\nyou',
  'nor change it'
);
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(2), 'x') $$, '22023', null,
  'the ID of someone else''s message is refused'
);

-- What cannot be sent
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(4), E' \n ') $$, '22023', null, 'an empty message'
);
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(4), null) $$, '22023', null, 'no message'
);
select throws_ok(
  $$ select public.send_message((select a from pair), null, 'x') $$, '22023', null, 'a message without an ID'
);
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(4), repeat('ก', 1001)) $$, '22023', null,
  'more than 1,000 characters'
);
select lives_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(4), repeat('ก', 1000)) $$, '1,000 is fine'
);

-- At most 20 in a minute. Two are there already.
select lives_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(100 + n), 'x') from generate_series(1, 18) n $$,
  '20 in a minute are fine'
);
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(200), 'x') $$, '54000', null, 'one more is too many'
);
select lives_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(118), 'x') $$, 'sending again does not count'
);
select pg_temp.sign_in(2);
select lives_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(200), 'y') $$, 'the other one can still send'
);

-- Older messages
select is(
  (select count(distinct sent_at)::int from public.list_messages((select a from pair), null, 100)), 22,
  'no two messages have the same time'
);
select results_eq(
  $$ select id from public.list_messages((select a from pair), (
    select sent_at from public.list_messages((select a from pair), null, 100) where id = pg_temp.msg(101)
  ), 2) $$,
  'values (pg_temp.msg(4)), (pg_temp.msg(2))', 'the page before a message'
);
select is((select count(*)::int from public.list_messages((select a from pair), null, 0)), 1, 'a page has at least one');

-- The admin sees only how many there are
select pg_temp.sign_in(6);
select results_eq(
  'select * from public.pair_impact((select a from pair))', 'values (22, 0, 0, 0)', 'the admin sees the number'
);
select throws_ok('select * from public.list_messages((select a from pair))', '42501', null, 'but not the messages');

-- Reporting
select pg_temp.sign_in(1);
select throws_ok(
  $$ select public.report_message(pg_temp.msg(1), 'abusive') $$, 'P0002', null, 'not one''s own message'
);
select throws_ok(
  $$ select public.report_message(pg_temp.msg(2), 'boring') $$, '22023', null, 'not without a known reason'
);
select throws_ok(
  $$ select public.report_message(pg_temp.msg(2), 'other', repeat('x', 301)) $$, '22023', null, 'nor with a long story'
);
select pg_temp.sign_in(3);
select throws_ok(
  $$ select public.report_message(pg_temp.msg(2), 'abusive') $$, 'P0002', null, 'nor a message of another pair'
);
select pg_temp.sign_in(1);
select lives_ok($$ select public.report_message(pg_temp.msg(2), 'other', ' it hurt ') $$, 'a received one can be reported');
select lives_ok($$ select public.report_message(pg_temp.msg(2), 'abusive') $$, 'again does nothing');
select results_eq(
  'select body, status from public.list_messages((select a from pair)) where id = pg_temp.msg(2)',
  $$ values (null::text, 'reported') $$, 'the reporter no longer sees it'
);
select pg_temp.sign_in(2);
select results_eq(
  'select body, status from public.list_messages((select a from pair)) where id = pg_temp.msg(2)',
  $$ values ('hi', 'shown') $$, 'the sender does not notice'
);
reset role;
select results_eq(
  'select reporter_id, reason, details from private.message_reports',
  $$ values (pg_temp.id(1), 'other', 'it hurt') $$, 'the first report is kept'
);
update private.message_reports set review = 'hidden';
set local role authenticated;
select results_eq(
  'select body, status from public.list_messages((select a from pair)) where id = pg_temp.msg(2)',
  $$ values (null::text, 'hidden') $$, 'a message that an admin hid is hidden for the sender too'
);

-- Who can say that they are typing
select set_config('realtime.topic', 'typing:' || a, true) from pair;
select lives_ok(
  $$ insert into realtime.messages (topic, extension, event, private)
     select realtime.topic(), 'broadcast', 'typing', true $$, 'someone can say that they are typing to their partner'
);
select set_config('realtime.topic', 'pair:' || a, true) from pair;
select throws_ok(
  $$ insert into realtime.messages (topic, extension, event, private)
     select realtime.topic(), 'broadcast', 'new', true $$, '42501', null, 'but cannot pretend that there is a message'
);
select pg_temp.sign_in(4);
select set_config('realtime.topic', 'typing:' || a, true) from pair;
select throws_ok(
  $$ insert into realtime.messages (topic, extension, event, private)
     select realtime.topic(), 'broadcast', 'typing', true $$, '42501', null, 'someone else cannot say it there'
);
select is((select private.can_type('typing:' || a) from pair), false, 'and cannot hear it');
select pg_temp.sign_in(2);
select set_config('realtime.topic', '', true);

-- Someone leaves, or the pair ends
reset role;
update private.staff set active = false where id = pg_temp.id(1);
select is((select private.can_type('typing:' || a) from pair), false, 'nobody types to someone who left');
set local role authenticated;
select is((select state from public.my_chats() where my_role = 'budder'), 'left', 'a chat with someone who left says so');
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(300), 'x') $$, '55000', null, 'nothing can be sent to them'
);
reset role;
update private.staff set active = true where id = pg_temp.id(1);
select private.close_pair((select a from pair));
set local role authenticated;
select results_eq(
  'select state, (select count(*)::int from public.list_messages(id)) from public.my_chats()',
  $$ values ('open', 0), ('ended', 22) $$, 'the chat of an ended pair is last, and can still be read'
);
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(300), 'x') $$, '55000', null, 'but not written in'
);

-- Who can listen, and what they hear
reset role;
select is((select private.can_type('typing:' || a) from pair), false, 'or in a pair that ended');
select results_eq(
  $$ select private.can_hear('pair:' || a), private.can_hear('pair:' || b), private.can_hear('pair:') from pair $$,
  'values (true, true, false)', 'the two of a pair can listen'
);
select results_eq(
  $$ select distinct topic, event, private, (payload - 'id')::text from realtime.messages
     where event = 'new' and topic in (select 'pair:' || a from pair) $$,
  $$ select 'pair:' || a, 'new', true, '{}' from pair $$, 'they hear nothing of what was written'
);

select * from finish();
rollback;
