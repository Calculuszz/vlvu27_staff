begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

-- Pair n is Staff n and n + 10. Each one has done the missions in its row.
create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;
insert into private.staff (id, student_id, nickname)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n from generate_series(1, 20) n;
create temp table pair as
  select n, private.add_pair(pg_temp.id(n), pg_temp.id(n + 10)) as id from generate_series(1, 9) n;
-- Missions 1 to 4 are weeks 1 to 4, and 5 is a special one between weeks 2 and 3.
insert into private.missions (id, title, details, kind, week_no, starts_on, ends_on, published) values
  (pg_temp.id(1), 'Week 1', 'x', 'weekly', 1, '2027-01-04', '2027-01-10', true),
  (pg_temp.id(2), 'Week 2', 'x', 'weekly', 2, '2027-01-11', '2027-01-17', true),
  (pg_temp.id(5), 'Special', 'x', 'special', null, '2027-01-14', '2027-01-20', true),
  (pg_temp.id(3), 'Week 3', 'x', 'weekly', 3, '2027-01-18', '2027-01-24', true),
  (pg_temp.id(4), 'Week 4', 'x', 'weekly', 4, '2027-01-25', '2027-01-31', true);

create function pg_temp.did(n integer, variadic missions integer[]) returns void language sql as $$
  insert into private.mission_confirmations (mission_id, pair_id, staff_id)
  select pg_temp.id(m), p.id, s from unnest(missions) m, pair p, unnest(array[pg_temp.id(n), pg_temp.id(n + 10)]) s
  where p.n = did.n;
$$;
create function pg_temp.score(n integer) returns integer language sql as $$
  select private.pair_score(p.id) from pair p where p.n = score.n;
$$;

select pg_temp.did(1, 1, 2, 3, 4);
select is(pg_temp.score(1), 55, 'four weeks in a row give 10 + 15 + 15 + 15');
select pg_temp.did(2, 1, 2, 4);
select is(pg_temp.score(2), 35, 'without the third week it is 10 + 15 + 0 + 10');

select is(pg_temp.score(3), 0, 'a pair that has done nothing has 0');
insert into private.mission_confirmations (mission_id, pair_id, staff_id)
select pg_temp.id(1), id, pg_temp.id(4) from pair where n = 4;
select is(pg_temp.score(4), 0, 'one of the two is not enough');
select pg_temp.did(5, 5);
select is(pg_temp.score(5), 20, 'a special mission alone gives 20');
select pg_temp.did(6, 2, 5, 3);
select is(pg_temp.score(6), 45, 'a special mission in between does not break the streak');
select pg_temp.did(7, 1, 5, 3);
select is(pg_temp.score(7), 40, 'and does not stand in for a missed week');
insert into private.mission_confirmations (mission_id, pair_id, staff_id)
select pg_temp.id(1), id, pg_temp.id(8) from pair where n = 8;
select pg_temp.did(8, 2);
select is(pg_temp.score(8), 10, 'a week that only one confirmed does not start a streak');
insert into private.messages (id, pair_id, sender_id, body, sent_at)
select gen_random_uuid(), id, pg_temp.id(9), 'Hello', now() from pair where n = 9;
select is(pg_temp.score(9), 0, 'chatting gives nothing');

select * from finish();
rollback;
