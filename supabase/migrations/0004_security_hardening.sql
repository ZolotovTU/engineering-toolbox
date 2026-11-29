-- Security hardening found by the Supabase advisors (MCP check).
-- Idempotent; safe to run after 0001-0003.

-- 1. Trigger functions are not API endpoints: trigger execution does not
--    require EXECUTE, so revoke it from the API roles.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.create_first_version() from public, anon, authenticated;
revoke all on function public.catalog_items_touch() from public, anon, authenticated;

-- 2. Mutable search_path on a trigger function (advisor 0011).
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.touch_updated_at() from public, anon, authenticated;

-- 3. Role helpers live outside the exposed schema, so they are not callable
--    through /rest/v1/rpc (advisor 0029). RLS policies keep using them.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_editor()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('editor', 'admin')
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function private.is_editor() from public, anon;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_editor() to authenticated;
grant execute on function private.is_admin() to authenticated;

-- 4. Recreate policies on the new helpers before dropping the old functions.
drop policy if exists catalog_items_read on public.catalog_items;
create policy catalog_items_read on public.catalog_items
  for select to authenticated
  using (published or private.is_editor());

drop policy if exists catalog_items_insert on public.catalog_items;
create policy catalog_items_insert on public.catalog_items
  for insert to authenticated
  with check (private.is_editor());

drop policy if exists catalog_items_update on public.catalog_items;
create policy catalog_items_update on public.catalog_items
  for update to authenticated
  using (private.is_editor())
  with check (private.is_editor());

drop policy if exists catalog_items_delete on public.catalog_items;
create policy catalog_items_delete on public.catalog_items
  for delete to authenticated
  using (private.is_admin());

drop function if exists public.is_editor();
drop function if exists public.is_admin();
