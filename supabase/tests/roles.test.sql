begin;
create extension if not exists pgtap with schema extensions;
select plan(49);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.sign_in(n integer) returns text language sql as $$
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(n))::text, true);
$$;
-- Which of the given functions let the signed-in person past the check, called
-- with nothing but nulls. Every other error comes after the check.
create function pg_temp.open_to_me(names text[]) returns text language plpgsql as $$
declare
  target record;
  open text[] := '{}';
begin
  for target in
    select p.proname, p.pronargs from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname = any (names)
    order by p.proname
  loop
    begin
      execute format('select * from public.%I(%s)', target.proname,
        (select string_agg('null', ', ') from generate_series(1, target.pronargs)));
      open := open || target.proname::text;
    exception
      when insufficient_privilege then null;
      when others then open := open || target.proname::text;
    end;
  end loop;
  return array_to_string(open, ' ');
end;
$$;
create function pg_temp.care() returns text[] language sql as $$
  select array['answer_data_question', 'count_thanks', 'delete_change', 'get_survey', 'list_changes',
    'list_data_questions', 'list_feedback', 'list_reported_thanks', 'list_surveys', 'review_feedback',
    'review_thanks', 'save_change', 'save_survey', 'survey_results'];
$$;
create function pg_temp.keepers() returns text[] language sql as $$
  select array['import_staff', 'list_staff', 'preview_staff_import', 'save_staff', 'set_staff_active', 'staff_departments'];
$$;
create function pg_temp.pairing() returns text[] language sql as $$
  select array['change_pair', 'end_pair', 'import_pairs', 'list_pairs', 'pair_impact', 'set_pair'];
$$;
create function pg_temp.buddy() returns text[] language sql as $$
  select array['cancel_announcement', 'clip_works', 'count_waiting_reports', 'delete_announcement', 'export_participation',
    'list_announcements_admin', 'list_clips_admin', 'list_reports', 'move_clip', 'open_report_sender',
    'pair_participation', 'review_report', 'save_announcement', 'save_clip', 'set_clip_hidden',
    'week_participation'];
$$;
create function pg_temp.missions() returns text[] language sql as $$
  select array['close_mission', 'list_missions_admin', 'preview_leaderboard', 'publish_leaderboard', 'save_mission'];
$$;
create function pg_temp.system() returns text[] language sql as $$
  select array['list_staff_roles', 'set_staff_role'];
$$;
-- For the people named in private.support_handlers and private.data_keepers.
create function pg_temp.duties() returns text[] language sql as $$
  select array['approve_deletion', 'delete_data', 'list_deletion_items', 'list_deletions',
    'list_support_requests', 'list_support_views', 'open_support_request', 'update_support_request'];
$$;

-- 1 is Staff, 2 to 4 have one role each, 5 was turned off with every role and
-- duty, 6 is not on the list.
insert into auth.users (id) select pg_temp.id(n) from generate_series(1, 6) n;
insert into private.staff (id, student_id, nickname, department, user_id, active)
select pg_temp.id(n), (6500000000 + n)::text, 'Person ' || n, 'Workshop', pg_temp.id(n), n <> 5 from generate_series(1, 5) n;
insert into private.staff_roles values
  (pg_temp.id(2), 'buddy_admin'), (pg_temp.id(3), 'care_admin'), (pg_temp.id(4), 'system_admin'),
  (pg_temp.id(5), 'buddy_admin'), (pg_temp.id(5), 'care_admin'), (pg_temp.id(5), 'system_admin');
insert into private.support_handlers values ('main', pg_temp.id(5), 'Main');
insert into private.data_keepers values ('admin', pg_temp.id(5), 'Admin');

