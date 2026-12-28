begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
-- Signs in someone on the Staff list. Runs as the owner, who may write to it.
create function pg_temp.sign_in(n integer, roles text[] default '{}') returns text language sql security definer as $$
  insert into private.staff (student_id, user_id) values ((6500000000 + n)::text, pg_temp.id(n)) on conflict do nothing;
  delete from private.staff_roles r using private.staff s where s.id = r.staff_id and s.user_id = pg_temp.id(n);
  insert into private.staff_roles select s.id, unnest(roles) from private.staff s where s.user_id = pg_temp.id(n);
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;

-- 1 and 2 ask, 3 is the main person, 4 the backup, 5 an admin.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 5) n;
insert into private.staff (student_id, user_id) select (6500000000 + n)::text, pg_temp.id(n) from generate_series(3, 4) n;

-- Before HR has two people
insert into private.support_handlers values ('main', pg_temp.id(3), 'Main');
select pg_temp.sign_in(1);
set local role authenticated;
select is(public.support_is_ready(), false, 'one person in HR is not enough');
select throws_ok($$ select public.request_support('mind', 'line', 'someone') $$, '55000', null, 'nothing can be sent while nobody would see it');
reset role;
select throws_ok($$ insert into private.support_handlers values ('third', pg_temp.id(5), 'Third') $$, '23514', null, 'there is no third duty');
select throws_ok($$ insert into private.support_handlers values ('backup', pg_temp.id(3), 'Main') $$, '23505', null, 'the backup is someone else');
insert into private.support_handlers values ('backup', pg_temp.id(4), 'Backup');

set local role authenticated;
select is(public.support_is_ready(), true, 'two people are');
select public.request_support('mind', 'line', 'someone', 'After 6 pm');
reset role;
select pg_temp.sign_in(2);
set local role authenticated;
select public.request_support('study', 'instagram', 'some.one');

-- Everyone else
select is_empty('select * from public.my_support_duty()', 'staff have no duty');
select throws_ok('select * from public.list_support_requests()', '42501', null, 'staff cannot list requests');
reset role;
select set_config('test.mind', (select id::text from public.support_requests where topic = 'mind'), true);
select set_config('test.study', (select id::text from public.support_requests where topic = 'study'), true);
select pg_temp.sign_in(5, '{care_admin}');
set local role authenticated;
select is_empty('select * from public.my_support_duty()', 'an admin has no duty');
select throws_ok('select * from public.list_support_requests()', '42501', null, 'an admin cannot list requests');
select throws_ok($$ select * from public.open_support_request(current_setting('test.mind')::uuid) $$, '42501', null, 'an admin cannot open one');
select throws_ok($$ select public.update_support_request(current_setting('test.mind')::uuid, 'take') $$, '42501', null, 'an admin cannot change one');
select throws_ok('select * from public.list_support_views()', '42501', null, 'an admin cannot see who looked');
select throws_ok('select * from private.support_handlers', '42501', null, 'the two people cannot be read');
reset role;
set local role anon;
select throws_ok('select * from public.list_support_requests()', '42501', null, 'signed-out visitors cannot list requests');
select throws_ok($$ select * from public.open_support_request(current_setting('test.mind')::uuid) $$, '42501', null, 'signed-out visitors cannot open one');
reset role;
select is_empty('select * from private.support_views', 'being refused is not a view');

-- One request is overdue: sent long ago
update public.support_requests set requested_at = now() - interval '30 days' where topic = 'mind';
select pg_temp.sign_in(1);
set local role authenticated;
select results_eq('select opened_on, contacted_on, overdue from public.my_support_request()', 'values (null::date, null::date, true)', 'the person who asked sees that HR is late');
reset role;

