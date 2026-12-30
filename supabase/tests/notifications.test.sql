begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;
create function pg_temp.item(n integer) returns uuid language sql as $$
  select ('10000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;

-- 1 is the buddy of 2, and 2 is the buddy of 3. 4 has no pair. 5 is not on the list.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 5) n;
insert into private.staff (id, student_id, nickname, full_name, department, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Nick' || n, 'Person' || n || ' Family' || n, 'Workshop', pg_temp.id(n)
from generate_series(1, 4) n;
insert into private.buddy_profiles (staff_id, alias) values (pg_temp.id(1), 'Mango');
delete from private.missions;
create temp table pair as
  select private.add_pair(pg_temp.id(1), pg_temp.id(2)) as a, private.add_pair(pg_temp.id(2), pg_temp.id(3)) as b;
grant select on pair to authenticated;
insert into private.missions (id, title, details, kind, week_no, starts_on, ends_on, published) values
  (pg_temp.item(1), 'Open', 'x', 'weekly', 2, private.bangkok_today(), private.bangkok_today() + 6, true),
  (pg_temp.item(2), 'Closed before the pair', 'x', 'weekly', 1, private.bangkok_today() - 9, private.bangkok_today() - 3, true),
  (pg_temp.item(3), 'Not open yet', 'x', 'weekly', 3, private.bangkok_today() + 7, private.bangkok_today() + 13, true),
  (pg_temp.item(4), 'A draft', 'x', 'special', null, private.bangkok_today(), private.bangkok_today(), false);
set local role authenticated;

-- Who may ask
select pg_temp.sign_in(5);
select throws_ok('select * from public.my_notifications()', '42501', null, 'only Staff have notifications');
select throws_ok('select public.read_notifications(array[pg_temp.item(1)])', '42501', null, 'or can read them');
select throws_ok('select * from private.notification_reads', '42501', null, 'nobody reads the table directly');
select pg_temp.sign_in(4);
select is_empty('select from public.my_notifications()', 'without a pair there is not even a mission');

-- A mission
select pg_temp.sign_in(2);
select results_eq(
  'select kind, id, title, week_no::int, is_unread from public.my_notifications()',
  $$ values ('mission', pg_temp.item(1), 'Open', 2, true) $$,
  'only a mission that has opened, and once for someone with two pairs'
);

-- The chat
select pg_temp.sign_in(1);
select public.send_message((select a from pair), pg_temp.item(11), 'Secret one');
select public.send_message((select a from pair), pg_temp.item(12), 'Secret two');
select is_empty(
  $$ select from public.my_notifications() where kind = 'chat' $$, 'nobody is told about their own messages'
);
select pg_temp.sign_in(2);
select results_eq(
  $$ select id, my_role, partner_alias, new_messages, is_unread from public.my_notifications() where kind = 'chat' $$,
  $$ values ((select a from pair), 'budder', 'Mango', 2, true) $$, 'the partner hears of both, once'
);
select lives_ok(
  $$ select public.read_notifications(
    array[(select a from pair)],
    (select sent_at from public.list_messages((select a from pair)) where id = pg_temp.item(11))
  ) $$, 'reads until the first'
);
select is(
  (select new_messages from public.my_notifications() where kind = 'chat'), 1, 'and the one after that stays new'
);
select public.read_notifications(array[(select a from pair)]);
select results_eq(
  $$ select new_messages, is_unread from public.my_notifications() where kind = 'chat' $$,
  'values (0, false)', 'then all are read, and it stays in the list'
);
select public.read_notifications(array[(select a from pair)], '2020-01-01');
select is(
  (select is_unread from public.my_notifications() where kind = 'chat'), false, 'an older page does not take that back'
);
select pg_temp.sign_in(1);
select public.send_message((select a from pair), pg_temp.item(13), 'Rude');
select pg_temp.sign_in(2);
select is((select new_messages from public.my_notifications() where kind = 'chat'), 1, 'a later message is new again');
select public.report_message(pg_temp.item(13), 'abusive');
select is(
  (select is_unread from public.my_notifications() where kind = 'chat'), false, 'but not one that was reported'
);

-- A letter
select pg_temp.sign_in(1);
select public.send_letter((select a from pair), pg_temp.item(21), 'Dear you', 'Someone');
select public.send_letter((select a from pair), pg_temp.item(22), 'Dear you again');
select is_empty(
  $$ select from public.my_notifications() where kind = 'letter' $$, 'nobody is told about their own letters'
);
select pg_temp.sign_in(2);
select results_eq(
  $$ select id, is_open, is_unread from public.my_notifications() where kind = 'letter' $$,
  'values (pg_temp.item(22), false, true), (pg_temp.item(21), false, true)', 'the partner hears of both, the latest first'
);
select public.open_letter(pg_temp.item(21));
select public.read_notifications(array[pg_temp.item(22)]);
select results_eq(
  $$ select id, is_open, is_unread from public.my_notifications() where kind = 'letter' $$,
  'values (pg_temp.item(22), false, false), (pg_temp.item(21), true, false)',
  'opening one reads it, and reading one does not open it'
);
select is(
  (select is_unread from public.my_notifications() where kind = 'mission'), true, 'the mission is still new'
);
select public.read_notifications(array[pg_temp.item(1)]);
select is((select count(*)::int from public.my_notifications() where is_unread), 0, 'until it is read too');
select is_empty(
  $$ select from public.my_notifications() n
    where to_jsonb(n)::text ~ 'Secret|Dear|Rude|Someone|Nick|Person|00000000-0000-0000-0000-|65000000' $$,
  'nothing says what was written or who the partner is'
);
select is(
  (select string_agg(k, ',' order by k) from (select distinct jsonb_object_keys(to_jsonb(n)) k from public.my_notifications() n) keys),
  'happened_at,id,is_open,is_unread,kind,my_role,new_messages,partner_alias,title,week_no', 'and nothing else is sent'
);
select public.read_notifications(array[pg_temp.id(9), pg_temp.item(3)]);
reset role;
select is(
  (select count(*)::int from private.notification_reads where staff_id = pg_temp.id(2)), 3,
  'nothing is kept about what is not in the list'
);

-- The signal
select results_eq(
  $$ select topic, event, private, (payload - 'id')::text, count(*)::int from realtime.messages
    where topic like 'person:%' group by 1, 2, 3, 4 $$,
  $$ values ('person:' || pg_temp.id(2), 'new', true, '{}', 5) $$, 'only the one who gets something is told, without what'
);
set local role authenticated;
select pg_temp.sign_in(2);
reset role;
select ok(private.can_hear('person:' || pg_temp.id(2)), 'someone hears their own channel');
select ok(not private.can_hear('person:' || pg_temp.id(1)), 'not the one of the partner');
select ok(private.can_hear('pair:' || (select a from pair)), 'and still the one of the pair');
select pg_temp.sign_in(5);
select ok(not private.can_hear('person:' || pg_temp.id(5)), 'someone who is not Staff hears nothing');

-- Someone who was not there yet
update private.staff set user_id = null where id = pg_temp.id(3);
select pg_temp.sign_in(2);
select lives_ok(
  $$ select public.send_message((select b from pair), pg_temp.item(14), 'Hello') $$, 'a partner who never came is no problem'
);

-- A pair that ended
update private.pairs set ended_at = clock_timestamp() where id = (select a from pair);
update private.pair_members set active = false where pair_id = (select a from pair);
select is_empty(
  $$ select from public.my_notifications() where kind = 'chat' $$, 'the chat of a pair that ended is gone'
);
select is(
  (select count(*)::int from public.my_notifications() where kind = 'letter'), 2, 'its letters can still be read'
);

select * from finish();
rollback;
