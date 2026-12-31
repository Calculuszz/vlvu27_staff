-- Tells someone that their partner is writing a message, while the chat is open.
-- Nothing of it is kept, and it does not say what is being written.

-- All or nothing: the Supabase CLI does not wrap a file in a transaction.
begin;

-- The channel is not the one for new messages, where only the database speaks.
-- Closed together with the chat: when the pair ends or one of them leaves.
create function private.can_type(topic text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.my_staff_id() is not null and exists (
    select from private.pair_members m
    where 'typing:' || m.pair_id = can_type.topic
      and m.staff_id = private.my_staff_id()
      and m.active
      and not exists (
        select from private.pair_members other
        join private.staff s on s.id = other.staff_id
        where other.pair_id = m.pair_id and not s.active
      )
  );
$$;
revoke execute on function private.can_type(text) from public;
grant execute on function private.can_type(text) to authenticated;

create policy "The two of a pair hear that the other one is typing"
  on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select private.can_type(realtime.topic())));

create policy "The two of a pair say that they are typing"
  on realtime.messages for insert to authenticated
  with check (extension = 'broadcast' and (select private.can_type(realtime.topic())));

commit;
