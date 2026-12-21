-- ============================================================================
-- /email — permanent send log for /api/email/send and /api/email/burst
-- ============================================================================
--
-- One row per recipient attempt. recipient_email is stored lowercased.
-- Writes and reads: service_role only. RLS enabled; anon/authenticated have
-- no privileges. Idempotent — safe to re-apply (IF NOT EXISTS / CREATE OR REPLACE).
-- ============================================================================

create extension if not exists pg_trgm;

create table if not exists public.email_send_logs (
  id               bigint generated always as identity primary key,
  recipient_email  text not null,
  subject          text not null,
  body             text not null,
  mode             text not null
                   check (mode in ('single', 'burst')),
  status           text not null
                   check (status in ('sent', 'failed')),
  resend_id        text,
  error_message    text,
  sent_at          timestamptz not null default now(),
  constraint email_send_logs_email_normalized check (
    recipient_email = lower(recipient_email)
    and char_length(recipient_email) <= 254
    and recipient_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  ),
  constraint email_send_logs_subject_present check (char_length(subject) > 0),
  constraint email_send_logs_body_present check (char_length(body) > 0)
);

create index if not exists email_send_logs_sent_at_idx
  on public.email_send_logs (sent_at desc, id desc);

create index if not exists email_send_logs_recipient_sent_at_idx
  on public.email_send_logs (recipient_email, sent_at desc, id desc);

create index if not exists email_send_logs_status_sent_at_idx
  on public.email_send_logs (status, sent_at desc, id desc);

create index if not exists email_send_logs_mode_sent_at_idx
  on public.email_send_logs (mode, sent_at desc, id desc);

create index if not exists email_send_logs_recipient_trgm_idx
  on public.email_send_logs using gin (recipient_email gin_trgm_ops);

create index if not exists email_send_logs_subject_trgm_idx
  on public.email_send_logs using gin (subject gin_trgm_ops);

create index if not exists email_send_logs_body_trgm_idx
  on public.email_send_logs using gin (body gin_trgm_ops);

comment on table public.email_send_logs is
  'Permanent /email send history. One row per recipient attempt from /api/email/send or /api/email/burst.';

comment on column public.email_send_logs.recipient_email is
  'Recipient address, lowercased.';

comment on column public.email_send_logs.body is
  'Exact plain-text message body that was sent.';

comment on column public.email_send_logs.mode is
  'single for /api/email/send, burst for /api/email/burst.';

comment on column public.email_send_logs.resend_id is
  'Provider message id when the send succeeded. Resend returns this as the email id.';

comment on column public.email_send_logs.sent_at is
  'UTC timestamp of the send attempt.';

alter table public.email_send_logs enable row level security;

revoke all on public.email_send_logs from anon, authenticated;
grant select, insert on public.email_send_logs to service_role;
grant usage, select on sequence public.email_send_logs_id_seq to service_role;

create or replace function public.email_like_escape(p_value text)
returns text
language sql
immutable
as $$
  select replace(replace(replace(coalesce(p_value, ''), '\', '\\'), '%', '\%'), '_', '\_');
$$;

create or replace function public.email_insert_send_logs(p_rows jsonb)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  inserted integer := 0;
begin
  insert into public.email_send_logs (
    recipient_email,
    subject,
    body,
    mode,
    status,
    resend_id,
    error_message,
    sent_at
  )
  select
    lower(btrim(row.recipient_email)),
    row.subject,
    row.body,
    row.mode,
    row.status,
    nullif(btrim(coalesce(row.resend_id, '')), ''),
    nullif(btrim(coalesce(row.error_message, '')), ''),
    coalesce(row.sent_at, now())
  from jsonb_to_recordset(coalesce(p_rows, '[]'::jsonb)) as row(
    recipient_email text,
    subject text,
    body text,
    mode text,
    status text,
    resend_id text,
    error_message text,
    sent_at timestamptz
  )
  where row.recipient_email is not null
    and btrim(row.recipient_email) <> ''
    and row.subject is not null
    and char_length(row.subject) > 0
    and row.body is not null
    and char_length(row.body) > 0
    and row.mode in ('single', 'burst')
    and row.status in ('sent', 'failed');

  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

create or replace function public.email_search_send_logs(
  p_email text default null,
  p_query text default null,
  p_status text default 'all',
  p_mode text default 'all',
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_limit integer default 25,
  p_offset integer default 0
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
  page_limit integer;
  page_offset integer;
  total_count integer;
  rows jsonb;
begin
  email_filter := nullif(lower(btrim(coalesce(p_email, ''))), '');
  query_filter := nullif(btrim(coalesce(p_query, '')), '');
  status_filter := lower(btrim(coalesce(p_status, 'all')));
  mode_filter := lower(btrim(coalesce(p_mode, 'all')));
  page_limit := least(greatest(coalesce(p_limit, 25), 1), 100);
  page_offset := greatest(coalesce(p_offset, 0), 0);

  if status_filter not in ('all', 'sent', 'failed') then
    status_filter := 'all';
  end if;
  if mode_filter not in ('all', 'single', 'burst') then
    mode_filter := 'all';
  end if;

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
    and (p_to is null or l.sent_at <= p_to);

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
        'sentAt', l.sent_at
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
    order by l.sent_at desc, l.id desc
    limit page_limit
    offset page_offset
  ) as page;

  return jsonb_build_object(
    'total', total_count,
    'limit', page_limit,
    'offset', page_offset,
    'rows', rows
  );
end;
$$;

revoke all on function public.email_like_escape(text) from public, anon, authenticated;
revoke all on function public.email_insert_send_logs(jsonb) from public, anon, authenticated;
revoke all on function public.email_search_send_logs(text, text, text, text, timestamptz, timestamptz, integer, integer) from public, anon, authenticated;

grant execute on function public.email_like_escape(text) to service_role;
grant execute on function public.email_insert_send_logs(jsonb) to service_role;
grant execute on function public.email_search_send_logs(text, text, text, text, timestamptz, timestamptz, integer, integer) to service_role;
