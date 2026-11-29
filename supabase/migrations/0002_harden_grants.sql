-- Hardening after the first manual run of 0001_init.sql.
-- Idempotent: safe to execute several times.
--
-- Fixes:
-- 1. Supabase grants EXECUTE on new public functions to anon/authenticated via
--    default privileges; `revoke ... from public` does not remove that grant.
-- 2. `register_maps` had table-level INSERT/UPDATE, so an owner could set
--    `published_version` or `owner_id` directly and fake a published state.

revoke all on function public.is_editor() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.handle_new_user() from public, anon;
revoke all on function public.create_first_version() from public, anon;
revoke all on function public.touch_updated_at() from public, anon;
revoke all on function public.catalog_items_touch() from public, anon;
revoke all on function public.create_register_map_version(uuid) from public, anon;
revoke all on function public.publish_register_map_version(uuid, int) from public, anon;
revoke all on function public.match_doc_chunks(extensions.vector, text, text, int)
  from public, anon;

grant execute on function public.is_editor() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.create_register_map_version(uuid) to authenticated;
grant execute on function public.publish_register_map_version(uuid, int) to authenticated;
grant execute on function public.match_doc_chunks(extensions.vector, text, text, int)
  to authenticated;

-- Server-managed columns: owner_id, published_version, timestamps.
revoke insert, update on public.register_maps from authenticated;
grant insert (owner_id, device, vendor, model, slave_id, description, visibility)
  on public.register_maps to authenticated;
grant update (device, vendor, model, slave_id, description, visibility)
  on public.register_maps to authenticated;