-- A new function has to be put in one of these lists.
select is(
  (select string_agg(p.proname, ' ' order by p.proname) from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and has_function_privilege('authenticated', p.oid, 'execute')
      and p.proname <> all (pg_temp.care() || pg_temp.keepers() || pg_temp.pairing() || pg_temp.buddy() || pg_temp.missions() || pg_temp.system() || pg_temp.duties())
      and p.proname <> all (array['claim_staff', 'my_staff_info'])),
  'announcements ask_data_question cancel_support_request clip_failed clips confirm_mission current_survey feedback_pass get_announcement leaderboard '
  || 'list_messages my_alias my_buddy_profile my_chats my_data_questions my_deletion_duty my_letters my_missions my_partner_profiles my_progress my_sent_thanks my_support_duty my_support_request '
  || 'my_thanks next_mission open_letter published_changes read_letter report_letter report_message report_thanks request_support reveal_date save_buddy_profile send_letter send_message send_thanks '
  || 'set_my_favorite_foods submit_survey support_is_ready survey_reminder_shown take_back_thanks thanks_people thanks_picture '
  || 'unconfirm_mission',
  'every function is for admins or listed here as for all Staff'
);
select is(
  (select string_agg(p.proname, ' ' order by p.proname) from pg_proc p
    where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')),
  'send_unnamed_thanks submit_feedback take_back_unnamed_thanks',
  'signed-out visitors can call only the three that must not know who calls'
);

set local role authenticated;
select pg_temp.sign_in(1);
select is((select roles from public.my_staff_info()), '{}', 'ordinary Staff have no roles');
select is(pg_temp.open_to_me(pg_temp.care()), '', 'Staff cannot use what is for Mental Health admins');
select is(pg_temp.open_to_me(pg_temp.buddy()), '', 'or for Buddy–Budder admins');
select is(pg_temp.open_to_me(pg_temp.keepers()), '', 'or the Staff list');
select is(pg_temp.open_to_me(pg_temp.pairing()), '', 'or the pairs');
select is(pg_temp.open_to_me(pg_temp.missions()), '', 'or what admins do with missions');
select is(pg_temp.open_to_me(pg_temp.system()), '', 'or roles');
select is(pg_temp.open_to_me(pg_temp.duties()), '', 'or requests to HR and deletions');

select pg_temp.sign_in(2);
select is((select roles from public.my_staff_info()), '{buddy_admin}', 'a Buddy–Budder admin has that role');
select is(pg_temp.open_to_me(pg_temp.care()), '', 'and reads nothing about Mental Health');
select is(pg_temp.open_to_me(pg_temp.buddy()), array_to_string(pg_temp.buddy(), ' '), 'can use all of theirs');
select is(pg_temp.open_to_me(pg_temp.keepers()), array_to_string(pg_temp.keepers(), ' '), 'but keeps the Staff list');
select is(pg_temp.open_to_me(pg_temp.pairing()), array_to_string(pg_temp.pairing(), ' '), 'and the pairs');
select is(pg_temp.open_to_me(pg_temp.missions()), array_to_string(pg_temp.missions(), ' '), 'and the missions');
select is(pg_temp.open_to_me(pg_temp.system()), '', 'without giving out roles');
select is(pg_temp.open_to_me(pg_temp.duties()), '', 'or seeing requests to HR and deletions');

select pg_temp.sign_in(3);
select is(pg_temp.open_to_me(pg_temp.care()), array_to_string(pg_temp.care(), ' '), 'a Mental Health admin can use all of theirs');
select is(pg_temp.open_to_me(pg_temp.buddy()), '', 'but nothing for Buddy–Budder admins');
select is(pg_temp.open_to_me(pg_temp.keepers()), '', 'but not the Staff list');
select is(pg_temp.open_to_me(pg_temp.pairing()), '', 'or the pairs');
select is(pg_temp.open_to_me(pg_temp.missions()), '', 'or the missions');
select is(pg_temp.open_to_me(pg_temp.system()), '', 'or roles');
select is(pg_temp.open_to_me(pg_temp.duties()), '', 'or requests to HR and deletions');

select pg_temp.sign_in(4);
select is(pg_temp.open_to_me(pg_temp.care()), '', 'the main system admin reads nothing about Mental Health');
select is(pg_temp.open_to_me(pg_temp.pairing()), '', 'or who is paired with whom');
select is(pg_temp.open_to_me(pg_temp.missions()), '', 'or the missions');
select is(pg_temp.open_to_me(pg_temp.duties()), '', 'or requests to HR');
select is(
  (select string_agg(name || ' ' || array_to_string(roles, ','), '; ') from public.list_staff_roles()),
  'Person 1 ; Person 2 buddy_admin; Person 3 care_admin; Person 4 system_admin',
  'they see who has which role'
);

-- Turned off, with every role and duty. And not on the list at all.
create temporary view for_all_staff as
select array['announcements', 'ask_data_question', 'cancel_support_request', 'clip_failed', 'clips', 'confirm_mission', 'current_survey', 'feedback_pass', 'get_announcement',
  'list_messages', 'my_missions', 'my_sent_thanks', 'my_support_request', 'my_thanks', 'next_mission', 'open_letter', 'report_letter', 'report_message', 'report_thanks',
  'request_support', 'save_buddy_profile', 'send_letter', 'send_message', 'send_thanks', 'submit_survey', 'survey_reminder_shown', 'take_back_thanks',
  'thanks_people', 'unconfirm_mission'] as names;
select pg_temp.sign_in(5);
select is(
  pg_temp.open_to_me(pg_temp.care() || pg_temp.keepers() || pg_temp.pairing() || pg_temp.buddy() || pg_temp.missions() || pg_temp.system() || pg_temp.duties()), '',
  'someone turned off keeps no role and no duty'
);
select is(pg_temp.open_to_me((select names from for_all_staff)), '', 'and cannot use what all Staff can');
select is(
  (select count(*)::integer from public.my_support_duty()) + (select count(*)::integer from public.my_deletion_duty()),
  0, 'or see that something waits'
);
select is(public.support_is_ready(), false, 'or whether HR is ready');
select pg_temp.sign_in(6);
select is(pg_temp.open_to_me((select names from for_all_staff)), '', 'neither can someone who is not on the list');

-- Changing roles
select pg_temp.sign_in(4);
select lives_ok(format('select public.set_staff_role(%L, %L, true)', pg_temp.id(1), 'care_admin'), 'a role can be given');
select public.set_staff_role(pg_temp.id(1), 'care_admin', true);
select pg_temp.sign_in(1);
select lives_ok('select * from public.list_feedback()', 'and works at once');
select pg_temp.sign_in(4);
select public.set_staff_role(pg_temp.id(1), 'care_admin', false);
select pg_temp.sign_in(1);
select throws_ok('select * from public.list_feedback()', '42501', null, 'as does taking it away');
select pg_temp.sign_in(4);
select throws_ok(format('select public.set_staff_role(%L, %L, true)', pg_temp.id(1), 'staff'), '22023', null, 'an unknown role is refused');
select throws_ok(format('select public.set_staff_role(%L, %L, true)', pg_temp.id(5), 'care_admin'), 'P0002', null, 'so is someone turned off');
select throws_ok(
  format('select public.set_staff_role(%L, %L, false)', pg_temp.id(4), 'system_admin'), '55000', null,
  'the last main system admin cannot be removed'
);
select throws_ok(format('select public.set_staff_active(%L, false)', pg_temp.id(4)), '55000', null, 'or turned off');
select public.set_staff_role(pg_temp.id(1), 'system_admin', true);
select lives_ok(format('select public.set_staff_role(%L, %L, false)', pg_temp.id(4), 'system_admin'), 'with a second one, the first can go');
select throws_ok(format('select public.set_staff_role(%L, %L, true)', pg_temp.id(4), 'system_admin'), '42501', null, 'and then has no say');
select throws_ok('select * from private.role_changes', '42501', null, 'nobody reads the record of changes');
reset role;
select results_eq(
  'select staff_id, role, granted, changed_by from private.role_changes order by id',
  $$ values (pg_temp.id(1), 'care_admin', true, pg_temp.id(4)), (pg_temp.id(1), 'care_admin', false, pg_temp.id(4)),
    (pg_temp.id(1), 'system_admin', true, pg_temp.id(4)), (pg_temp.id(4), 'system_admin', false, pg_temp.id(4)) $$,
  'which holds each change once'
);

-- An admin who has not signed in yet cannot take over.
update private.staff set user_id = null where id = pg_temp.id(4);
insert into private.staff_roles values (pg_temp.id(4), 'system_admin');
select pg_temp.sign_in(1);
set local role authenticated;
select throws_ok(
  format('select public.set_staff_role(%L, %L, false)', pg_temp.id(1), 'system_admin'), '55000', null,
  'the one who is left must have signed in'
);

-- Pictures that belong to a round of Mood Check
select pg_temp.sign_in(2);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('survey-images', 'x.png') $$, '42501', null,
  'another admin cannot upload survey images'
);
select pg_temp.sign_in(3);
select lives_ok($$ insert into storage.objects (bucket_id, name) values ('survey-images', 'x.png') $$, 'a Mental Health admin can');

select * from finish();
rollback;
