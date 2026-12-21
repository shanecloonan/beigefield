-- ============================================================================
-- /email — opt-in recipient list with per-address send counts
-- ============================================================================
--
-- Spreadsheet uploads insert new addresses and leave existing send_count /
-- last_sent_at unchanged. Burst sends claim the 40 lowest send_count rows
-- (then last_sent_at NULLS FIRST, created_at, id) so the full list is mailed
-- once before anyone is mailed twice.
-- Writes: service_role only. RLS enabled; anon/authenticated have no privileges.
-- Idempotent — safe to re-apply (IF NOT EXISTS / CREATE OR REPLACE).
-- ============================================================================

create table if not exists public.email_recipients (
  id            bigint generated always as identity primary key,
  email         text not null,
  send_count    integer not null default 0
                check (send_count >= 0),
  last_sent_at  timestamptz,
  claimed_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint email_recipients_email_key unique (email),
  constraint email_recipients_email_format check (
    email = lower(email)
    and char_length(email) <= 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  )
);

create index if not exists email_recipients_burst_order_idx
  on public.email_recipients (
    send_count,
    last_sent_at asc nulls first,
    created_at,
    id
  );

comment on table public.email_recipients is
  'Opt-in /email recipient list. Burst sends pick lowest send_count first so the full list is mailed once before anyone is mailed twice.';

comment on column public.email_recipients.send_count is
  'How many burst emails this address has been sent. Uploads never reset this.';

comment on column public.email_recipients.last_sent_at is
  'When this address last received a burst email.';

comment on column public.email_recipients.claimed_at is
  'Set while a burst is in flight so two bursts cannot pick the same address.';

alter table public.email_recipients enable row level security;

revoke all on public.email_recipients from anon, authenticated;
grant select, insert, update on public.email_recipients to service_role;
grant usage, select on sequence public.email_recipients_id_seq to service_role;

-- Insert new addresses. Existing rows keep send_count and last_sent_at.
create or replace function public.email_upsert_recipients(p_emails text[])
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  cleaned text[];
  parsed_count integer;
  existing_count integer;
  added_count integer;
  total_count integer;
  min_count integer;
  sent_in_round integer;
begin
  select coalesce(array_agg(email order by email), '{}')
    into cleaned
  from (
    select distinct lower(btrim(value)) as email
    from unnest(coalesce(p_emails, '{}')) as value
    where value is not null
      and btrim(value) <> ''
      and char_length(btrim(value)) <= 254
      and lower(btrim(value)) ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ) as normalized;

  parsed_count := coalesce(array_length(cleaned, 1), 0);

  select count(*)::integer
    into existing_count
  from public.email_recipients
  where email = any (cleaned);

  insert into public.email_recipients (email)
  select unnest(cleaned)
  on conflict (email) do nothing;

  get diagnostics added_count = row_count;

  select count(*)::integer,
         coalesce(min(send_count), 0)
    into total_count, min_count
  from public.email_recipients;

  select count(*)::integer
    into sent_in_round
  from public.email_recipients
  where send_count > min_count;

  return jsonb_build_object(
    'parsed', parsed_count,
    'added', added_count,
    'alreadyExisting', existing_count,
    'total', total_count,
    'minSendCount', min_count,
    'currentRound', case when total_count = 0 then 0 else min_count + 1 end,
    'sentInCurrentRound', sent_in_round
  );
end;
$$;

create or replace function public.email_recipient_stats()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  total_count integer;
  min_count integer;
  sent_in_round integer;
begin
  select count(*)::integer,
         coalesce(min(send_count), 0)
    into total_count, min_count
  from public.email_recipients;

  select count(*)::integer
    into sent_in_round
  from public.email_recipients
  where send_count > min_count;

  return jsonb_build_object(
    'total', total_count,
    'minSendCount', min_count,
    'currentRound', case when total_count = 0 then 0 else min_count + 1 end,
    'sentInCurrentRound', sent_in_round
  );
end;
$$;

-- Claim up to 40 recipients for one burst. Returns no rows when the list
-- has fewer than 40 addresses, so the caller can show a clear message.
create or replace function public.email_claim_burst_recipients(p_limit integer default 40)
returns table (id bigint, email text)
language plpgsql
security invoker
set search_path = public
as $$
declare
  total_count integer;
  claimed_ids bigint[];
begin
  if p_limit is null or p_limit < 1 then
    raise exception 'invalid burst size';
  end if;

  -- Release claims left behind by a crashed burst.
  update public.email_recipients
  set claimed_at = null,
      updated_at = now()
  where claimed_at is not null
    and claimed_at < now() - interval '15 minutes';

  select count(*)::integer into total_count from public.email_recipients;
  if total_count < p_limit then
    return;
  end if;

  with picked as (
    select r.id
    from public.email_recipients r
    where r.claimed_at is null
    order by r.send_count asc,
             r.last_sent_at asc nulls first,
             r.created_at asc,
             r.id asc
    limit p_limit
    for update skip locked
  ),
  claimed as (
    update public.email_recipients r
    set claimed_at = now(),
        updated_at = now()
    from picked
    where r.id = picked.id
    returning r.id
  )
  select coalesce(array_agg(claimed.id), '{}')
    into claimed_ids
  from claimed;

  if coalesce(array_length(claimed_ids, 1), 0) < p_limit then
    update public.email_recipients
    set claimed_at = null,
        updated_at = now()
    where id = any (claimed_ids);
    return;
  end if;

  return query
  select r.id, r.email
  from public.email_recipients r
  where r.id = any (claimed_ids)
  order by r.send_count asc,
           r.last_sent_at asc nulls first,
           r.created_at asc,
           r.id asc;
end;
$$;

create or replace function public.email_mark_recipient_sent(p_email text)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_count integer;
  normalized text;
begin
  normalized := lower(btrim(coalesce(p_email, '')));
  if normalized = '' then
    raise exception 'invalid recipient';
  end if;

  update public.email_recipients
  set send_count = send_count + 1,
      last_sent_at = now(),
      claimed_at = null,
      updated_at = now()
  where email = normalized
  returning send_count into new_count;

  return new_count;
end;
$$;

create or replace function public.email_release_recipient_claim(p_email text)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  normalized text;
begin
  normalized := lower(btrim(coalesce(p_email, '')));
  if normalized = '' then
    return;
  end if;

  update public.email_recipients
  set claimed_at = null,
      updated_at = now()
  where email = normalized;
end;
$$;

revoke all on function public.email_upsert_recipients(text[]) from public, anon, authenticated;
revoke all on function public.email_recipient_stats() from public, anon, authenticated;
revoke all on function public.email_claim_burst_recipients(integer) from public, anon, authenticated;
revoke all on function public.email_mark_recipient_sent(text) from public, anon, authenticated;
revoke all on function public.email_release_recipient_claim(text) from public, anon, authenticated;

grant execute on function public.email_upsert_recipients(text[]) to service_role;
grant execute on function public.email_recipient_stats() to service_role;
grant execute on function public.email_claim_burst_recipients(integer) to service_role;
grant execute on function public.email_mark_recipient_sent(text) to service_role;
grant execute on function public.email_release_recipient_claim(text) to service_role;
