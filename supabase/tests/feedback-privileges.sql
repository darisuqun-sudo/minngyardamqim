-- Disposable test database only. Existing migrations must already be applied.
begin;
do $test$
declare
  r text; t text; v text; n integer; result jsonb;
  f text := 'public.minng_submit_feedback(text,text,text,text,text)';
begin
  foreach t in array array['minng_feedback','minng_feedback_throttle'] loop
    if not (select relrowsecurity from pg_class where oid=('public.'||t)::regclass)
      or exists(select 1 from pg_policies where schemaname='public' and tablename=t)
    then raise exception 'RLS/policy regression %',t; end if;
    foreach r in array array['anon','authenticated','unrelated_test_role'] loop
      foreach v in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER'] loop
        if has_table_privilege(r,'public.'||t,v) then raise exception 'Unexpected grant % % %',r,t,v;end if;
      end loop;
      foreach v in array array['SELECT','INSERT','UPDATE','REFERENCES'] loop
        if has_any_column_privilege(r,'public.'||t,v) then raise exception 'Unexpected column grant';end if;
      end loop;
    end loop;
  end loop;
  raise notice 'PASS feedback RLS and client table/column privileges';
  if exists(select 1 from pg_proc where oid=f::regprocedure and (prosecdef or not coalesce(proconfig @> array['search_path=""'],false)))
    or not has_function_privilege('service_role',f,'EXECUTE') then raise exception 'Unsafe routine';end if;
  foreach r in array array['anon','authenticated','unrelated_test_role'] loop
    if has_function_privilege(r,f,'EXECUTE') then raise exception 'Unexpected execute %',r;end if;
    execute format('set local role %I',r);
    begin perform receipt from public.minng_feedback; raise exception 'read succeeded'; exception when insufficient_privilege then null;end;
    begin insert into public.minng_feedback(receipt,category,location,message) values(repeat('a',32),'bug','lesson-12','synthetic test'); raise exception 'insert succeeded'; exception when insufficient_privilege then null;end;
    begin update public.minng_feedback set reviewed=true; raise exception 'update succeeded'; exception when insufficient_privilege then null;end;
    begin perform public.minng_submit_feedback(repeat('b',32),repeat('a',64),'bug','lesson-12','synthetic test');raise exception 'RPC succeeded';exception when insufficient_privilege then null;end;
    reset role;
    raise notice 'PASS feedback actual denied read/write/review/RPC as %',r;
  end loop;
  set local role service_role;
  if has_table_privilege('service_role','public.minng_feedback','DELETE') or has_column_privilege('service_role','public.minng_feedback','message','UPDATE') or not has_column_privilege('service_role','public.minng_feedback','reviewed','UPDATE') then raise exception 'Server has excessive/missing feedback privileges';end if;
  result:=public.minng_submit_feedback(repeat('a',32),repeat('a',64),'instructions','lesson-12','synthetic example 1');
  if result is distinct from jsonb_build_object('kind','accepted','receipt',repeat('a',32)) then raise exception 'Acceptance failed %',result;end if;
  if public.minng_submit_feedback(repeat('a',32),repeat('a',64),'instructions','lesson-12','synthetic example 1') is distinct from result
    or (select count(*) from public.minng_feedback)<>1
    or (select amount from public.minng_feedback_throttle where bucket=repeat('a',64))<>1 then raise exception 'Retry duplicate';end if;
  if public.minng_submit_feedback(repeat('a',32),repeat('a',64),'bug','lesson-12','different content')->>'kind'<>'conflict' then raise exception 'Conflicting retry accepted';end if;
  raise notice 'PASS feedback acceptance and idempotent retry, conflict';
  for n in 2..3 loop
    if public.minng_submit_feedback(lpad(n::text,32,'0'),repeat('a',64),'instructions','lesson-12','synthetic example '||n)->>'kind'<>'accepted' then raise exception 'Account quota premature';end if;
  end loop;
  if public.minng_submit_feedback(repeat('b',32),repeat('a',64),'bug','lesson-12','fourth example')->>'kind'<>'limited' then raise exception 'Account quota failed';end if;
  if public.minng_submit_feedback(repeat('b',32),repeat('b',64),'bug','tool-codingStudio','separate account')->>'kind'<>'accepted' then raise exception 'Account quota interferes';end if;
  update public.minng_feedback set reviewed=true where receipt=repeat('a',32);
  if not (select reviewed from public.minng_feedback where receipt=repeat('a',32)) then raise exception 'Review failed';end if;
  begin update public.minng_feedback set message='invalid update'; raise exception 'Message mutation allowed'; exception when insufficient_privilege then null;end;
  begin delete from public.minng_feedback; raise exception 'Delete allowed'; exception when insufficient_privilege then null;end;
  raise notice 'PASS separate account limits and reviewed-only mutation';
  begin perform public.minng_submit_feedback(repeat('c',32),repeat('c',64),'bug','lesson-33','bad location');raise exception 'Bad location accepted';exception when raise_exception then if SQLERRM<>'Invalid feedback' then raise;end if;end;
  begin perform public.minng_submit_feedback(repeat('c',32),repeat('c',64),'bug','lesson-12',repeat('x',1001));raise exception 'Oversize accepted';exception when raise_exception then if SQLERRM<>'Invalid feedback' then raise;end if;end;
  for n in 5..100 loop
    if public.minng_submit_feedback(lpad(n::text,32,'0'),lpad(n::text,64,'0'),'bug','home','synthetic global cap '||n)->>'kind'<>'accepted' then raise exception 'Global quota premature %',n;end if;
  end loop;
  if public.minng_submit_feedback(repeat('e',32),repeat('e',64),'other','general','synthetic final report')->>'kind'<>'limited' then raise exception 'Global quota failed';end if;
  raise notice 'PASS global daily feedback cap independent of AI';
  -- Simulate next-day cleanup and full inbox without any real records.
  update public.minng_feedback_throttle set expires_at=clock_timestamp()-interval '1 day';
  insert into public.minng_feedback(receipt,category,location,message) select md5('synthetic capacity '||seed.i),'other','general','synthetic capacity row' from generate_series(1,1900) as seed(i);
  if (select count(*) from public.minng_feedback)<>2000 or public.minng_submit_feedback(repeat('e',32),repeat('e',64),'other','general','synthetic final report')->>'kind'<>'full' then raise exception 'Full inbox protection failed';end if;
  if exists(select 1 from public.minng_feedback_throttle) then raise exception 'Expired counters retained';end if;
  reset role;
  raise notice 'PASS expired throttle pruning, 2000 record stop (no feedback deletion), day budget independent';
end
$test$;
rollback;
