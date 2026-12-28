-- C8: Mental Health admins see how a closed round was answered, but only once
-- at least 5 people answered it, so nobody can work out who said what.

create function private.results_ready(survey public.surveys)
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.survey_status(survey) = 'closed'
    and (select count(*) from public.survey_responses r where r.survey_id = survey.id) >= 5;
$$;
revoke execute on function private.results_ready(public.surveys) from public;

-- {"answered": 9, "counts": {"<option ID or score>": 4}}, or "texts" in place
-- of "counts" for a short text. Each question is counted on its own and texts
-- are sorted, so nothing shows which answers one person gave together.
create function private.question_tally(survey_id uuid, question jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with given as (
    select r.answers -> (question ->> 'id') as answer
    from public.survey_responses r
    where r.survey_id = question_tally.survey_id and r.answers ? (question ->> 'id')
  )
  select case
    when question ->> 'type' = 'text' then (
      select jsonb_build_object(
        'answered', count(*),
        'texts', coalesce(jsonb_agg(btrim(answer #>> '{}') order by btrim(answer #>> '{}')), '[]')
      )
      from given
    )
    else jsonb_build_object(
      'answered', (select count(*) from given),
      'counts', (
        select coalesce(jsonb_object_agg(picked.key, picked.total), '{}')
        from (
          select choice #>> '{}' as key, count(*) as total
          from given
          cross join lateral jsonb_array_elements(
            case jsonb_typeof(answer) when 'array' then answer else jsonb_build_array(answer) end
          ) as choices (choice)
          group by 1
        ) picked
      )
    )
  end;
$$;
revoke execute on function private.question_tally(uuid, jsonb) from public;

-- Every closed round, newest first. results is null, and the number of answers
-- is left out, when fewer than 5 people answered.
create function public.survey_results()
returns table (
  round integer,
  response_count integer,
  questions jsonb,
  results jsonb
)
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
    select
      s.round,
      case when ready.yes then
        (select count(*)::integer from public.survey_responses r where r.survey_id = s.id)
      end,
      s.questions,
      case when ready.yes then
        (
          select jsonb_object_agg(question ->> 'id', private.question_tally(s.id, question))
          from jsonb_array_elements(s.questions) as list (question)
        )
      end
    from public.surveys s
    cross join lateral (select private.results_ready(s) as yes) ready
    where private.survey_status(s) = 'closed'
    order by s.round desc;
end;
$$;
revoke execute on function public.survey_results() from public, anon;
grant execute on function public.survey_results() to authenticated;

-- Reopening a round after its results were shown would let someone compare
-- them before and after one more answer, and so read that person's answer.
create function private.keep_shown_results()
returns trigger
language plpgsql
-- The caller may not read the answers itself.
security definer
set search_path = ''
as $$
begin
  if private.results_ready(old) then
    raise exception 'The dates are locked once results are shown' using errcode = '55006';
  end if;
  return new;
end;
$$;
revoke execute on function private.keep_shown_results() from public;

create trigger keep_shown_results
before update on public.surveys
for each row
when (
  (old.opens_on, old.closes_on, old.closes_at)
    is distinct from (new.opens_on, new.closes_on, new.closes_at)
)
execute function private.keep_shown_results();
