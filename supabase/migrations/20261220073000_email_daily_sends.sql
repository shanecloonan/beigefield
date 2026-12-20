-- ============================================================================
-- /email — per-provider daily send counts (UTC day)
-- ============================================================================
--
-- Hard safety caps stay one below each free-tier daily limit:
--   Brevo 299/day (free tier 300), Mailjet 199/day (free tier 200),
--   Resend 99/day (free tier 100).
-- Writes: service_role only. RLS enabled; anon/authenticated have no privileges.
-- Idempotent — safe to re-apply (IF NOT EXISTS).
-- ============================================================================

create table if not exists public.email_daily_sends (
  day         date not null,
  provider    text not null
              check (provider in ('brevo', 'mailjet', 'resend')),
  sent_count  integer not null default 0
              check (sent_count >= 0),
  updated_at  timestamptz not null default now(),
  primary key (day, provider)
);

comment on table public.email_daily_sends is
  'UTC-day send counts for /email. Caps stay one below Brevo 300/day, Mailjet 200/day, and Resend 100/day.';

alter table public.email_daily_sends enable row level security;

revoke all on public.email_daily_sends from anon, authenticated;
grant select, insert, update on public.email_daily_sends to service_role;

-- Atomically take one slot when the provider is still under its safe cap.
-- Returns the new count, or null when the cap is already reached.
create or replace function public.email_reserve_daily_send(
  p_provider text,
  p_day date,
  p_cap integer
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_count integer;
begin
  if p_provider not in ('brevo', 'mailjet', 'resend') then
    raise exception 'unknown email provider';
  end if;
  if p_cap is null or p_cap < 1 then
    raise exception 'invalid email cap';
  end if;

  insert into public.email_daily_sends (day, provider, sent_count)
  values (p_day, p_provider, 0)
  on conflict (day, provider) do nothing;

  update public.email_daily_sends
  set sent_count = sent_count + 1,
      updated_at = now()
  where day = p_day
    and provider = p_provider
    and sent_count < p_cap
  returning sent_count into new_count;

  return new_count;
end;
$$;

-- Put a reserved slot back when the provider never accepted the message.
create or replace function public.email_release_daily_send(
  p_provider text,
  p_day date
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_count integer;
begin
  update public.email_daily_sends
  set sent_count = greatest(sent_count - 1, 0),
      updated_at = now()
  where day = p_day
    and provider = p_provider
  returning sent_count into new_count;

  return coalesce(new_count, 0);
end;
$$;

-- Pin a provider at its safe cap after the provider itself reports quota exhaustion.
create or replace function public.email_exhaust_daily_send(
  p_provider text,
  p_day date,
  p_cap integer
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_count integer;
begin
  if p_provider not in ('brevo', 'mailjet', 'resend') then
    raise exception 'unknown email provider';
  end if;

  insert into public.email_daily_sends (day, provider, sent_count)
  values (p_day, p_provider, p_cap)
  on conflict (day, provider) do update
    set sent_count = greatest(public.email_daily_sends.sent_count, excluded.sent_count),
        updated_at = now()
  returning sent_count into new_count;

  return new_count;
end;
$$;

revoke all on function public.email_reserve_daily_send(text, date, integer) from public, anon, authenticated;
revoke all on function public.email_release_daily_send(text, date) from public, anon, authenticated;
revoke all on function public.email_exhaust_daily_send(text, date, integer) from public, anon, authenticated;

grant execute on function public.email_reserve_daily_send(text, date, integer) to service_role;
grant execute on function public.email_release_daily_send(text, date) to service_role;
grant execute on function public.email_exhaust_daily_send(text, date, integer) to service_role;
