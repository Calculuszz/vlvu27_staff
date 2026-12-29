begin;
create extension if not exists pgtap with schema extensions;
select plan(46);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'role', 'authenticated', 'sub', pg_temp.id(n)
  )::text, true);
$$;
create function pg_temp.msg(n integer) returns uuid language sql as $$
  select ('10000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.clip(n integer) returns uuid language sql as $$
  select ('20000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid;
$$;
create function pg_temp.video(n integer) returns text language sql as $$
  select (7000000000000000000 + n)::text;
$$;

-- 1 is the buddy of 2. 3 is the Buddy–Budder admin and 4 is not on the list.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 4) n;
insert into private.staff (id, student_id, nickname, department, user_id)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, 'Workshop', pg_temp.id(n) from generate_series(1, 3) n;
insert into private.staff_roles values (pg_temp.id(3), 'buddy_admin');
create temp table pair as select private.add_pair(pg_temp.id(1), pg_temp.id(2)) as a;
grant select on pair to authenticated;

set local role authenticated;

-- Adding clips
select pg_temp.sign_in(1);
select throws_ok('select * from private.clips', '42501', null, 'nobody reads the clips directly');
select throws_ok(
  $$ select public.save_clip(pg_temp.clip(1), pg_temp.video(1), 'x') $$, '42501', null, 'Staff cannot add a clip'
);
select pg_temp.sign_in(3);
select lives_ok($$ select public.save_clip(pg_temp.clip(1), pg_temp.video(1), '  One ') $$, 'an admin adds one');
select public.save_clip(pg_temp.clip(2), pg_temp.video(2), 'Two');
select public.save_clip(pg_temp.clip(3), pg_temp.video(3), 'Three');
select results_eq(
  'select id, video_id, caption, hidden from public.list_clips_admin()',
  $$ values (pg_temp.clip(1), pg_temp.video(1), 'One', false), (pg_temp.clip(2), pg_temp.video(2), 'Two', false),
    (pg_temp.clip(3), pg_temp.video(3), 'Three', false) $$,
  'new ones come last, without the spaces around the caption'
);
select throws_ok(
  $$ select public.save_clip(pg_temp.clip(4), pg_temp.video(2), 'Again') $$, '23505', null, 'the same video twice is refused'
);
select lives_ok($$ select public.save_clip(pg_temp.clip(1), pg_temp.video(1), 'First') $$, 'a caption can change');
select is((select count(*)::int from public.list_clips_admin()), 3, 'and that adds nothing');
select throws_ok(
  $$ select public.save_clip(pg_temp.clip(1), pg_temp.video(9), 'x') $$, '22023', null, 'but not the video'
);
select throws_ok(
  $$ select public.save_clip(pg_temp.clip(4), 'https://www.tiktok.com/@a/video/7000000000000000004', 'x') $$, '22023', null,
  'a link is refused'
);
select throws_ok(
  $$ select public.save_clip(pg_temp.clip(4), pg_temp.video(4), '  ') $$, '22023', null, 'so is an empty caption'
);
select throws_ok(
  $$ select public.save_clip(pg_temp.clip(4), pg_temp.video(4), repeat('ก', 101)) $$, '22023', null, 'and one that is too long'
);
select lives_ok(
  $$ select public.save_clip(pg_temp.clip(4), pg_temp.video(4), repeat('ก', 100)) $$, '100 characters are fine'
);

-- The order
select public.move_clip(pg_temp.clip(3), true);
select results_eq(
  'select id from public.list_clips_admin()',
  'values (pg_temp.clip(1)), (pg_temp.clip(3)), (pg_temp.clip(2)), (pg_temp.clip(4))', 'a clip moves up by one'
);
select public.move_clip(pg_temp.clip(1), false);
select results_eq(
  'select id from public.list_clips_admin()',
  'values (pg_temp.clip(3)), (pg_temp.clip(1)), (pg_temp.clip(2)), (pg_temp.clip(4))', 'or down'
);
select lives_ok($$ select public.move_clip(pg_temp.clip(3), true) $$, 'the first stays the first');
select is((select id from public.list_clips_admin() limit 1), pg_temp.clip(3), 'without an error');
select throws_ok($$ select public.move_clip(pg_temp.clip(9), true) $$, 'P0002', null, 'an unknown clip does not move');

-- Hiding
select lives_ok($$ select public.set_clip_hidden(pg_temp.clip(4), true) $$, 'an admin hides a clip');
select throws_ok($$ select public.set_clip_hidden(pg_temp.clip(9), true) $$, 'P0002', null, 'but not an unknown one');
select pg_temp.sign_in(1);
select results_eq(
  'select id, caption from public.clips()',
  $$ values (pg_temp.clip(3), 'Three'), (pg_temp.clip(1), 'First'), (pg_temp.clip(2), 'Two') $$,
  'Staff see the others in the same order'
);
select throws_ok($$ select public.set_clip_hidden(pg_temp.clip(1), true) $$, '42501', null, 'Staff cannot hide one');
select throws_ok($$ select public.move_clip(pg_temp.clip(1), true) $$, '42501', null, 'or move one');
select throws_ok('select * from public.list_clips_admin()', '42501', null, 'or see the hidden ones');
select pg_temp.sign_in(4);
select throws_ok('select * from public.clips()', '42501', null, 'someone who is not on the list sees nothing');

-- A video that is gone
select pg_temp.sign_in(1);
select lives_ok($$ select public.clip_failed(pg_temp.clip(n)) from generate_series(2, 4) n $$, 'Staff find out');
select pg_temp.sign_in(3);
select results_eq(
  'select id from public.list_clips_admin() where failed_at is not null',
  'values (pg_temp.clip(3)), (pg_temp.clip(2))', 'the admin sees which, unless it is hidden already'
);
select public.set_clip_hidden(pg_temp.clip(2), true);
select public.set_clip_hidden(pg_temp.clip(3), false);
select is_empty('select from public.list_clips_admin() where failed_at is not null', 'until they have looked at it');

-- A clip that works after all
select pg_temp.sign_in(1);
select public.clip_failed(pg_temp.clip(3));
select throws_ok($$ select public.clip_works(pg_temp.clip(3)) $$, '42501', null, 'Staff cannot say that a clip works');
select pg_temp.sign_in(3);
select lives_ok($$ select public.clip_works(pg_temp.clip(n)) from generate_series(2, 3) n $$, 'an admin can');
select is_empty('select from public.list_clips_admin() where failed_at is not null', 'which takes the mark away');
select results_eq(
  'select id from public.list_clips_admin() where hidden order by id',
  'values (pg_temp.clip(2)), (pg_temp.clip(4))', 'and hidden clips stay hidden'
);
select throws_ok($$ select public.clip_works(pg_temp.clip(9)) $$, 'P0002', null, 'an unknown clip does not work');

-- In the chat
select pg_temp.sign_in(1);
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(1), 'look', pg_temp.clip(2)) $$, 'P0002', null,
  'a hidden clip cannot be sent'
);
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(1), 'look', pg_temp.clip(9)) $$, 'P0002', null,
  'nor one that does not exist'
);
select throws_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(1), ' ', null) $$, '22023', null,
  'nor nothing at all'
);
select lives_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(1), '', pg_temp.clip(1)) $$, 'a clip needs no words'
);
select lives_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(2), 'look', pg_temp.clip(3)) $$, 'but can have some'
);
select lives_ok(
  $$ select public.send_message(pair_id => (select a from pair), message_id => pg_temp.msg(3), body => 'hi') $$,
  'a message without a clip still works'
);
select pg_temp.sign_in(2);
select results_eq(
  'select body, clip_id, clip_caption from public.list_messages((select a from pair))',
  $$ values ('hi', null::uuid, null::text), ('look', pg_temp.clip(3), 'Three'), ('', pg_temp.clip(1), 'First') $$,
  'the partner sees them'
);
select public.report_message(pg_temp.msg(1), 'other');
select public.report_message(pg_temp.msg(2), 'other');
select results_eq(
  'select status, clip_id, clip_caption from public.list_messages((select a from pair)) where id = pg_temp.msg(1)',
  $$ values ('reported', null::uuid, null::text) $$, 'a reported message hides its clip too'
);
select pg_temp.sign_in(3);
select set_eq(
  'select body from public.list_reports()',
  $$ values ('คลิป Vid Love Tok: First'), (E'look\nคลิป Vid Love Tok: Three') $$, 'the admin reads which clip it was'
);
select public.set_clip_hidden(pg_temp.clip(1), true);
select pg_temp.sign_in(1);
select results_eq(
  'select body, clip_id, clip_caption from public.list_messages((select a from pair)) where id = pg_temp.msg(1)',
  $$ values ('', pg_temp.clip(1), null::text) $$, 'a clip that was hidden later has no caption'
);
select lives_ok(
  $$ select public.send_message((select a from pair), pg_temp.msg(1), '', pg_temp.clip(1)) $$,
  'sending the same message again is still fine'
);

-- Signed out
set local role anon;
select throws_ok('select * from public.clips()', '42501', null, 'signed out: no clips');
select throws_ok($$ select public.clip_failed(pg_temp.clip(1)) $$, '42501', null, 'and nothing to say about them');
reset role;
select is(
  (select count(*)::int from pg_proc where proname in ('send_message', 'list_messages') and pronamespace = 'public'::regnamespace),
  2, 'there is one version of each function'
);

select * from finish();
rollback;
