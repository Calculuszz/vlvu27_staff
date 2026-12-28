-- C9: Mental Health admins read the anonymous messages, sort them into
-- categories and record how far each one has got. Still nothing about who sent
-- a message, or when (D1).

-- 'new', 'considering' or 'done'. Checked in review_feedback and not by the
-- table, because Postgres logs the whole row when a table constraint refuses it.
alter table public.feedback add column status text not null default 'new';

create function public.list_feedback()
returns table (id uuid, message text, category text, status text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  -- The IDs are random, so this order says nothing about when messages came in.
  return query
    select f.id, f.message, f.category, f.status
    from public.feedback f
    order by array_position(array['new', 'considering', 'done'], f.status), f.id;
end;
$$;

create function public.review_feedback(feedback_id uuid, category text, status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_care_admin() then
    raise exception 'Mental Health admins only' using errcode = '42501';
  end if;

  -- The category may stay empty, as Staff do not have to choose one.
  if review_feedback.category not in ('work', 'people', 'place', 'other')
    or review_feedback.status is null
    or review_feedback.status not in ('new', 'considering', 'done') then
    raise exception 'Invalid review' using errcode = '22023';
  end if;

  update public.feedback f
  set category = review_feedback.category, status = review_feedback.status
  where f.id = review_feedback.feedback_id;

  if not found then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;
end;
$$;

revoke execute on function public.list_feedback() from public, anon;
revoke execute on function public.review_feedback(uuid, text, text) from public, anon;
grant execute on function public.list_feedback() to authenticated;
grant execute on function public.review_feedback(uuid, text, text) to authenticated;
