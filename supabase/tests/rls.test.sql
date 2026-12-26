begin;
create extension if not exists pgtap with schema extensions;
select plan(1);

-- Every table the API can reach must have row level security on.
select is_empty(
  $$ select tablename from pg_tables where schemaname = 'public' and not rowsecurity $$,
  'all tables in public have RLS enabled'
);

select * from finish();
rollback;
