-- Signing in links an account to a person on the Staff list, and every check of
-- who someone is or what they may do now reads that list instead of app_metadata.

begin;

-- Student emails are <student ID>@student.chula.ac.th. If HR says otherwise,
-- only this function has to change.
create function private.student_id_of(email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(split_part(lower(email), '@', 1), '')
  where split_part(lower(email), '@', 2) = 'student.chula.ac.th';
$$;
revoke execute on function private.student_id_of(text) from public;

-- Links the signed-in account to its person on the list, and says whether that
-- person may come in. The email comes from Google by way of auth.identities,
-- never from the caller. Accounts made in another way have no proven email.
create function public.claim_staff()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  my_email text;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if exists (select from private.staff s where s.user_id = auth.uid()) then
    return private.my_staff_id() is not null;
  end if;

  select lower(i.identity_data ->> 'email') into my_email
  from auth.identities i
  where i.user_id = auth.uid()
    and i.provider = 'google'
    and (i.identity_data ->> 'email_verified')::boolean
  order by i.last_sign_in_at desc nulls last
  limit 1;

  -- Someone else's row stays theirs, even with the right email.
  update private.staff s set user_id = auth.uid()
  where s.user_id is null
    and s.active
    and case
      when private.student_id_of(my_email) is not null then s.student_id = private.student_id_of(my_email)
      else s.email = my_email
    end;
  return found;
end;
$$;

-- Whether the person who is signed in has a role, and has not been turned off.
create function private.has_role(wanted text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select from private.staff_roles r
    where r.staff_id = private.my_staff_id() and r.role = wanted
  );
$$;
revoke execute on function private.has_role(text) from public;

revoke execute on function public.claim_staff() from public, anon;
grant execute on function public.claim_staff() to authenticated;

-- What Mental Health reads. Runs as the owner now, because a storage policy
-- calls it as the person who is signed in.
create or replace function private.is_care_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('care_admin');
$$;

create or replace function private.my_department()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(d.part_of, d.name)
  from private.staff s
  join private.departments d on d.name = s.department
  where s.id = private.my_staff_id();
$$;

create or replace function private.staff_people()
returns table (id uuid, name text, department text)
language sql
stable
security definer
set search_path = ''
as $$
  select s.user_id, s.nickname, s.department
  from private.staff s
  where s.active and s.user_id is not null and s.nickname is not null;
$$;

-- The functions below let in anyone with an account. Each now asks for an active
-- person on the list. Nothing else in them changes, so they are not repeated here.
do $do$
declare
  old_check constant text := 'if auth.uid() is null then';
  target regprocedure;
begin
  foreach target in array array[
    'public.ask_data_question(uuid, text)',
    'public.cancel_support_request()',
    'public.current_survey()',
    'public.feedback_pass()',
    'public.my_sent_thanks()',
    'public.my_support_request()',
    'public.my_thanks()',
    'public.report_thanks(uuid, text)',
    'public.request_support(text, text, text, text)',
    'public.submit_survey(uuid, jsonb)',
    'public.survey_reminder_shown(uuid)',
    'public.take_back_thanks(uuid)',
    'public.thanks_people()'
  ]::regprocedure[] loop
    if position(old_check in pg_get_functiondef(target)) = 0 then
      raise exception '% does not have the check to replace', target;
    end if;
    execute replace(pg_get_functiondef(target), old_check, 'if private.my_staff_id() is null then');
  end loop;
end;
$do$;

create or replace function private.support_duty()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select h.duty from private.support_handlers h
  where h.user_id = auth.uid() and private.my_staff_id() is not null;
$$;

create or replace function private.deletion_duty()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select k.duty from private.data_keepers k
  where k.user_id = auth.uid() and private.my_staff_id() is not null;
$$;

-- Someone who was turned off can no longer answer, so they do not count.
create or replace function public.support_is_ready()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.my_staff_id() is not null and count(*) = 2
  from private.support_handlers h
  join private.staff s on s.user_id = h.user_id and s.active;
$$;

create or replace function public.published_changes()
returns table (id uuid, heard text, done text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.heard, c.done
  from public.changes c
  where c.published_at is not null and private.my_staff_id() is not null
  order by c.published_at desc, c.id;
$$;

create or replace function public.my_data_questions()
returns table (id uuid, question text, asked_on date, answer text, answered_on date)
language sql
stable
security definer
set search_path = ''
as $$
  select q.id, q.question, q.asked_on, q.answer, q.answered_on
  from public.data_questions q
  where q.user_id = auth.uid() and private.my_staff_id() is not null
  order by q.asked_on desc, q.number desc;
$$;

create or replace function public.thanks_picture(thanks_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select encode(t.picture, 'base64')
  from public.thanks t
  where t.id = thanks_picture.thanks_id
    and private.my_staff_id() is not null
    and (
      (t.sender_id = auth.uid() and not t.withdrawn)
      or (t.recipient_id = auth.uid() and not t.withdrawn
        and (t.report_reason is null or t.review is not distinct from 'cleared'))
      or (t.report_reason is not null and private.is_care_admin())
    );
$$;

commit;
