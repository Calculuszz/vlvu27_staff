begin;
create extension if not exists pgtap with schema extensions;
select plan(2);

-- Every table the API can reach must have row level security on.
select is_empty(
  $$ select tablename from pg_tables where schemaname = 'public' and not rowsecurity $$,
  'all tables in public have RLS enabled'
);

-- The API cannot reach these. It is a second lock, in case someone grants access.
select is_empty(
  $$ select tablename from pg_tables where schemaname = 'private' and not rowsecurity $$,
  'all tables in private have RLS enabled'
);

select * from finish();
rollback;
