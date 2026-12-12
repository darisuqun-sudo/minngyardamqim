begin;

create table if not exists public.minng_site_settings (
  id boolean primary key default true check (id),
  config jsonb not null check (jsonb_typeof(config) = 'object')
);

create table if not exists public.minng_admin_sessions (
  token_digest text primary key check (token_digest ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null
);

create table if not exists public.minng_counters (
  counter_key text primary key,
  amount integer not null check (amount >= 0),
  expires_at timestamptz not null
);

create index if not exists minng_sessions_expiration on public.minng_admin_sessions (expires_at);
create index if not exists minng_counters_expiration on public.minng_counters (expires_at);

alter table public.minng_site_settings enable row level security;
alter table public.minng_admin_sessions enable row level security;
alter table public.minng_counters enable row level security;
revoke all on public.minng_site_settings, public.minng_admin_sessions, public.minng_counters from public, anon, authenticated;
grant select, insert, update, delete on public.minng_site_settings, public.minng_admin_sessions, public.minng_counters to service_role;

create or replace function public.minng_check_session(p_token text)
returns boolean language sql stable security invoker set search_path = ''
as $$
  select exists (
    select 1 from public.minng_admin_sessions where token_digest = p_token and expires_at > now()
  );
$$;

create or replace function public.minng_save_session(p_token text, p_previous text)
returns boolean language plpgsql security invoker set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(194203011, 1);
  delete from public.minng_admin_sessions where expires_at <= clock_timestamp() or token_digest = p_previous;
  if (select count(*) from public.minng_admin_sessions) >= 1000 then
    return false;
  end if;
  insert into public.minng_admin_sessions(token_digest, expires_at)
    values (p_token, clock_timestamp() + interval '8 hours');
  return true;
end;
$$;

create or replace function public.minng_take_login_attempt(p_bucket text)
returns integer language plpgsql security invoker set search_path = ''
as $$
declare
  v_key text := 'login:' || p_bucket;
  v_now timestamptz;
  v_count integer;
  v_end timestamptz;
begin
  if p_bucket is null or p_bucket !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid login bucket';
  end if;
  perform pg_advisory_xact_lock(194203011, 2);
  v_now := clock_timestamp();
  delete from public.minng_counters where expires_at <= v_now and counter_key like 'login:%';
  select amount, expires_at into v_count, v_end from public.minng_counters where counter_key = v_key;
  if coalesce(v_count, 0) >= 5 then
    return greatest(1, ceil(extract(epoch from (v_end - v_now))))::integer;
  end if;
  if v_end is null and (select count(*) from public.minng_counters where counter_key like 'login:%') >= 2000 then
    return 900;
  end if;
  insert into public.minng_counters(counter_key, amount, expires_at)
    values (v_key, 1, v_now + interval '15 minutes')
    on conflict (counter_key) do update set amount = public.minng_counters.amount + 1;
  return 0;
end;
$$;

create or replace function public.minng_take_gemini_call(p_bucket text, p_minute_limit integer, p_daily_limit integer)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  v_minute text := 'gemini:minute:' || p_bucket;
  v_daily text := 'gemini:day';
  v_now timestamptz;
  v_minute_end timestamptz;
  v_day_end timestamptz;
  v_counts integer;
begin
  if p_bucket is null or p_bucket !~ '^(text|image|audio):[0-9a-f]{64}$'
    or p_minute_limit is null or p_minute_limit not between 0 and 100000
    or p_daily_limit is null or p_daily_limit not between 0 and 100000 then
    raise exception 'Invalid Gemini budget';
  end if;

  perform pg_advisory_xact_lock(194203011, 3);
  v_now := clock_timestamp();
  v_minute_end := date_trunc('minute', v_now) + interval '1 minute';
  v_day_end := (date_trunc('day', v_now at time zone 'UTC') + interval '1 day') at time zone 'UTC';
  delete from public.minng_counters where expires_at <= v_now and counter_key like 'gemini:%';
  select amount into v_counts from public.minng_counters where counter_key = v_minute;
  if coalesce(v_counts, 0) >= p_minute_limit then
    return jsonb_build_object('kind', 'minute', 'retryAfter', greatest(1, ceil(extract(epoch from (v_minute_end - v_now))))::integer);
  end if;
  select amount into v_counts from public.minng_counters where counter_key = v_daily;
  if coalesce(v_counts, 0) >= p_daily_limit then
    return jsonb_build_object('kind', 'daily', 'retryAfter', greatest(1, ceil(extract(epoch from (v_day_end - v_now))))::integer);
  end if;

  insert into public.minng_counters(counter_key, amount, expires_at)
    values (v_minute, 1, v_minute_end), (v_daily, 1, v_day_end)
    on conflict (counter_key) do update set amount = public.minng_counters.amount + 1;
  return jsonb_build_object('kind', 'allowed');
end;
$$;

revoke all on function public.minng_check_session(text), public.minng_save_session(text, text),
  public.minng_take_login_attempt(text), public.minng_take_gemini_call(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.minng_check_session(text), public.minng_save_session(text, text),
  public.minng_take_login_attempt(text), public.minng_take_gemini_call(text, integer, integer) to service_role;

notify pgrst, 'reload schema';
commit;
