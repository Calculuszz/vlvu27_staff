begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;

-- 1 and 2 are Staff, 5 approves, 6 deletes.
insert into auth.users (id) select pg_temp.id(n) from unnest(array[1, 2, 5, 6]) n;
insert into private.staff (student_id, user_id) select (6500000000 + n)::text, pg_temp.id(n) from unnest(array[1, 2, 5, 6]) n;
insert into private.data_keepers values ('approver', pg_temp.id(5), 'Head'), ('admin', pg_temp.id(6), 'Admin');
delete from public.surveys;

insert into public.thanks (id, recipient_id, message, picture, sender_id, sender_name, report_reason, review, withdrawn) values
  (gen_random_uuid(), pg_temp.id(1), 'Signed', '\xffd8ff', pg_temp.id(2), 'Two', null, null, false),
  (gen_random_uuid(), pg_temp.id(1), 'Unnamed', null, null, null, null, null, false),
  (gen_random_uuid(), pg_temp.id(2), 'Hidden', '\xffd8ff', null, null, 'abusive', 'hidden', true);
insert into public.changes (id, heard, done, published_at) values
  (gen_random_uuid(), 'Published', 'Done', now()),
  (gen_random_uuid(), 'Draft', '', null);

-- On the last day itself nothing is due.
insert into private.project (ends_on) values (pg_temp.today());
select pg_temp.sign_in(5);
set local role authenticated;
select throws_ok($$ select public.approve_deletion('project', 'all') $$, '55000', null, 'nothing goes before the project is over');
reset role;

update private.project set ends_on = pg_temp.today() - 1;
select pg_temp.sign_in(6);
set local role authenticated;
select throws_ok($$ select public.delete_data('project', 'all') $$, '55000', null, 'nothing goes without approval');
reset role;
select pg_temp.sign_in(5);
set local role authenticated;
select public.approve_deletion('project', 'all');
select throws_ok($$ select public.delete_data('project', 'all') $$, '42501', null, 'the head of HR cannot delete');
reset role;
select is((select count(*) from public.thanks) + (select count(*) from public.changes), 5::bigint, 'approving deletes nothing');

select pg_temp.sign_in(6);
set local role authenticated;
select public.delete_data('project', 'all');
select results_eq(
  'select counts from public.list_deletions()',
  $$ values ('{"answers":0,"messages":0,"thanks":3,"pictures":2,"drafts":1,"questions":0}'::jsonb) $$,
  'the record counts messages, pictures and drafts'
);
select results_eq('select heard from public.published_changes()', $$ values ('Published') $$, 'what is published stays');
select is_empty('select * from public.list_deletion_items()', 'nothing else waits');
reset role;
select is_empty('select * from public.thanks', 'every thank-you message is gone, reported ones too');
select results_eq('select heard from public.changes', $$ values ('Published') $$, 'the draft is gone');

-- Late ones
insert into public.changes (id, heard, done) values (gen_random_uuid(), 'Late draft', '');
select results_eq('select kind, status from private.deletion_items()', $$ values ('project', 'waiting') $$, 'a late draft needs a new approval');
delete from public.changes where published_at is null;
insert into public.thanks (id, recipient_id, message) values (gen_random_uuid(), pg_temp.id(1), 'Late');
select results_eq('select kind, status from private.deletion_items()', $$ values ('project', 'waiting') $$, 'and so does a late message');

select * from finish();
rollback;
