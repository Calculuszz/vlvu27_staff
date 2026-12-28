-- C6, C12: "You Said, We Did". Mental Health admins sum up what Staff said and
-- what changed, and Staff read the summaries that are published.

-- Nothing here points to an anonymous message, so a summary cannot lead back to
-- one, and it stays when the messages are deleted.
create table public.changes (
  id uuid primary key,
  heard text not null,
  done text not null,
  created_at timestamptz not null default now(),
  -- Empty while it is a draft.
  published_at timestamptz
);
-- No policies: only the functions below read or write it.
alter table public.changes enable row level security;
revoke all on public.changes from anon, authenticated;

-- True when the summary has 30 characters in a row, not counting spaces, from
-- something Staff typed, or the whole of a shorter text of at least 20. Wording
-- like that could show who wrote it. Covers anonymous messages and their
-- headings, what people type in a Mood Check, the details of requests to HR and
-- thank-you messages.
create function private.copies_staff_text(summary text)
returns boolean
language sql
stable
set search_path = ''
as $$
  with typed (body) as (
    select f.message from public.feedback f
    union all
    select f.topic from public.feedback f
    union all
    select r.answers ->> (question ->> 'id' || suffix)
    from public.survey_responses r
    join public.surveys s on s.id = r.survey_id
    cross join lateral jsonb_array_elements(s.questions) as list (question)
    -- A short text is the answer itself. "อื่น ๆ" keeps its text next to it.
    cross join lateral (
      select case question ->> 'type' when 'text' then '' else ':other' end
    ) as kept (suffix)
    union all
    select r.details from public.support_requests r
    union all
    select t.message from public.thanks t
  ),
  message as materialized (
    select regexp_replace(lower(t.body), '\s+', '', 'g') as body
    from typed t
    where t.body is not null
  )
  select exists (
    select
    from message m
    cross join lateral generate_series(1, greatest(char_length(m.body) - 29, 1)) as start (at)
    where char_length(m.body) >= 20
      and strpos(regexp_replace(lower(summary), '\s+', '', 'g'), substr(m.body, start.at, 30)) > 0
  );
$$;
revoke execute on function private.copies_staff_text(text) from public;

-- Drafts first, then what Staff see, newest first.
create function public.list_changes()
returns table (id uuid, heard text, done text, published boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  return query
    select c.id, c.heard, c.done, c.published_at is not null
    from public.changes c
    order by c.published_at desc nulls first, c.created_at desc, c.id;
end;
$$;

-- What Staff read.
create function public.published_changes()
returns table (id uuid, heard text, done text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.heard, c.done
  from public.changes c
  where c.published_at is not null
  order by c.published_at desc, c.id;
$$;

-- Adds or changes a summary. Without publish it becomes a draft, which also
-- takes down one that Staff could see.
create function public.save_change(
  change_id uuid,
  heard text,
  done text,
  publish boolean,
  -- The admin has checked that nothing in it tells who somebody is.
  confirmed boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_heard text := btrim(coalesce(save_change.heard, ''), E' \t\r\n');
  new_done text := btrim(coalesce(save_change.done, ''), E' \t\r\n');
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  -- Checked here and not by the table, because Postgres logs the whole row when
  -- a table constraint refuses it.
  if change_id is null
    or publish is null
    or char_length(new_heard) > 500
    or char_length(new_done) > 500
    or (new_heard = '' and new_done = '')
    or (publish and (new_heard = '' or new_done = '' or confirmed is not true)) then
    raise exception 'Invalid summary' using errcode = '22023';
  end if;

  if publish and (private.copies_staff_text(new_heard) or private.copies_staff_text(new_done)) then
    raise exception 'Copied from something Staff typed' using errcode = '23514';
  end if;

  insert into public.changes as c (id, heard, done, published_at)
  values (change_id, new_heard, new_done, case when publish then now() end)
  on conflict (id) do update
  set heard = excluded.heard,
    done = excluded.done,
    published_at = case when publish then coalesce(c.published_at, now()) end;
end;
$$;

-- Only drafts, so nothing Staff can see disappears for good by mistake.
create function public.delete_change(change_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  delete from public.changes c where c.id = change_id and c.published_at is null;
  if not found then
    raise exception 'Draft not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.list_changes() from public, anon;
revoke execute on function public.published_changes() from public, anon;
revoke execute on function public.save_change(uuid, text, text, boolean, boolean) from public, anon;
revoke execute on function public.delete_change(uuid) from public, anon;
grant execute on function public.list_changes() to authenticated;
grant execute on function public.published_changes() to authenticated;
grant execute on function public.save_change(uuid, text, text, boolean, boolean) to authenticated;
grant execute on function public.delete_change(uuid) to authenticated;