-- The backup
select pg_temp.sign_in(4);
set local role authenticated;
select results_eq('select * from public.my_support_duty()', $$ values ('backup', 2, 1) $$, 'the backup is told about the overdue request');
select results_eq(
  'select topic, status, handler, mine, days_left < 0 from public.list_support_requests()',
  $$ values ('mind', 'waiting', 'Backup', false, true), ('study', 'waiting', 'Main', false, false) $$,
  'an overdue request moves to the backup'
);
select results_eq($$ select * from public.open_support_request(current_setting('test.mind')::uuid) $$, $$ values ('line', 'someone', 'After 6 pm') $$, 'the backup can open it');
select results_eq('select viewer, channel from public.list_support_views()', $$ values ('Backup', 'line') $$, 'and that is recorded');
select lives_ok($$ select public.update_support_request(current_setting('test.mind')::uuid, 'take') $$, 'the backup can take it');
select throws_ok($$ select public.update_support_request(current_setting('test.mind')::uuid, 'close') $$, '55000', null, 'it cannot be closed before getting in touch');
select throws_ok($$ select public.update_support_request(current_setting('test.mind')::uuid, 'delete') $$, '22023', null, 'an unknown step is refused');
select public.update_support_request(current_setting('test.mind')::uuid, 'contacted');
select results_eq('select * from public.my_support_duty()', $$ values ('backup', 1, 0) $$, 'getting in touch ends the notice');
select public.update_support_request(current_setting('test.mind')::uuid, 'waiting');
select results_eq('select * from public.my_support_duty()', $$ values ('backup', 2, 1) $$, 'a mistake can be taken back');
select public.update_support_request(current_setting('test.mind')::uuid, 'contacted');

-- The person changes the contact after HR has looked
reset role;
update private.support_views set viewed_at = now() - interval '1 hour';
update public.support_requests set updated_at = now() - interval '2 hours';
select pg_temp.sign_in(1);
set local role authenticated;
select public.request_support('mind', 'line', 'someone', 'After 6 pm');
select results_eq('select opened_on is not null, contacted_on is not null, overdue from public.my_support_request()', 'values (true, true, false)', 'the person sees that HR has looked and got in touch');
reset role;
select pg_temp.sign_in(3);
set local role authenticated;
select is_empty('select * from public.list_support_requests() where changed', 'saving the same thing is not a change');
reset role;
select pg_temp.sign_in(1);
set local role authenticated;
select public.request_support('mind', 'line', 'someone.else', 'After 6 pm');
reset role;
select pg_temp.sign_in(3);
set local role authenticated;
select results_eq('select topic, status, handler from public.list_support_requests() where changed', $$ values ('mind', 'caring', 'Backup') $$, 'the main person sees a new contact, and who is on it');

-- Closing
select public.update_support_request(current_setting('test.mind')::uuid, 'close');
select results_eq(
  $$ select status, delete_on = (now() at time zone 'Asia/Bangkok')::date + 30 from public.list_support_requests() where topic = 'mind' $$,
  $$ values ('closed', true) $$, 'a closed request says when it is due to be deleted'
);
select throws_ok($$ select * from public.open_support_request(current_setting('test.mind')::uuid) $$, 'P0002', null, 'its contact cannot be opened again');
select throws_ok($$ select public.update_support_request(current_setting('test.mind')::uuid, 'waiting') $$, 'P0002', null, 'and it stays closed');

-- The record outlives a request that is cancelled
select * from public.open_support_request(current_setting('test.study')::uuid);
reset role;
select pg_temp.sign_in(2);
set local role authenticated;
select public.cancel_support_request();
reset role;
select results_eq(
  'select viewer_name, channel from private.support_views where request_id is null',
  $$ values ('Main', 'instagram') $$, 'cancelling keeps the record of who looked'
);
select hasnt_column('private', 'support_views', 'user_id', 'which does not say who asked');
select columns_are('private', 'support_views', array['id', 'request_id', 'viewer_id', 'viewer_name', 'channel', 'viewed_at'], 'or what they wrote');

-- Someone leaves HR
delete from private.support_handlers where duty = 'main';
select pg_temp.sign_in(3);
set local role authenticated;
select throws_ok('select * from public.list_support_requests()', '42501', null, 'someone who left HR sees nothing');
select is(public.support_is_ready(), false, 'and new requests wait for the next person');

select * from finish();
rollback;
