-- Additive, separate private feedback storage. Apply before activating feature.
-- No existing settings, learner records or AI counters are modified.
begin;

create table if not exists public.minng_feedback (
  receipt text primary key check (receipt ~ '^[0-9a-f]{32}$'),
  category text not null check (category in ('instructions','bug','accessibility','suggestion','other')),
  location text not null check (location in ('general', 'home', 'chat', 'tools', 'resources', 'course', 'projects', 'lesson-1', 'lesson-2', 'lesson-3', 'lesson-4', 'lesson-5', 'lesson-6', 'lesson-7', 'lesson-8', 'lesson-9', 'lesson-10', 'lesson-11', 'lesson-12', 'lesson-13', 'lesson-14', 'lesson-15', 'lesson-16', 'lesson-17', 'lesson-18', 'lesson-19', 'lesson-20', 'lesson-21', 'lesson-22', 'lesson-23', 'lesson-24', 'lesson-25', 'lesson-26', 'lesson-27', 'lesson-28', 'lesson-29', 'lesson-30', 'lesson-31', 'lesson-32', 'tool-productivity', 'tool-projects', 'tool-calendar', 'tool-knowledge', 'tool-codingStudio', 'tool-imageStudio', 'tool-languageTutor', 'tool-contractBuilder', 'tool-promptlab', 'tool-voicememos', 'tool-webReader', 'tool-blueprint', 'tool-analytics', 'tool-okrGoals', 'tool-standup', 'tool-mindmap', 'tool-flashcards', 'tool-financeAndHabits', 'tool-focus', 'tool-mindfulness', 'tool-docExporter', 'tool-cloudSync', 'tool-settings')),
  message text not null check (char_length(message) between 10 and 1000 and octet_length(message) <= 4000),
  created_at timestamptz not null default clock_timestamp(),
  reviewed boolean not null default false
);
create index if not exists minng_feedback_created on public.minng_feedback (created_at desc, receipt desc);
create table if not exists public.minng_feedback_throttle (
  bucket text primary key check (bucket = 'global' or bucket ~ '^[0-9a-f]{64}$'),
  amount integer not null check (amount between 1 and 100),
  expires_at timestamptz not null
);
alter table public.minng_feedback enable row level security;
alter table public.minng_feedback_throttle enable row level security;
revoke all on public.minng_feedback, public.minng_feedback_throttle from public, anon, authenticated, service_role;
-- No delete privilege on feedback itself. Marking reviewed does not remove data.
grant select, insert on public.minng_feedback to service_role;
grant update(reviewed) on public.minng_feedback to service_role;
grant select, insert, update, delete on public.minng_feedback_throttle to service_role;

-- One transaction both consumes a feedback-only budget and inserts the report.
-- The cryptographically random per-attempt receipt is derived server-side
-- from an opaque nonce (not the account). Replaying the identical payload
-- after a lost response returns the same receipt without another insert.
create or replace function public.minng_submit_feedback(
  p_receipt text, p_bucket text, p_category text, p_location text, p_message text
) returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  v_now timestamptz;
  v_end timestamptz;
  v_existing public.minng_feedback%rowtype;
begin
  if p_receipt is null or p_receipt !~ '^[0-9a-f]{32}$' or p_bucket is null or p_bucket !~ '^[0-9a-f]{64}$'
    or p_category is null or p_category not in ('instructions','bug','accessibility','suggestion','other')
    or p_location is null or p_location not in ('general', 'home', 'chat', 'tools', 'resources', 'course', 'projects', 'lesson-1', 'lesson-2', 'lesson-3', 'lesson-4', 'lesson-5', 'lesson-6', 'lesson-7', 'lesson-8', 'lesson-9', 'lesson-10', 'lesson-11', 'lesson-12', 'lesson-13', 'lesson-14', 'lesson-15', 'lesson-16', 'lesson-17', 'lesson-18', 'lesson-19', 'lesson-20', 'lesson-21', 'lesson-22', 'lesson-23', 'lesson-24', 'lesson-25', 'lesson-26', 'lesson-27', 'lesson-28', 'lesson-29', 'lesson-30', 'lesson-31', 'lesson-32', 'tool-productivity', 'tool-projects', 'tool-calendar', 'tool-knowledge', 'tool-codingStudio', 'tool-imageStudio', 'tool-languageTutor', 'tool-contractBuilder', 'tool-promptlab', 'tool-voicememos', 'tool-webReader', 'tool-blueprint', 'tool-analytics', 'tool-okrGoals', 'tool-standup', 'tool-mindmap', 'tool-flashcards', 'tool-financeAndHabits', 'tool-focus', 'tool-mindfulness', 'tool-docExporter', 'tool-cloudSync', 'tool-settings')
    or p_message is null or char_length(p_message) not between 10 and 1000
    or octet_length(p_message)>4000 then
    raise exception 'Invalid feedback';
  end if;
  perform pg_advisory_xact_lock(194203011, 4);
  select * into v_existing from public.minng_feedback where receipt=p_receipt;
  if found then
    if v_existing.category=p_category and v_existing.location=p_location and v_existing.message=p_message then
      return jsonb_build_object('kind','accepted','receipt',p_receipt);
    end if;
    return jsonb_build_object('kind','conflict');
  end if;
  v_now := clock_timestamp();
  v_end := (date_trunc('day', v_now at time zone 'UTC') + interval '1 day') at time zone 'UTC';
  delete from public.minng_feedback_throttle where expires_at <= v_now;
  if coalesce((select amount from public.minng_feedback_throttle where bucket=p_bucket),0) >= 3
    or coalesce((select amount from public.minng_feedback_throttle where bucket='global'),0) >= 100 then
    return jsonb_build_object('kind','limited','retryAfter',greatest(1,ceil(extract(epoch from (v_end-v_now))))::integer);
  end if;
  if (select count(*) from public.minng_feedback) >= 2000 then
    return jsonb_build_object('kind','full');
  end if;
  insert into public.minng_feedback(receipt,category,location,message) values(p_receipt,p_category,p_location,p_message);
  insert into public.minng_feedback_throttle(bucket,amount,expires_at) values(p_bucket,1,v_end),('global',1,v_end)
    on conflict (bucket) do update set amount=public.minng_feedback_throttle.amount+1;
  return jsonb_build_object('kind','accepted','receipt',p_receipt);
end;
$$;
revoke all on function public.minng_submit_feedback(text,text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.minng_submit_feedback(text,text,text,text,text) to service_role;
notify pgrst, 'reload schema';
commit;
