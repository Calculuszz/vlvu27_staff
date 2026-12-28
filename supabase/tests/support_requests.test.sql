begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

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

insert into auth.users (id) values (pg_temp.id(1)), (pg_temp.id(2)), (pg_temp.id(3)), (pg_temp.id(4));
insert into private.staff (student_id, user_id) select (6500000000 + n)::text, pg_temp.id(n) from generate_series(3, 4) n;
insert into private.support_handlers values ('main', pg_temp.id(3), 'Main'), ('backup', pg_temp.id(4), 'Backup');

-- Signed out
set local role anon;
select throws_ok($$ select public.request_support('mind', 'line', 'someone') $$, '42501', null, 'signed-out visitors cannot send a request');
select throws_ok('select * from public.my_support_request()', '42501', null, 'signed-out visitors have no request');
select throws_ok('select public.cancel_support_request()', '42501', null, 'signed-out visitors cannot cancel');

-- Staff
reset role;
select pg_temp.sign_in(1);
set local role authenticated;
select is_empty('select * from public.my_support_request()', 'there is no request at first');
select throws_ok($$ select public.request_support(null, 'line', 'someone') $$, '22023', null, 'a topic is required');
select throws_ok($$ select public.request_support('gossip', 'line', 'someone') $$, '22023', null, 'an unknown topic is refused');
select throws_ok($$ select public.request_support('mind', null, 'someone') $$, '22023', null, 'a channel is required');
select throws_ok($$ select public.request_support('mind', 'line', '  ') $$, '22023', null, 'a contact is required');
select throws_ok($$ select public.request_support('mind', 'phone', '0800000000') $$, '22023', null, 'only LINE and Instagram are accepted');
select throws_ok($$ select public.request_support('mind', 'line', 'someone', repeat('a', 1001)) $$, '22023', null, 'details that are too long are refused');
select lives_ok($$ select public.request_support('mind', 'instagram', ' some.one ', E' After 6 pm \n') $$, 'a request can be sent');

reset role;
update public.support_requests set requested_at = '2027-01-08 18:00+07';
set local role authenticated;
select lives_ok($$ select public.request_support('unsure', 'line', 'someone', ' ') $$, 'the request can be changed');
select results_eq(
  'select topic, channel, contact, details, requested_on, due_on from public.my_support_request()',
  $$ values ('unsure', 'line', 'someone', null::text, '2027-01-08'::date, '2027-01-12'::date) $$,
  'changing keeps the date, and HR has two working days from a Friday'
);
select is_empty('select * from public.support_requests', 'the table itself cannot be read');

-- Someone else, even an admin
reset role;
select pg_temp.sign_in(2, '{care_admin}');
set local role authenticated;
select is_empty('select * from public.my_support_request()', 'nobody sees the request of another person');
select is_empty('select * from public.support_requests', 'admins cannot read the table either');
select public.cancel_support_request();
reset role;
select is((select count(*)::integer from public.support_requests), 1, 'nobody cancels the request of another person');

-- Closed and cancelled requests
update public.support_requests set closed_at = now();
select pg_temp.sign_in(1);
set local role authenticated;
select is_empty('select * from public.my_support_request()', 'a closed request is not shown');
select public.request_support('study', 'instagram', 'someone');
select public.cancel_support_request();
select is_empty('select * from public.my_support_request()', 'a new request can be sent and cancelled');
reset role;
select is((select count(*)::integer from public.support_requests), 1, 'cancelling deletes only the open request');

select results_eq(
  $$ select private.add_working_days(day::date, 2)
     from unnest(array['2027-01-11', '2027-01-07', '2027-01-09', '2027-01-10']) with ordinality t(day, n) order by n $$,
  $$ values ('2027-01-13'::date), ('2027-01-11'), ('2027-01-12'), ('2027-01-12') $$,
  'weekends do not count as working days'
);
select columns_are(
  'public', 'support_requests',
  array['id', 'user_id', 'topic', 'channel', 'contact', 'details', 'requested_at', 'closed_at', 'updated_at', 'taken_by', 'contacted_at'],
  'nothing points to a Mood Check answer or an anonymous message'
);

select * from finish();
rollback;
