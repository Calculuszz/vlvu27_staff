begin;
create extension if not exists pgtap with schema extensions;
select plan(40);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;
create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'Asia/Bangkok')::date;
$$;
create function pg_temp.save_event(n integer, day date, clock time, publish boolean, place text default 'Hall') returns void
language sql as $$
  select public.save_announcement(pg_temp.id(n), 'event', 'Event ' || n, '', day, clock, place, null, publish);
$$;
create function pg_temp.save_news(n integer, publish boolean, body text default 'Text') returns void language sql as $$
  select public.save_announcement(pg_temp.id(n), 'news', 'News ' || n, body, null, null, null, null, publish);
$$;
create function pg_temp.seen() returns text language sql as $$
  select string_agg(title, ', ' order by place_in_list)
  from public.announcements() with ordinality as a (id, kind, title, body, starts_at, previous_starts_at, place,
    previous_place, picture, changed_at, cancelled, cancel_reason, upcoming, news_at, place_in_list);
$$;

-- 1 and 3 are Staff, 2 is an admin, 4 is not on the list.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 4) n;
insert into private.staff (id, student_id, nickname, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, pg_temp.id(n) from generate_series(1, 3) n;
insert into private.staff_roles values (pg_temp.id(2), 'admin');

set local role authenticated;

-- Who may do what
select pg_temp.sign_in(1);
select throws_ok('select pg_temp.save_news(1, true)', '42501', null, 'Staff cannot write announcements');
select throws_ok('select * from public.list_announcements_admin()', '42501', null, 'or list the drafts');
select throws_ok('select public.cancel_announcement(pg_temp.id(1), null)', '42501', null, 'or cancel');
select throws_ok('select public.delete_announcement(pg_temp.id(1))', '42501', null, 'or delete');
select throws_ok('select * from private.announcements', '42501', null, 'or read the table');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('announcement-images', 'a.jpg') $$,
  '42501', null, 'or upload a picture'
);
select pg_temp.sign_in(4);
select throws_ok('select * from public.announcements()', '42501', null, 'someone not on the list reads nothing');
select throws_ok('select public.open_event(pg_temp.id(1))', '42501', null, 'or opens an event');

-- Drafts
select pg_temp.sign_in(2);
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('announcement-images', 'a.jpg') $$,
  'an admin can upload a picture'
);
select lives_ok('select pg_temp.save_event(1, pg_temp.today() + 7, null, false, null)', 'a draft can miss the time');
select is(
  (select format('%s %s %s', day = pg_temp.today() + 7, clock is null, published) from public.list_announcements_admin()),
  't t f', 'and keeps the day alone'
);
select pg_temp.sign_in(1);
select is_empty('select * from public.announcements()', 'Staff do not see drafts');
select is_empty('select * from public.get_announcement(pg_temp.id(1))', 'not even with a direct link');
select is(public.open_event(pg_temp.id(1)), false, 'and cannot open one');

-- Publishing
select pg_temp.sign_in(2);
select throws_ok(
  'select pg_temp.save_event(1, pg_temp.today() + 7, null, true)', '22023', null, 'an event needs a time'
);
select throws_ok($$ select pg_temp.save_event(1, pg_temp.today() + 7, '17:00', true, ' ') $$, '22023', null, 'and a place');
select throws_ok(
  $$ select pg_temp.save_event(1, pg_temp.today() - 1, '17:00', true) $$, '22008', null, 'that has not passed'
);
select throws_ok($$ select pg_temp.save_news(3, true, '') $$, '22023', null, 'news needs a text');
select pg_temp.save_event(1, pg_temp.today() + 7, '17:00', true);
select pg_temp.save_event(2, pg_temp.today() + 3, '09:00', true);
select pg_temp.save_news(3, true);
select is(
  (select starts_at from public.get_announcement(pg_temp.id(1))),
  (pg_temp.today() + 7 + time '10:00') at time zone 'UTC', 'the time is Thai time'
);
select is(pg_temp.seen(), 'Event 2, Event 1, News 3', 'the next event comes first');

-- Changing what Staff have seen
select pg_temp.save_event(1, pg_temp.today() + 7, '17:00', true);
select is((select changed_at from public.get_announcement(pg_temp.id(1))), null, 'saving the same time is no change');
select pg_temp.save_event(1, pg_temp.today() + 7, '18:00', true);
select is(
  (select format('%s %s', previous_starts_at = starts_at - interval '1 hour', previous_place is null)
    from public.get_announcement(pg_temp.id(1)) where changed_at is not null),
  't t', 'a new time keeps the old one'
);
select pg_temp.save_event(1, pg_temp.today() + 7, '18:00', true, 'Garden');
select is(
  (select format('%s to %s', previous_place, place) from public.get_announcement(pg_temp.id(1))),
  'Hall to Garden', 'and so does a new place'
);
select throws_ok(
  $$ select pg_temp.save_event(1, pg_temp.today() + 7, '18:00', false) $$, '55000', null,
  'an event Staff have seen cannot disappear'
);
select throws_ok('select public.delete_announcement(pg_temp.id(1))', 'P0002', null, 'or be deleted');
select throws_ok('select pg_temp.save_news(1, true)', '55000', null, 'or become news');

-- Who has opened an event
select pg_temp.sign_in(1);
select throws_ok('select * from private.opened_events', '42501', null, 'nobody reads who opened an event');
select is(public.event_opened(pg_temp.id(1)), false, 'an event is new at first');
select is(public.open_event(pg_temp.id(1)), true, 'opening it counts once');
select is(public.open_event(pg_temp.id(1)), false, 'and not again');
select is(public.event_opened(pg_temp.id(1)), true, 'then it is not new any more');
select is(public.event_opened(pg_temp.id(2)), false, 'but another event still is');
select is(public.open_event(pg_temp.id(3)), false, 'news does not count');
select pg_temp.sign_in(2);
select is(public.event_opened(pg_temp.id(1)), false, 'and it is still new for someone else');

-- Cancelling
select public.cancel_announcement(pg_temp.id(2), ' Rain ');
select throws_ok('select public.cancel_announcement(pg_temp.id(2), null)', 'P0002', null, 'an event is cancelled once');
select throws_ok(
  $$ select pg_temp.save_event(2, pg_temp.today() + 3, '09:00', true) $$, '55000', null, 'and cannot be changed after'
);
select throws_ok('select public.cancel_announcement(pg_temp.id(3), null)', 'P0002', null, 'news cannot be cancelled');
select pg_temp.sign_in(1);
select is(
  (select format('%s %s %s', cancelled, cancel_reason, upcoming) from public.get_announcement(pg_temp.id(2))),
  't Rain f', 'Staff see that it was cancelled, and why'
);

-- Taking news down
select pg_temp.sign_in(2);
select pg_temp.save_news(3, false);
select unalike(pg_temp.seen(), '%News 3%', 'news can go back to being a draft');
select lives_ok('select public.delete_announcement(pg_temp.id(3))', 'and then be deleted');

select * from finish();
rollback;
