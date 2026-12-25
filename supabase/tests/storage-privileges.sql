-- TEST DATABASE ONLY: after roles-fixture.sql and the actual migrations.
-- The assertions intentionally fail on any unexpected grant or policy.
begin;
do $test$
declare
  t text;
  f text;
  r text;
  p text;
  meta record;
  result boolean;
begin
  -- A client must not be able to switch into the privileged role, even if
  -- NOINHERIT prevents its privileges from being immediately effective.
  foreach r in array array['anon','authenticated','unrelated_test_role'] loop
    if pg_has_role(r,'service_role','MEMBER')
      or exists (select 1 from pg_roles where rolname=r and (rolsuper or rolbypassrls))
      or has_schema_privilege(r,'public','CREATE') then
      raise exception 'Privileged client role: %', r;
    end if;
  end loop;
  raise notice 'PASS: client role boundaries';

  -- Effective grants include inherited and PUBLIC permissions.
  foreach t in array array['minng_site_settings','minng_admin_sessions','minng_counters'] loop
    select c.relrowsecurity, c.relkind into strict meta
      from pg_class c join pg_namespace n on n.oid=c.relnamespace
      where n.nspname='public' and c.relname=t;
    if not meta.relrowsecurity or meta.relkind <> 'r' then
      raise exception 'RLS or table type regression: %', t;
    end if;
    if exists (select 1 from pg_policies where schemaname='public' and tablename=t) then
      raise exception 'Unexpected client policy: %', t;
    end if;
    foreach r in array array['anon','authenticated','unrelated_test_role'] loop
      foreach p in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
        if has_table_privilege(r, 'public.' || t, p) then
          raise exception 'Unexpected table grant: % % %', r, p, t;
        end if;
      end loop;
      foreach p in array array['SELECT','INSERT','UPDATE','REFERENCES'] loop
        if has_any_column_privilege(r, 'public.' || t, p) then
          raise exception 'Unexpected column grant: % % %', r, p, t;
        end if;
      end loop;
    end loop;
    foreach p in array array['SELECT','INSERT','UPDATE','DELETE'] loop
      if not has_table_privilege('service_role', 'public.' || t, p) then
        raise exception 'Server CRUD missing: % %', p, t;
      end if;
    end loop;
    raise notice 'PASS: RLS and effective grants for %', t;
  end loop;

  foreach f in array array[
    'minng_check_session(text)',
    'minng_save_session(text,text)',
    'minng_take_login_attempt(text)',
    'minng_take_gemini_call(text,integer,integer)'
  ] loop
    select p0.prosecdef, p0.proconfig into strict meta
      from pg_proc p0 where p0.oid = ('public.' || f)::regprocedure;
    if meta.prosecdef or not coalesce(meta.proconfig @> array['search_path=""'], false) then
      raise exception 'Unsafe routine execution context: %', f;
    end if;
    foreach r in array array['anon','authenticated','unrelated_test_role'] loop
      if has_function_privilege(r,'public.' || f,'EXECUTE') then
        raise exception 'Unexpected routine grant: % %', r, f;
      end if;
    end loop;
    if not has_function_privilege('service_role','public.' || f,'EXECUTE') then
      raise exception 'Server routine grant missing: %', f;
    end if;
    raise notice 'PASS: isolated routine grants for %', f;
  end loop;

  -- Explicit role changes ensure a superuser-only test cannot pass by accident.
  foreach r in array array['anon','authenticated','unrelated_test_role'] loop
    execute format('set local role %I',r);
    if current_user <> r then raise exception 'Wrong simulated role'; end if;
    begin
      perform config from public.minng_site_settings;
      raise exception 'Client read unexpectedly succeeded: %', r;
    exception when insufficient_privilege then null;
    end;
    begin
      insert into public.minng_site_settings values (true, '{"fixture":true}'::jsonb);
      raise exception 'Client write unexpectedly succeeded: %', r;
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.minng_check_session(repeat('a',64));
      raise exception 'Client RPC unexpectedly succeeded: %', r;
    exception when insufficient_privilege then null;
    end;
    reset role;
    raise notice 'PASS: real denied read, write and RPC as %', r;
  end loop;

  set local role service_role;
  if current_user <> 'service_role' then raise exception 'Wrong server role'; end if;
  insert into public.minng_site_settings values (true, '{"fixture":true}'::jsonb);
  update public.minng_site_settings set config='{"fixture":"updated"}'::jsonb where id=true;
  select config->>'fixture'='updated' into result from public.minng_site_settings where id=true;
  if result is distinct from true then raise exception 'Server read/write control failed'; end if;
  delete from public.minng_site_settings where id=true;
  if exists (select 1 from public.minng_site_settings where id=true) then raise exception 'Server delete control failed'; end if;
  if public.minng_save_session(repeat('a',64), null) is distinct from true then
    raise exception 'Server session save RPC control failed';
  end if;
  if public.minng_check_session(repeat('a',64)) is distinct from true then
    raise exception 'Server session check RPC control failed';
  end if;
  if public.minng_take_login_attempt(repeat('b',64)) is distinct from 0 then
    raise exception 'Server login counter control failed';
  end if;
  if public.minng_take_gemini_call('text:'||repeat('c',64),12,1000)->>'kind' is distinct from 'allowed' then
    raise exception 'Server AI budget RPC control failed';
  end if;
  reset role;
  raise notice 'PASS: real service-role CRUD and all four RPCs';
end
$test$;
rollback;
