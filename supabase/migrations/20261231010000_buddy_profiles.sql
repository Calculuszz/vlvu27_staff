-- What everyone writes about themselves for their pair (B2). The alias stands in
-- for the real name in the chat, the letters and the ranking until the reveal.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- What two aliases have to differ in: not only in capitals, spaces, punctuation
-- or characters that nobody can see.
create function private.alias_key(alias text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(regexp_replace(
    normalize(alias, NFC),
    '[\s!-/:-@\[-`{-~\u200B-\u200F\u2060\uFE0F\uFEFF]', '', 'g'
  ));
$$;
revoke execute on function private.alias_key(text) from public;

-- The favorite foods are in private.staff, because HR can fill those in too.
create table private.buddy_profiles (
  staff_id uuid primary key references private.staff (id) on delete cascade,
  alias text not null,
  -- Empty when not written yet, never ''.
  hint text check (hint <> ''),
  expectation text check (expectation <> ''),
  birthday date,
  -- A JPEG that the browser has drawn again, so without the place it was taken.
  photo bytea,
  updated_at timestamptz not null default now()
);
create unique index buddy_profiles_alias_idx on private.buddy_profiles (private.alias_key(alias));

-- Parts of words that no alias may hold, written as private.alias_key returns
-- them. Add a word here and it counts from then on. Leave out short words that
-- are part of harmless ones.
create table private.blocked_words (
  word text primary key check (word <> '' and word = private.alias_key(word))
);
insert into private.blocked_words (word) values
  ('ควย'), ('เหี้ย'), ('เย็ด'), ('สัส'), ('ไอ้สัตว์'), ('อีสัตว์'), ('อีดอก'), ('ดอกทอง'), ('ส้นตีน'),
  ('พ่อมึง'), ('แม่มึง'), ('แม่ง'), ('ระยำ'), ('จัญไร'), ('เงี่ยน'), ('แตด'), ('หน้าหี'), ('อีตัว'),
  ('fuck'), ('shit'), ('bitch'), ('cunt'), ('nigger'), ('nigga'), ('faggot'), ('whore'), ('slut'), ('porn');

-- No policies on purpose: both tables are reachable only through functions.
alter table private.buddy_profiles enable row level security;
alter table private.blocked_words enable row level security;

-- The alias of anyone, or null for someone who has not chosen one. For functions
-- that show who wrote something. Ask every time, because an alias can change.
create function private.alias_of(staff_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select p.alias from private.buddy_profiles p where p.staff_id = alias_of.staff_id;
$$;
revoke execute on function private.alias_of(uuid) from public;

create function public.my_alias()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select private.alias_of(private.my_staff_id());
$$;

-- No row for someone who has not saved a profile. The photo is in base64.
create function public.my_buddy_profile()
returns table (alias text, hint text, expectation text, birthday date, photo text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.alias, p.hint, p.expectation, p.birthday, encode(p.photo, 'base64')
  from private.buddy_profiles p
  where p.staff_id = private.my_staff_id();
$$;

-- Replaces the whole profile of the signed-in person. The rules are also in
-- src/lib/buddy-profile/schema.ts. Refuses with 22023 what the page should have
-- stopped, 23514 an alias that may not be used, and 23505 one that is taken.
create function public.save_buddy_profile(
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
  me private.staff;
  new_alias text := btrim(regexp_replace(normalize(save_buddy_profile.alias, NFC), '\s+', ' ', 'g'));
  new_key text := private.alias_key(new_alias);
  new_hint text := nullif(btrim(save_buddy_profile.hint), '');
  new_expectation text := nullif(btrim(save_buddy_profile.expectation), '');
  new_photo bytea := decode(save_buddy_profile.photo, 'base64');
begin
  select * into me from private.staff s where s.id = private.my_staff_id();
  if not found then
    raise exception 'Only Staff have a profile' using errcode = '42501';
  end if;

  if new_alias is null
    or char_length(new_alias) not between 2 and 20
    or char_length(new_key) < 2
    or new_alias ~* '://|www\.|\.(com|net|org|io|me|co|th|gg|ly|app|link|site|xyz)\M'
    or char_length(new_hint) > 200
    or char_length(new_expectation) > 300
    or save_buddy_profile.birthday not between '1950-01-01' and private.bangkok_today()
    or octet_length(new_photo) > 400000
    or substring(new_photo from 1 for 3) <> '\xffd8ff'::bytea then
    raise exception 'Invalid profile' using errcode = '22023';
  end if;

  -- The real name would give the reveal away.
  if exists (select from private.blocked_words w where strpos(new_key, w.word) > 0)
    or new_key = private.alias_key(me.nickname)
    or new_key = private.alias_key(me.full_name)
    or new_key in (
      select private.alias_key(part) from regexp_split_to_table(me.full_name, '\s+') part
    ) then
    raise exception 'This alias cannot be used' using errcode = '23514';
  end if;

  insert into private.buddy_profiles as p (staff_id, alias, hint, expectation, birthday, photo)
  values (me.id, new_alias, new_hint, new_expectation, save_buddy_profile.birthday, new_photo)
  on conflict (staff_id) do update set
    alias = excluded.alias,
    hint = excluded.hint,
    expectation = excluded.expectation,
    birthday = excluded.birthday,
    photo = excluded.photo,
    updated_at = now();
end;
$$;

revoke execute on function public.my_alias() from public, anon;
revoke execute on function public.my_buddy_profile() from public, anon;
revoke execute on function public.save_buddy_profile(text, text, text, date, text) from public, anon;
grant execute on function public.my_alias() to authenticated;
grant execute on function public.my_buddy_profile() to authenticated;
grant execute on function public.save_buddy_profile(text, text, text, date, text) to authenticated;

commit;
