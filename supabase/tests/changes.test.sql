begin;
create extension if not exists pgtap with schema extensions;
select plan(31);

create function pg_temp.id(n integer) returns uuid language sql as $$
  select ('00000000-0000-0000-0000-00000000000' || n)::uuid;
$$;
create function pg_temp.save(n integer, heard text, done text, publish boolean, confirmed boolean)
returns text language sql as $$
  select format('select public.save_change(%L, %L, %L, %L, %L)', pg_temp.id(n), heard, done, publish, confirmed);
$$;
-- Signs in one person on the Staff list. Runs as the owner, who may write to it.
create function pg_temp.sign_in(roles text[]) returns text language sql security definer as $$
  insert into auth.users (id) values (pg_temp.id(9)) on conflict do nothing;
  insert into private.staff (student_id, user_id) values ('6500000009', pg_temp.id(9)) on conflict do nothing;
  delete from private.staff_roles r using private.staff s where s.id = r.staff_id and s.user_id = pg_temp.id(9);
  insert into private.staff_roles select s.id, unnest(roles) from private.staff s where s.user_id = pg_temp.id(9);
  select set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.id(9))::text, true);
$$;

insert into public.feedback (id, message) values
  (pg_temp.id(1), 'The room on the second floor is far too loud after lunch'),
  (pg_temp.id(2), 'Please add many more plugs'),
  (pg_temp.id(3), 'More light');

-- The same kinds of text, kept elsewhere
insert into public.feedback (id, message, category, topic)
values (pg_temp.id(4), 'Short', 'other', 'Parking behind the old hall');
insert into auth.users (id) values (pg_temp.id(8));
insert into public.surveys (id, round, opens_on, closes_on, closes_at, questions) values (
  pg_temp.id(1), 1, '2020-01-01', '2020-01-08', '18:00',
  '[{"id": "q1", "type": "text", "prompt": "Anything else?", "required": false},
    {"id": "q2", "type": "choice", "prompt": "Why?", "required": false, "multiple": false,
     "options": [{"id": "a", "label": "Work"}, {"id": "b", "label": "อื่น ๆ"}]}]'
);
insert into private.survey_texts (survey_id, question_id, body) values
  (pg_temp.id(1), 'q1', 'My commute from the far side of town takes hours'),
  (pg_temp.id(1), 'q2', 'Looking after my little brother');
insert into public.support_requests (user_id, topic, channel, contact, details)
values (pg_temp.id(8), 'mind', 'line', 'example', 'I would rather talk after six in the evening');
insert into public.thanks (id, recipient_id, message)
values (pg_temp.id(1), pg_temp.id(8), 'You carried every single box up the stairs');

-- Signed out
set local role anon;
select throws_ok('select * from public.published_changes()', '42501', null, 'signed-out visitors cannot read summaries');
select throws_ok('select * from public.list_changes()', '42501', null, 'signed-out visitors cannot list drafts');
select throws_ok(pg_temp.save(1, 'a', 'b', false, false), '42501', null, 'signed-out visitors cannot save');
select throws_ok(format('select public.delete_change(%L)', pg_temp.id(1)), '42501', null, 'signed-out visitors cannot delete');

-- Staff
reset role;
set local role authenticated;
select pg_temp.sign_in('{}');
select throws_ok('select * from public.list_changes()', '42501', null, 'Staff cannot list drafts');
select throws_ok(pg_temp.save(1, 'a', 'b', true, true), '42501', null, 'Staff cannot publish');
select throws_ok(format('select public.delete_change(%L)', pg_temp.id(1)), '42501', null, 'Staff cannot delete');
select throws_ok('select * from public.changes', '42501', null, 'Staff cannot read the table itself');

-- Mental Health admins
select pg_temp.sign_in('{care_admin}');
select lives_ok(pg_temp.save(1, '  Rooms are noisy ', '', false, false), 'a draft can be half written');
select throws_ok(pg_temp.save(2, ' ', '', false, false), '22023', null, 'an empty draft is refused');
select throws_ok(pg_temp.save(2, repeat('a', 501), 'b', false, false), '22023', null, 'a text that is too long is refused');
select is_empty('select * from public.published_changes()', 'drafts are not published');
select throws_ok(pg_temp.save(1, 'Rooms are noisy', '', true, true), '22023', null, 'publishing needs both texts');
select throws_ok(pg_temp.save(1, 'Rooms are noisy', 'New doors', true, false), '22023', null, 'publishing needs the confirmation');
select throws_ok(pg_temp.save(1, 'Rooms are noisy', 'New doors', true, null), '22023', null, 'a missing confirmation is refused');
select throws_ok(
  pg_temp.save(1, 'Someone said: the ROOM on the second floor is  far too loud', 'New doors', true, true),
  '23514', null, 'part of an anonymous message is refused, whatever its spaces and capitals'
);
select throws_ok(pg_temp.save(1, 'Rooms', 'You said "please add many more plugs"', true, true), '23514', null, 'a whole short message is refused, in either text');
select throws_ok(pg_temp.save(1, 'Parking behind the old hall', 'New signs', true, true), '23514', null, 'the heading of a message is refused');
select throws_ok(pg_temp.save(1, 'My commute from the far side of town takes too long', 'Later start', true, true), '23514', null, 'a short text from a Mood Check is refused');
select throws_ok(pg_temp.save(1, 'Looking after my little brother', 'Days off', true, true), '23514', null, 'what someone meant by other in a Mood Check is refused');
select throws_ok(pg_temp.save(1, 'I would rather talk after six in the evening', 'Longer hours', true, true), '23514', null, 'the details of a request to HR are refused');
select throws_ok(pg_temp.save(1, 'You carried every single box up the stairs', 'A lift', true, true), '23514', null, 'a thank-you message is refused');
select lives_ok(pg_temp.save(2, 'More light and quiet', 'New lamps', true, true), 'a few words in common are fine');
select lives_ok(pg_temp.save(1, 'Rooms are noisy', 'New doors', true, true), 'a confirmed summary can be published');

reset role;
update public.changes set published_at = now() - interval '1 day' where id = pg_temp.id(1);
set local role authenticated;
select lives_ok(pg_temp.save(1, 'Rooms are noisy', 'New doors since May', true, true), 'a published summary can be corrected');

select pg_temp.sign_in('{}');
select results_eq(
  'select id, heard, done from public.published_changes()',
  $$ values
    (pg_temp.id(2), 'More light and quiet', 'New lamps'),
    (pg_temp.id(1), 'Rooms are noisy', 'New doors since May') $$,
  'Staff read what is published, newest first, and a correction keeps its place'
);

select pg_temp.sign_in('{care_admin}');
select throws_ok(format('select public.delete_change(%L)', pg_temp.id(1)), 'P0002', null, 'a published summary cannot be deleted');
select lives_ok(pg_temp.save(1, 'Rooms are noisy', 'New doors', false, false), 'a published summary can be taken down');
select results_eq(
  'select id, published from public.list_changes()',
  $$ values (pg_temp.id(1), false), (pg_temp.id(2), true) $$,
  'admins see drafts first, then what is published'
);
select lives_ok(format('select public.delete_change(%L)', pg_temp.id(1)), 'a draft can be deleted');
select results_eq('select id from public.list_changes()', $$ values (pg_temp.id(2)) $$, 'only that draft is gone');

select * from finish();
rollback;
