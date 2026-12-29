-- The secret letters of a pair (B4). Longer than the chat, opened like an
-- envelope, and signed with an alias or a name made up for one letter. The real
-- name waits for the reveal, and then for the sender to have allowed it.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

create table private.letters (
  -- Made up by the sender's browser, so sending again after a lost connection
  -- does not leave the same letter twice.
  id uuid primary key,
  pair_id uuid not null,
  sender_id uuid not null,
  -- A copy, unlike in the chat: a letter keeps the name it was signed with.
  signed_as text not null,
  -- 1 to 3,000 characters. Checked by send_letter and not here, because Postgres
  -- logs the whole row when a table constraint refuses it.
  body text not null,
  -- Whether the sender allows the real name. Counts only after the reveal.
  show_real_name boolean not null default false,
  sent_at timestamptz not null default clock_timestamp(),
  opened_at timestamptz,
  -- Nobody can write in a pair they are not in.
  foreign key (pair_id, sender_id) references private.pair_members (pair_id, staff_id) on delete cascade
);
create index letters_pair_idx on private.letters (pair_id, sent_at desc);

-- No policies on purpose: reachable only through functions.
alter table private.letters enable row level security;

alter table private.message_reports
  add foreign key (letter_id) references private.letters (id) on delete cascade;

-- What someone may call themselves, without the extra spaces. Refuses with 22023
-- what the page should have stopped, and 23514 a name that may not be used. Does
-- not look whether it is someone else's alias.
create function private.checked_name(staff_id uuid, given text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  name text := btrim(regexp_replace(normalize(checked_name.given, NFC), '\s+', ' ', 'g'));
  key text := private.alias_key(name);
begin
  if name is null
    or char_length(name) not between 2 and 20
    or char_length(key) < 2
    or name ~* '://|www\.|\.(com|net|org|io|me|co|th|gg|ly|app|link|site|xyz)\M' then
    raise exception 'Invalid name' using errcode = '22023';
  end if;

  -- The real name would give the reveal away.
  if exists (select from private.blocked_words w where strpos(key, w.word) > 0)
    or exists (
      select from private.staff s
      where s.id = checked_name.staff_id and (
        key = private.alias_key(s.nickname)
        or key = private.alias_key(s.full_name)
        or key in (select private.alias_key(part) from regexp_split_to_table(s.full_name, '\s+') part)
      )
    ) then
    raise exception 'This name cannot be used' using errcode = '23514';
  end if;
  return name;
end;
$$;
revoke execute on function private.checked_name(uuid, text) from public;

-- As before, with the rules for the alias in private.checked_name.
create or replace function public.save_buddy_profile(
  alias text,
  hint text default null,
  expectation text default null,
  birthday date default null,
  photo text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  new_hint text := nullif(btrim(save_buddy_profile.hint), '');
  new_expectation text := nullif(btrim(save_buddy_profile.expectation), '');
  new_photo bytea := decode(save_buddy_profile.photo, 'base64');
begin
  if me is null then
    raise exception 'Only Staff have a profile' using errcode = '42501';
  end if;

  if char_length(new_hint) > 200
    or char_length(new_expectation) > 300
    or save_buddy_profile.birthday not between '1950-01-01' and private.bangkok_today()
    or octet_length(new_photo) > 400000
    or substring(new_photo from 1 for 3) <> '\xffd8ff'::bytea then
    raise exception 'Invalid profile' using errcode = '22023';
  end if;

  insert into private.buddy_profiles as p (staff_id, alias, hint, expectation, birthday, photo)
  values (
    me, private.checked_name(me, save_buddy_profile.alias),
    new_hint, new_expectation, save_buddy_profile.birthday, new_photo
  )
  on conflict (staff_id) do update set
    alias = excluded.alias,
    hint = excluded.hint,
    expectation = excluded.expectation,
    birthday = excluded.birthday,
    photo = excluded.photo,
    updated_at = now();
end;
$$;

-- When the real names open, or null while HR has not said. Not a secret.
create function public.reveal_date()
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select p.reveal_at from private.project p where private.my_staff_id() is not null;
$$;

-- Without signed_as the letter carries the alias. Takes the pair from the page and
-- checks it, for the same reason as send_message. Refuses a name with 22023 or
-- 23514, as private.checked_name does, and with 23505 when it is someone's alias.
create function public.send_letter(
  pair_id uuid,
  letter_id uuid,
  body text,
  signed_as text default null,
  show_real_name boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  given_body text := coalesce(btrim(send_letter.body, E' \t\r\n'), '');
  signature text := private.alias_of(me);
begin
  if me is null or not private.in_pair(send_letter.pair_id) then
    raise exception 'Not in this pair' using errcode = '42501';
  end if;
  if send_letter.letter_id is null or char_length(given_body) not between 1 and 3000 then
    raise exception 'Invalid letter' using errcode = '22023';
  end if;

  -- One at a time in a pair, so nobody gets past the limit. Ending the pair waits
  -- for the same row, so nothing slips in after it.
  perform from private.pairs p where p.id = send_letter.pair_id for update;

  -- Sent again because the answer was lost. Also fine when the pair ended since.
  if exists (
    select from private.letters l
    where l.id = send_letter.letter_id and l.pair_id = send_letter.pair_id and l.sender_id = me
  ) then
    return;
  end if;
  if not private.is_open_pair(send_letter.pair_id) then
    raise exception 'This pair is closed' using errcode = '55000';
  end if;

  if send_letter.signed_as is not null then
    signature := private.checked_name(me, send_letter.signed_as);
    if exists (
      select from private.buddy_profiles b
      where private.alias_key(b.alias) = private.alias_key(signature) and b.staff_id <> me
    ) then
      raise exception 'This is the alias of someone else' using errcode = '23505';
    end if;
  elsif signature is null then
    raise exception 'No alias to sign with' using errcode = '22023';
  end if;

  if (
    select count(*) from private.letters l
    where l.pair_id = send_letter.pair_id and l.sender_id = me
      and (l.sent_at at time zone 'Asia/Bangkok')::date = private.bangkok_today()
  ) >= 5 then
    raise exception 'Too many letters today' using errcode = '54000';
  end if;

  insert into private.letters (id, pair_id, sender_id, signed_as, body, show_real_name)
  values (
    send_letter.letter_id, send_letter.pair_id, me, signature, given_body,
    coalesce(send_letter.show_real_name, false)
  )
  on conflict (id) do nothing;
  if not found then
    raise exception 'Invalid letter' using errcode = '22023';
  end if;
end;
$$;

-- The letters the signed-in person sent or got, newest first, with nothing that
-- may not leave the database yet. is_open is null for one they sent, so the page
-- cannot say whether it was read. status is as in list_messages. The body is null
-- unless shown, and for the one who got the letter until they have opened it.
create function private.letters_for_me()
returns table (
  id uuid,
  pair_id uuid,
  my_role text,
  is_mine boolean,
  signed_as text,
  real_name text,
  sent_at timestamptz,
  is_open boolean,
  status text,
  body text
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.pair_id, me.role, w.is_mine,
    case when w.is_mine or s.status = 'shown' then l.signed_as end,
    case when l.show_real_name and s.status = 'shown' and private.revealed() then (
      select coalesce(p.full_name || ' (' || p.nickname || ')', p.full_name, p.nickname)
      from private.staff p where p.id = l.sender_id
    ) end,
    l.sent_at,
    case when not w.is_mine then l.opened_at is not null end,
    s.status,
    case when s.status = 'shown' and (w.is_mine or l.opened_at is not null) then l.body end
  from private.pair_members me
  join private.letters l on l.pair_id = me.pair_id
  left join private.message_reports r on r.letter_id = l.id
  cross join lateral (select l.sender_id = me.staff_id as is_mine) w
  cross join lateral (
    select case
      when r.review = 'hidden' then 'hidden'
      when r.review is null and r.reporter_id = me.staff_id then 'reported'
      else 'shown'
    end as status
  ) s
  where me.staff_id = private.my_staff_id()
  order by l.sent_at desc, l.id;
$$;
revoke execute on function private.letters_for_me() from public;

-- Every envelope, never what is inside.
create function public.my_letters()
returns table (
  id uuid,
  pair_id uuid,
  my_role text,
  is_mine boolean,
  signed_as text,
  real_name text,
  sent_at timestamptz,
  is_open boolean,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.pair_id, l.my_role, l.is_mine, l.signed_as, l.real_name, l.sent_at, l.is_open, l.status
  from private.letters_for_me() l;
$$;

-- One letter, or no row when it is not the visitor's. Does not open it: a page
-- may be loaded before anyone has pressed anything.
create function public.read_letter(letter_id uuid)
returns table (
  id uuid,
  pair_id uuid,
  my_role text,
  is_mine boolean,
  signed_as text,
  real_name text,
  sent_at timestamptz,
  is_open boolean,
  status text,
  body text
)
language sql
stable
security definer
set search_path = ''
as $$
  select * from private.letters_for_me() l where l.id = read_letter.letter_id;
$$;

-- Only the one who got a letter opens it, and only the first time counts. After
-- that read_letter returns what is inside.
create function public.open_letter(letter_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
begin
  if me is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  update private.letters l set opened_at = coalesce(l.opened_at, clock_timestamp())
  where l.id = open_letter.letter_id and l.sender_id <> me and private.in_pair(l.pair_id);
  if not found then
    raise exception 'Letter not found' using errcode = 'P0002';
  end if;
end;
$$;

-- Like report_message.
create function public.report_letter(letter_id uuid, reason text, details text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.my_staff_id();
  given_details text := nullif(btrim(report_letter.details, E' \t\r\n'), '');
begin
  if me is null then
    raise exception 'Staff only' using errcode = '42501';
  end if;
  if coalesce(report_letter.reason, '') not in ('uncomfortable', 'abusive', 'private', 'other')
    or char_length(given_details) > 300 then
    raise exception 'Invalid report' using errcode = '22023';
  end if;
  if not exists (
    select from private.letters l
    where l.id = report_letter.letter_id and l.sender_id <> me and private.in_pair(l.pair_id)
  ) then
    raise exception 'Letter not found' using errcode = 'P0002';
  end if;

  insert into private.message_reports (letter_id, reporter_id, reason, details)
  values (report_letter.letter_id, me, report_letter.reason, given_details)
  on conflict do nothing;
end;
$$;

-- Now also the letters.
create or replace function private.reports_for_me()
returns table (id uuid, kind text, body text, sender_id uuid, pair_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();

  return query
  select r.id, 'chat', m.body, m.sender_id, m.pair_id
  from private.message_reports r
  join private.messages m on m.id = r.message_id
  where m.sender_id <> private.my_staff_id()
  union all
  select r.id, 'letter', l.body, l.sender_id, l.pair_id
  from private.message_reports r
  join private.letters l on l.id = r.letter_id
  where l.sender_id <> private.my_staff_id();
end;
$$;

-- For a letter with a made-up name, also that name: the alias alone would not
-- match what the one who reported it saw.
create or replace function public.open_report_sender(report_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  sender uuid;
  alias text;
  signature text;
begin
  -- Also here, because Postgres skips reports_for_me() when the ID is null.
  perform private.check_pair_keeper();
  select mine.sender_id into sender
  from private.reports_for_me() mine where mine.id = open_report_sender.report_id;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;

  insert into private.report_views (report_id, viewer_id)
  values (open_report_sender.report_id, private.my_staff_id());

  alias := private.alias_of(sender);
  select l.signed_as into signature
  from private.message_reports r join private.letters l on l.id = r.letter_id
  where r.id = open_report_sender.report_id;
  if signature <> alias then
    return alias || ' (ลงชื่อในจดหมายว่า ' || signature || ')';
  end if;
  return coalesce(alias, signature);
end;
$$;

-- Now also counts the letters.
create or replace function public.pair_impact(pair_id uuid)
returns table (messages integer, letters integer, missions integer, points integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.check_pair_keeper();
  return query
  select (select count(*)::integer from private.messages m where m.pair_id = p.id),
    (select count(*)::integer from private.letters l where l.pair_id = p.id),
    s.missions, s.points
  from private.pairs p
  cross join lateral (
    select count(*)::integer as missions,
      coalesce(sum(pm.points + pm.streak_points), 0)::integer as points
    from private.pair_missions(p.id) pm where pm.done
  ) s
  where p.id = pair_impact.pair_id and p.ended_at is null;
end;
$$;

revoke execute on function public.reveal_date() from public, anon;
revoke execute on function public.send_letter(uuid, uuid, text, text, boolean) from public, anon;
revoke execute on function public.my_letters() from public, anon;
revoke execute on function public.read_letter(uuid) from public, anon;
revoke execute on function public.open_letter(uuid) from public, anon;
revoke execute on function public.report_letter(uuid, text, text) from public, anon;
grant execute on function public.reveal_date() to authenticated;
grant execute on function public.send_letter(uuid, uuid, text, text, boolean) to authenticated;
grant execute on function public.my_letters() to authenticated;
grant execute on function public.read_letter(uuid) to authenticated;
grant execute on function public.open_letter(uuid) to authenticated;
grant execute on function public.report_letter(uuid, text, text) to authenticated;

commit;
