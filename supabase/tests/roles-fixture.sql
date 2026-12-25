-- TEST DATABASE ONLY. Deliberately recreate the client defaults that a
-- Supabase deployment may have. No production data or credentials.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role unrelated_test_role nologin;
grant usage on schema public to anon, authenticated, service_role, unrelated_test_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
