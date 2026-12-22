-- ============================================================================
-- /email — add Resend slots 6–8 daily counters
-- ============================================================================
--
-- Each Resend account stays at 99/day (free tier 100). Provider IDs:
--   resend, resend2, resend3, resend4, resend5, resend6, resend7, resend8.
-- Writes: service_role only. Idempotent — safe to re-apply.
-- ============================================================================

alter table public.email_daily_sends
  drop constraint if exists email_daily_sends_provider_check;

alter table public.email_daily_sends
  add constraint email_daily_sends_provider_check
  check (provider in (
    'brevo',
    'mailjet',
    'resend',
    'resend2',
    'resend3',
    'resend4',
    'resend5',
    'resend6',
    'resend7',
    'resend8',
    'mailtrap',
    'mailgun',
    'maileroo',
    'elasticemail'
  ));

comment on table public.email_daily_sends is
  'UTC-day send counts for /email. Caps stay one below each free-tier daily limit. Each Resend slot is 99/day.';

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
  if p_provider not in (
    'brevo',
    'mailjet',
    'resend',
    'resend2',
    'resend3',
    'resend4',
    'resend5',
    'resend6',
    'resend7',
    'resend8',
    'mailtrap',
    'mailgun',
    'maileroo',
    'elasticemail'
  ) then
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
  if p_provider not in (
    'brevo',
    'mailjet',
    'resend',
    'resend2',
    'resend3',
    'resend4',
    'resend5',
    'resend6',
    'resend7',
    'resend8',
    'mailtrap',
    'mailgun',
    'maileroo',
    'elasticemail'
  ) then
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
revoke all on function public.email_exhaust_daily_send(text, date, integer) from public, anon, authenticated;

grant execute on function public.email_reserve_daily_send(text, date, integer) to service_role;
grant execute on function public.email_exhaust_daily_send(text, date, integer) to service_role;
