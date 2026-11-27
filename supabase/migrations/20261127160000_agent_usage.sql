-- Usage limits for the AI agent (backend step 3), so the OpenAI bill can't run away.
-- Counts messages only: no conversation text is ever stored (the user's choice, 27 Nov), and no internet
-- addresses either, only a scrambled copy (hash) of each visitor's address that changes every day.
-- Private: only our Supabase function (service_role) can use it.

create table public.agent_usage (
  id bigint generated always as identity primary key,
  visitor text not null,  -- scrambled visitor address (changes daily), never the real address
  created_at timestamptz not null default now()
);
create index agent_usage_visitor_time_idx on public.agent_usage (visitor, created_at);
create index agent_usage_time_idx on public.agent_usage (created_at);

alter table public.agent_usage enable row level security;
revoke all on public.agent_usage from anon, authenticated;

-- Counts one AI message for a visitor, but only if both limits allow it:
-- at most p_per_visitor messages per visitor in p_window_minutes, and p_per_day messages in total
-- per Bangladesh day. Gives back 'ok', 'visitor_limit' or 'daily_limit'.
-- Also throws away counts older than 3 days, so the table stays tiny.
create function public.agent_try_use(p_visitor text, p_per_visitor int, p_window_minutes int, p_per_day int)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_day_start timestamptz := date_trunc('day', now() at time zone 'Asia/Dhaka') at time zone 'Asia/Dhaka';
begin
  perform pg_advisory_xact_lock(hashtext('agent_usage'));
  if (select count(*) from public.agent_usage where created_at >= v_day_start) >= p_per_day then
    return 'daily_limit';
  end if;
  if (select count(*) from public.agent_usage
      where visitor = p_visitor and created_at > now() - make_interval(mins => p_window_minutes)) >= p_per_visitor then
    return 'visitor_limit';
  end if;
  insert into public.agent_usage (visitor) values (p_visitor);
  delete from public.agent_usage where created_at < now() - interval '3 days';
  return 'ok';
end
$$;

revoke execute on function public.agent_try_use(text, int, int, int) from public, anon, authenticated;
grant execute on function public.agent_try_use(text, int, int, int) to service_role;
grant all on public.agent_usage to service_role;
