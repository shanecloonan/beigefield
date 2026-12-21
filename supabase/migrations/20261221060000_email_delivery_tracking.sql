-- ============================================================================
-- /email — Resend delivery, bounce, and complaint tracking
-- ============================================================================
--
-- Adds post-send delivery fields to public.email_send_logs, a unique partial
-- index on resend_id, delivery-aware search, and a service_role upsert used by
-- /api/email/sync-delivery and /api/email/webhook.
--
-- Idempotent — safe to re-apply (IF NOT EXISTS / CREATE OR REPLACE / DROP IF EXISTS).
-- ============================================================================

alter table public.email_send_logs
  add column if not exists delivery_status text;

alter table public.email_send_logs
  add column if not exists delivery_updated_at timestamptz;

alter table public.email_send_logs
  add column if not exists delivery_metadata jsonb;

comment on column public.email_send_logs.delivery_status is
  'Latest Resend delivery event: sent, delivered, bounced, complained, delivery_delayed, opened, clicked, suppressed, or similar.';

comment on column public.email_send_logs.delivery_updated_at is
  'UTC timestamp of the latest delivery event applied to this row.';

comment on column public.email_send_logs.delivery_metadata is
  'Raw Resend list/webhook fields for the latest delivery event.';

create index if not exists email_send_logs_delivery_status_idx
  on public.email_send_logs (delivery_status);

create index if not exists email_send_logs_delivery_status_sent_at_idx
  on public.email_send_logs (delivery_status, sent_at desc, id desc);

-- Unique resend_id so webhook/sync upserts are idempotent. Failed sends keep a
-- null resend_id and are excluded from the unique constraint.
create unique index if not exists email_send_logs_resend_id_uidx
  on public.email_send_logs (resend_id)
  where resend_id is not null;

grant select, insert, update on public.email_send_logs to service_role;

create or replace function public.email_delivery_rank(p_status text)
returns integer
language sql
immutable
as $$
  select case lower(btrim(coalesce(p_status, '')))
    when 'clicked' then 50
    when 'opened' then 40
    when 'complained' then 35
    when 'bounced' then 30
    when 'suppressed' then 30
    when 'failed' then 28
    when 'delivered' then 20
    when 'delivery_delayed' then 10
    when 'sent' then 5
    when 'queued' then 4
    when 'scheduled' then 3
    when 'canceled' then 2
    else 0
  end;
$$;

create or replace function public.email_normalize_delivery_status(p_status text)
returns text
language sql
immutable
as $$
  select nullif(lower(btrim(coalesce(p_status, ''))), '');
$$;

drop function if exists public.email_search_send_logs(text, text, text, text, timestamptz, timestamptz, integer, integer);
drop function if exists public.email_search_send_logs(text, text, text, text, timestamptz, timestamptz, integer, integer, text);

