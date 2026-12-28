-- C2: picking "อื่น ๆ" in a choice question lets people type what they mean.
-- The text is kept with the answers as {"<question id>:other": "..."}.

-- An option that starts with "อื่น" asks for more. Mirrors isOther in
-- src/lib/surveys/answers.ts.
create function private.is_other_option(option jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select option ->> 'label' ~ '^\s*อื่น';
$$;
revoke execute on function private.is_other_option(jsonb) from public;

-- Unchanged from 20261228160000_mood_check.sql, except for the ":other" text.
create or replace function private.valid_survey_answers(questions jsonb, answers jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  question jsonb;
  answer jsonb;
  option_ids jsonb;
  other jsonb;
  answered integer := 0;
begin
  if jsonb_typeof(answers) is distinct from 'object' then
    return false;
  end if;

  for question in select value from jsonb_array_elements(questions) loop
    answer := answers -> (question ->> 'id');
    if answer is null then
      if (question -> 'required')::boolean then
        return false;
      end if;
      continue;
    end if;
    answered := answered + 1;

    if question ->> 'type' = 'score' then
      if jsonb_typeof(answer) <> 'number'
        or answer::text !~ '^([1-9]|10)$'
        or answer::text::integer > (question ->> 'max')::integer then
        return false;
      end if;
    elsif question ->> 'type' = 'text' then
      if jsonb_typeof(answer) <> 'string'
        or char_length(btrim(answer #>> '{}')) not between 1 and 500 then
        return false;
      end if;
    else
      select jsonb_agg(value -> 'id') into option_ids
      from jsonb_array_elements(question -> 'options');

      if coalesce((question -> 'multiple')::boolean, false) then
        if jsonb_typeof(answer) <> 'array' then
          return false;
        end if;
        if jsonb_array_length(answer) = 0
          or not option_ids @> answer
          or (select count(distinct value) from jsonb_array_elements(answer))
            <> jsonb_array_length(answer) then
          return false;
        end if;
      elsif jsonb_typeof(answer) <> 'string' or not option_ids @> answer then
        return false;
      end if;

      other := answers -> (question ->> 'id' || ':other');
      if other is not null then
        if question ->> 'type' <> 'choice'
          or not exists (
            select from jsonb_array_elements(question -> 'options') as list (option)
            where answer ? (option ->> 'id') and private.is_other_option(option)
          )
          or jsonb_typeof(other) <> 'string'
          or char_length(btrim(other #>> '{}')) not between 1 and 100 then
          return false;
        end if;
        answered := answered + 1;
      end if;
    end if;
  end loop;

  -- Anything left over does not belong to a question.
  return answered = (select count(*) from jsonb_object_keys(answers));
end;
$$;

-- Unchanged from 20261228190000_mood_check_departments.sql, except that a choice
-- also gets "texts" when people typed something. As with short texts, a
-- department leaves them out, because they could give away who wrote them.
create or replace function private.question_tally(survey_id uuid, question jsonb, department text default null)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with given as (
    select
      r.answers -> (question ->> 'id') as answer,
      btrim(r.answers ->> (question ->> 'id' || ':other')) as other
    from public.survey_responses r
    where r.survey_id = question_tally.survey_id
      and r.answers ? (question ->> 'id')
      and (question_tally.department is null or r.department = question_tally.department)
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
    ) || (
      select case
        when count(other) > 0 and question_tally.department is null
          then jsonb_build_object('texts', jsonb_agg(other order by other) filter (where other is not null))
        else '{}'
      end
      from given
    )
  end;
$$;
