-- Editors must see their own drafts: INSERT ... RETURNING and PATCH ... RETURNING
-- need the new row to pass the SELECT policy. Without this an editor cannot
-- create or read an unpublished catalog item (PostgREST returns 42501).

drop policy if exists catalog_items_read on public.catalog_items;
create policy catalog_items_read on public.catalog_items
  for select to authenticated
  using (published or public.is_editor());