create or replace function public.email_search_send_logs(
  p_email text default null,
  p_query text default null,
  p_status text default 'all',
  p_mode text default 'all',
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 25,
  p_offset integer default 0,
  p_delivery_status text default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  email_filter text;
  query_filter text;
  status_filter text;
  mode_filter text;
  delivery_filter text;
  page_limit integer;
  page_offset integer;
  total_count integer;
  rows jsonb;
  summary jsonb;
begin
  email_filter := nullif(lower(btrim(coalesce(p_email, ''))), '');
  query_filter := nullif(btrim(coalesce(p_query, '')), '');
  status_filter := lower(btrim(coalesce(p_status, 'all')));
  mode_filter := lower(btrim(coalesce(p_mode, 'all')));
  delivery_filter := public.email_normalize_delivery_status(p_delivery_status);
  page_limit := least(greatest(coalesce(p_limit, 25), 1), 100);
  page_offset := greatest(coalesce(p_offset, 0), 0);

  if status_filter not in ('all', 'sent', 'failed') then
    status_filter := 'all';
  end if;
  if mode_filter not in ('all', 'single', 'burst') then
    mode_filter := 'all';
  end if;
  if delivery_filter is not null
     and delivery_filter not in (
       'all',
       'delivered',
       'bounced',
       'complained',
       'delivery_delayed',
       'opened',
       'clicked',
       'sent',
       'suppressed',
       'pending'
     ) then
    delivery_filter := null;
  end if;
  if delivery_filter = 'all' then
    delivery_filter := null;
  end if;

  -- KPI summary uses the same recipient/content/status/mode/date filters, but
  -- ignores the delivery pill so counters stay live while a pill is selected.
  select jsonb_build_object(
    'total', count(*)::integer,
    'sent', count(*) filter (where l.status = 'sent')::integer,
    'failed', count(*) filter (where l.status = 'failed')::integer,
    'delivered', count(*) filter (where l.delivery_status = 'delivered')::integer,
    'bounced', count(*) filter (where l.delivery_status = 'bounced')::integer,
    'complained', count(*) filter (where l.delivery_status = 'complained')::integer,
    'delivery_delayed', count(*) filter (where l.delivery_status = 'delivery_delayed')::integer,
    'opened', count(*) filter (where l.delivery_status in ('opened', 'clicked'))::integer,
    'clicked', count(*) filter (where l.delivery_status = 'clicked')::integer,
    'pending', count(*) filter (
      where l.status = 'sent'
        and (l.delivery_status is null or l.delivery_status = 'sent')
    )::integer
  )
    into summary
  from public.email_send_logs l
  where (email_filter is null
         or l.recipient_email = email_filter
         or l.recipient_email like '%' || public.email_like_escape(email_filter) || '%' escape '\')
    and (query_filter is null
         or l.subject ilike '%' || public.email_like_escape(query_filter) || '%' escape '\'
         or l.body ilike '%' || public.email_like_escape(query_filter) || '%' escape '\')
    and (status_filter = 'all' or l.status = status_filter)
    and (mode_filter = 'all' or l.mode = mode_filter)
    and (p_from is null or l.sent_at >= p_from)
    and (p_to is null or l.sent_at <= p_to);

  select count(*)::integer
    into total_count
  from public.email_send_logs l
  where (email_filter is null
         or l.recipient_email = email_filter
         or l.recipient_email like '%' || public.email_like_escape(email_filter) || '%' escape '\')
    and (query_filter is null
         or l.subject ilike '%' || public.email_like_escape(query_filter) || '%' escape '\'
         or l.body ilike '%' || public.email_like_escape(query_filter) || '%' escape '\')
    and (status_filter = 'all' or l.status = status_filter)
    and (mode_filter = 'all' or l.mode = mode_filter)
    and (p_from is null or l.sent_at >= p_from)
    and (p_to is null or l.sent_at <= p_to)
    and (
      delivery_filter is null
      or (delivery_filter = 'pending'
          and l.status = 'sent'
          and (l.delivery_status is null or l.delivery_status = 'sent'))
      or (delivery_filter <> 'pending' and l.delivery_status = delivery_filter)
    );

  select coalesce(jsonb_agg(item order by item_sent_at desc, item_id desc), '[]'::jsonb)
    into rows
  from (
    select
      l.id as item_id,
      l.sent_at as item_sent_at,
      jsonb_build_object(
        'id', l.id,
        'recipientEmail', l.recipient_email,
        'subject', l.subject,
        'body', l.body,
        'mode', l.mode,
        'status', l.status,
        'resendId', l.resend_id,
        'errorMessage', l.error_message,
        'sentAt', l.sent_at,
        'deliveryStatus', l.delivery_status,
        'deliveryUpdatedAt', l.delivery_updated_at
      ) as item
    from public.email_send_logs l
    where (email_filter is null
           or l.recipient_email = email_filter
           or l.recipient_email like '%' || public.email_like_escape(email_filter) || '%' escape '\')
      and (query_filter is null
           or l.subject ilike '%' || public.email_like_escape(query_filter) || '%' escape '\'
           or l.body ilike '%' || public.email_like_escape(query_filter) || '%' escape '\')
      and (status_filter = 'all' or l.status = status_filter)
      and (mode_filter = 'all' or l.mode = mode_filter)
      and (p_from is null or l.sent_at >= p_from)
      and (p_to is null or l.sent_at <= p_to)
      and (
        delivery_filter is null
        or (delivery_filter = 'pending'
            and l.status = 'sent'
            and (l.delivery_status is null or l.delivery_status = 'sent'))
        or (delivery_filter <> 'pending' and l.delivery_status = delivery_filter)
      )
    order by l.sent_at desc, l.id desc
    limit page_limit
    offset page_offset
  ) as page;

  return jsonb_build_object(
    'total', total_count,
    'limit', page_limit,
    'offset', page_offset,
    'rows', rows,
    'summary', coalesce(summary, jsonb_build_object(
      'total', 0,
      'sent', 0,
      'failed', 0,
      'delivered', 0,
      'bounced', 0,
      'complained', 0,
      'delivery_delayed', 0,
      'opened', 0,
      'clicked', 0,
      'pending', 0
    ))
  );
end;
$$;

create or replace function public.email_upsert_delivery_events(p_events jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  event jsonb;
  resend_id text;
  to_email text;
  subject text;
  delivery_status text;
  delivery_updated_at timestamptz;
  created_at timestamptz;
  delivery_metadata jsonb;
  existing_id bigint;
  existing_status text;
  upserted integer := 0;
begin
  if p_events is null or jsonb_typeof(p_events) <> 'array' then
    return 0;
  end if;

  for event in
    select value from jsonb_array_elements(p_events)
  loop
    begin
    resend_id := nullif(btrim(coalesce(event->>'resend_id', '')), '');
    if resend_id is null then
      continue;
    end if;

    to_email := lower(btrim(coalesce(event->>'to_email', '')));
    subject := nullif(btrim(coalesce(event->>'subject', '')), '');
    delivery_status := public.email_normalize_delivery_status(event->>'delivery_status');
    begin
      delivery_updated_at := coalesce(
        nullif(event->>'delivery_updated_at', '')::timestamptz,
        now()
      );
    exception when others then
      delivery_updated_at := now();
    end;
    begin
      created_at := coalesce(
        nullif(event->>'created_at', '')::timestamptz,
        delivery_updated_at,
        now()
      );
    exception when others then
      created_at := delivery_updated_at;
    end;
    delivery_metadata := case
      when event ? 'delivery_metadata' and jsonb_typeof(event->'delivery_metadata') in ('object', 'array')
        then event->'delivery_metadata'
      else event
    end;

    select l.id, l.delivery_status
      into existing_id, existing_status
    from public.email_send_logs l
    where l.resend_id = resend_id
    order by l.id desc
    limit 1;

    if existing_id is not null then
      update public.email_send_logs
      set
        delivery_status = case
          when delivery_status is null then email_send_logs.delivery_status
          when public.email_delivery_rank(delivery_status)
               >= public.email_delivery_rank(email_send_logs.delivery_status)
            then delivery_status
          else email_send_logs.delivery_status
        end,
        delivery_updated_at = case
          when delivery_status is null then email_send_logs.delivery_updated_at
          when public.email_delivery_rank(delivery_status)
               >= public.email_delivery_rank(email_send_logs.delivery_status)
            then delivery_updated_at
          else email_send_logs.delivery_updated_at
        end,
        delivery_metadata = case
          when delivery_status is null then coalesce(email_send_logs.delivery_metadata, delivery_metadata)
          when public.email_delivery_rank(delivery_status)
               >= public.email_delivery_rank(email_send_logs.delivery_status)
            then delivery_metadata
          else email_send_logs.delivery_metadata
        end
      where id = existing_id;
      upserted := upserted + 1;
      continue;
    end if;

    if to_email = ''
       or char_length(to_email) > 254
       or to_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
      continue;
    end if;

    insert into public.email_send_logs (
      recipient_email,
      subject,
      body,
      mode,
      status,
      resend_id,
      sent_at,
      delivery_status,
      delivery_updated_at,
      delivery_metadata
    ) values (
      to_email,
      coalesce(subject, '(no subject)'),
      '(synced from Resend)',
      'single',
      'sent',
      resend_id,
      created_at,
      delivery_status,
      delivery_updated_at,
      delivery_metadata
    );
    upserted := upserted + 1;
    exception when others then
      -- Skip a malformed event so one bad row cannot abort the batch.
      continue;
    end;
  end loop;

  return upserted;
end;
$$;

revoke all on function public.email_delivery_rank(text) from public, anon, authenticated;
revoke all on function public.email_normalize_delivery_status(text) from public, anon, authenticated;
revoke all on function public.email_search_send_logs(text, text, text, text, timestamptz, timestamptz, integer, integer, text) from public, anon, authenticated;
revoke all on function public.email_upsert_delivery_events(jsonb) from public, anon, authenticated;

grant execute on function public.email_delivery_rank(text) to service_role;
grant execute on function public.email_normalize_delivery_status(text) to service_role;
grant execute on function public.email_search_send_logs(text, text, text, text, timestamptz, timestamptz, integer, integer, text) to service_role;
grant execute on function public.email_upsert_delivery_events(jsonb) to service_role;
