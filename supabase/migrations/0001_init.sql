-- PROBE backend schema, stage 10.
-- Apply manually in the Supabase SQL editor or via `psql`.
-- Order matters: extensions -> profiles -> domain tables -> RLS -> RPC.

create extension if not exists "pgcrypto";
create schema if not exists extensions;
create extension if not exists "vector" with schema extensions;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  role text not null default 'user' check (role in ('user', 'editor', 'admin')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'user'
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_editor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('editor', 'admin')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- catalog_items: electronics reference (variant B)
-- ---------------------------------------------------------------------------

create table if not exists public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('nominal', 'package', 'wire', 'material', 'note')),
  code text not null check (char_length(code) between 1 and 64),
  title text not null check (char_length(title) between 1 and 160),
  summary text not null check (char_length(summary) between 1 and 2000),
  data jsonb not null default '{}'::jsonb
    check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 8192),
  tags text[] not null default '{}',
  source_url text check (source_url is null or source_url ~ '^https?://'),
  version int not null default 1 check (version >= 1),
  published boolean not null default false,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now(),
  unique (kind, code)
);

create index if not exists catalog_items_kind_idx on public.catalog_items (kind, published);
create index if not exists catalog_items_title_trgm_idx
  on public.catalog_items using gin (to_tsvector('simple', code || ' ' || title));

create or replace function public.catalog_items_touch()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  new.version := coalesce(old.version, 0) + 1;
  new.updated_by := coalesce(auth.uid(), old.updated_by);
  return new;
end;
$$;

drop trigger if exists catalog_items_touch on public.catalog_items;
create trigger catalog_items_touch
  before update on public.catalog_items
  for each row execute function public.catalog_items_touch();

-- ---------------------------------------------------------------------------
-- register maps (variant D)
-- ---------------------------------------------------------------------------

create table if not exists public.register_maps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  device text not null check (char_length(device) between 1 and 120),
  vendor text check (vendor is null or char_length(vendor) <= 120),
  model text check (model is null or char_length(model) <= 120),
  slave_id int not null check (slave_id between 1 and 247),
  description text check (description is null or char_length(description) <= 2000),
  visibility text not null default 'private'
    check (visibility in ('private', 'team', 'public')),
  published_version int check (published_version is null or published_version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists register_maps_owner_idx on public.register_maps (owner_id, updated_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists register_maps_touch on public.register_maps;
create trigger register_maps_touch
  before update on public.register_maps
  for each row execute function public.touch_updated_at();

create table if not exists public.register_map_versions (
  id uuid primary key default gen_random_uuid(),
  map_id uuid not null references public.register_maps (id) on delete cascade,
  version int not null check (version >= 1),
  status text not null default 'draft' check (status in ('draft', 'published', 'superseded')),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  published_at timestamptz,
  unique (map_id, version)
);

create unique index if not exists register_map_versions_one_published
  on public.register_map_versions (map_id) where status = 'published';

create table if not exists public.registers (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.register_map_versions (id) on delete cascade,
  function int not null check (function in (1, 2, 3, 4, 6, 16)),
  address int not null check (address between 0 and 65535),
  data_type text not null check (data_type in ('u16', 's16', 'u32', 's32', 'f32', 'bit', 'string')),
  scale numeric not null default 1 check (scale <> 0),
  unit text check (unit is null or char_length(unit) <= 24),
  access text not null check (access in ('r', 'w', 'rw')),
  name text not null check (char_length(name) between 1 and 120),
  description text check (description is null or char_length(description) <= 1000),
  bit_offset int check (bit_offset is null or bit_offset between 0 and 15),
  bit_length int check (bit_length is null or bit_length between 1 and 16),
  constraint registers_bit_shape check (
    (data_type = 'bit') = (bit_offset is not null and bit_length is not null)
  ),
  constraint registers_bit_fits check (
    data_type <> 'bit' or bit_offset + bit_length <= 16
  ),
  constraint registers_word_fits check (
    data_type not in ('u32', 's32', 'f32') or address <= 65534
  )
);

create unique index if not exists registers_unique_slot
  on public.registers (version_id, function, address, coalesce(bit_offset, 0));

-- First draft version is created together with the map.
create or replace function public.create_first_version()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.register_map_versions (map_id, version, status, created_by)
  values (new.id, 1, 'draft', new.owner_id);
  return new;
end;
$$;

drop trigger if exists register_maps_first_version on public.register_maps;
create trigger register_maps_first_version
  after insert on public.register_maps
  for each row execute function public.create_first_version();

-- ---------------------------------------------------------------------------
-- documentation snapshot (Context7) + AI journal
-- ---------------------------------------------------------------------------

create table if not exists public.doc_sources (
  id uuid primary key default gen_random_uuid(),
  library_id text not null unique
    check (library_id ~ '^/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$'),
  title text not null check (char_length(title) between 1 and 200),
  vendor text not null check (char_length(vendor) between 1 and 80),
  kind text not null check (kind in (
    'hal_manual', 'reference_manual', 'programming_manual',
    'platform_docs', 'header_reference'
  )),
  source_url text not null check (source_url ~ '^https?://'),
  reputation text check (reputation in ('High', 'Medium', 'Low')),
  topics text[] not null default '{}',
  snapshot_at timestamptz not null default now(),
  published boolean not null default false,
  updated_by uuid references public.profiles (id),
  updated_at timestamptz not null default now()
);

create table if not exists public.doc_chunks (
  id text primary key check (char_length(id) between 1 and 200),
  source_id uuid not null references public.doc_sources (id) on delete cascade,
  topic text not null check (char_length(topic) between 1 and 120),
  content text not null check (char_length(content) between 1 and 2000),
  source_url text not null check (source_url ~ '^https?://'),
  source_title text check (source_title is null or char_length(source_title) <= 300),
  content_hash text not null check (char_length(content_hash) = 64),
  embedding extensions.vector(1536) not null,
  embedding_model text not null check (char_length(embedding_model) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (source_id, content_hash)
);

create index if not exists doc_chunks_embedding_idx
  on public.doc_chunks using hnsw (embedding extensions.vector_cosine_ops);

create table if not exists public.qa_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  question text not null check (char_length(question) between 1 and 1000),
  filters jsonb not null default '{}'::jsonb check (jsonb_typeof(filters) = 'object'),
  mode text not null default 'snapshot' check (mode in ('snapshot', 'live')),
  retrieved jsonb not null default '[]'::jsonb check (jsonb_typeof(retrieved) = 'array'),
  answer jsonb,
  status text not null check (status in ('ok', 'no_sources', 'invalid_output', 'unavailable')),
  model text,
  prompt_version text,
  corpus_hash text,
  latency_ms int check (latency_ms is null or latency_ms >= 0),
  usage jsonb,
  created_at timestamptz not null default now()
);

create index if not exists qa_runs_user_idx on public.qa_runs (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.catalog_items enable row level security;
alter table public.register_maps enable row level security;
alter table public.register_map_versions enable row level security;
alter table public.registers enable row level security;
alter table public.doc_sources enable row level security;
alter table public.doc_chunks enable row level security;
alter table public.qa_runs enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists catalog_items_read on public.catalog_items;
create policy catalog_items_read on public.catalog_items
  for select to authenticated using (published or public.is_editor());

drop policy if exists catalog_items_insert on public.catalog_items;
create policy catalog_items_insert on public.catalog_items
  for insert to authenticated with check (public.is_editor());

drop policy if exists catalog_items_update on public.catalog_items;
create policy catalog_items_update on public.catalog_items
  for update to authenticated
  using (public.is_editor())
  with check (public.is_editor());

drop policy if exists catalog_items_delete on public.catalog_items;
create policy catalog_items_delete on public.catalog_items
  for delete to authenticated using (public.is_admin());

drop policy if exists register_maps_select on public.register_maps;
create policy register_maps_select on public.register_maps
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (visibility = 'public' and published_version is not null)
  );

drop policy if exists register_maps_insert on public.register_maps;
create policy register_maps_insert on public.register_maps
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists register_maps_update on public.register_maps;
create policy register_maps_update on public.register_maps
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists register_maps_delete on public.register_maps;
create policy register_maps_delete on public.register_maps
  for delete to authenticated
  using (owner_id = (select auth.uid()) and published_version is null);

-- Versions are readable if the parent map is readable. Published versions are
-- immutable: UPDATE is not granted to authenticated at all.
drop policy if exists register_map_versions_select on public.register_map_versions;
create policy register_map_versions_select on public.register_map_versions
  for select to authenticated
  using (exists (
    select 1 from public.register_maps m where m.id = map_id
  ));

drop policy if exists register_map_versions_insert on public.register_map_versions;
create policy register_map_versions_insert on public.register_map_versions
  for insert to authenticated
  with check (
    status = 'draft'
    and created_by = (select auth.uid())
    and exists (
      select 1 from public.register_maps m
      where m.id = map_id and m.owner_id = (select auth.uid())
    )
  );

drop policy if exists register_map_versions_delete on public.register_map_versions;
create policy register_map_versions_delete on public.register_map_versions
  for delete to authenticated
  using (
    status = 'draft'
    and exists (
      select 1 from public.register_maps m
      where m.id = map_id and m.owner_id = (select auth.uid())
    )
  );

drop policy if exists registers_select on public.registers;
create policy registers_select on public.registers
  for select to authenticated
  using (exists (
    select 1 from public.register_map_versions v where v.id = version_id
  ));

drop policy if exists registers_write on public.registers;
create policy registers_write on public.registers
  for all to authenticated
  using (exists (
    select 1
    from public.register_map_versions v
    join public.register_maps m on m.id = v.map_id
    where v.id = version_id and v.status = 'draft' and m.owner_id = (select auth.uid())
  ))
  with check (exists (
    select 1
    from public.register_map_versions v
    join public.register_maps m on m.id = v.map_id
    where v.id = version_id and v.status = 'draft' and m.owner_id = (select auth.uid())
  ));

drop policy if exists doc_sources_read on public.doc_sources;
create policy doc_sources_read on public.doc_sources
  for select to authenticated using (published);

drop policy if exists doc_chunks_read on public.doc_chunks;
create policy doc_chunks_read on public.doc_chunks
  for select to authenticated
  using (exists (
    select 1 from public.doc_sources s
    where s.id = source_id and s.published
  ));

drop policy if exists qa_runs_select on public.qa_runs;
create policy qa_runs_select on public.qa_runs
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists qa_runs_insert on public.qa_runs;
create policy qa_runs_insert on public.qa_runs
  for insert to authenticated with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- privileges: PostgREST needs explicit grants, RLS filters the rows
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.catalog_items, public.register_maps,
  public.register_map_versions, public.registers, public.doc_sources,
  public.doc_chunks, public.qa_runs from anon;

grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;

grant select, insert, update, delete on public.catalog_items to authenticated;

-- owner_id / published_version / timestamps are server-managed
grant select, delete on public.register_maps to authenticated;
grant insert (owner_id, device, vendor, model, slave_id, description, visibility)
  on public.register_maps to authenticated;
grant update (device, vendor, model, slave_id, description, visibility)
  on public.register_maps to authenticated;
grant select, insert, delete on public.register_map_versions to authenticated;
grant select, insert, update, delete on public.registers to authenticated;

grant select on public.doc_sources, public.doc_chunks to authenticated;
grant select, insert on public.qa_runs to authenticated;

revoke all on function public.is_editor() from public, anon;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.handle_new_user() from public, anon;
revoke all on function public.create_first_version() from public, anon;
revoke all on function public.touch_updated_at() from public, anon;
revoke all on function public.catalog_items_touch() from public, anon;
grant execute on function public.is_editor() to authenticated;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: create next draft version (copies registers of the latest version)
-- ---------------------------------------------------------------------------

create or replace function public.create_register_map_version(p_map_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.register_maps%rowtype;
  base_version public.register_map_versions%rowtype;
  next_version int;
  new_id uuid;
begin
  if auth.uid() is null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  select * into m
  from public.register_maps
  where id = p_map_id and owner_id = auth.uid()
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  select coalesce(max(version), 0) + 1 into next_version
  from public.register_map_versions where map_id = p_map_id;

  select * into base_version
  from public.register_map_versions
  where map_id = p_map_id
  order by version desc
  limit 1;

  insert into public.register_map_versions (map_id, version, status, created_by)
  values (p_map_id, next_version, 'draft', auth.uid())
  returning id into new_id;

  if base_version.id is not null then
    insert into public.registers (
      version_id, function, address, data_type, scale, unit, access,
      name, description, bit_offset, bit_length
    )
    select
      new_id, function, address, data_type, scale, unit, access,
      name, description, bit_offset, bit_length
    from public.registers
    where version_id = base_version.id;
  end if;

  return jsonb_build_object(
    'status', 'created',
    'version', next_version,
    'version_id', new_id,
    'based_on', base_version.version
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: publish a draft version (business scenario)
-- ---------------------------------------------------------------------------

create or replace function public.publish_register_map_version(
  p_map_id uuid,
  p_version int
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.register_maps%rowtype;
  v public.register_map_versions%rowtype;
  register_count int;
  conflicts jsonb;
  bad public.registers%rowtype;
  previous int;
begin
  if auth.uid() is null then
    return jsonb_build_object('status', 'unauthorized');
  end if;

  select * into m
  from public.register_maps
  where id = p_map_id and owner_id = auth.uid()
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into v
  from public.register_map_versions
  where map_id = p_map_id and version = p_version
  for update;

  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  if v.status <> 'draft' then
    return jsonb_build_object('status', 'already_published', 'version', v.version);
  end if;

  select count(*) into register_count
  from public.registers where version_id = v.id;

  if register_count = 0 then
    return jsonb_build_object('status', 'empty_map');
  end if;

  select * into bad
  from public.registers
  where version_id = v.id
    and data_type in ('u32', 's32', 'f32')
    and address > 65534
  limit 1;

  if found then
    return jsonb_build_object(
      'status', 'out_of_range',
      'register_id', bad.id,
      'address', bad.address
    );
  end if;

  select jsonb_agg(jsonb_build_object('function', f, 'address', a))
  into conflicts
  from (
    select a.function as f, a.address as a
    from public.registers a
    join public.registers b
      on a.version_id = b.version_id
     and a.function = b.function
     and a.address = b.address
     and a.id <> b.id
     and a.data_type = 'bit'
     and b.data_type = 'bit'
     and a.bit_offset < b.bit_offset + b.bit_length
     and b.bit_offset < a.bit_offset + a.bit_length
    where a.version_id = v.id
    group by a.function, a.address
  ) x;

  if conflicts is not null then
    return jsonb_build_object('status', 'overlap', 'conflicts', conflicts);
  end if;

  select version into previous
  from public.register_map_versions
  where map_id = p_map_id and status = 'published';

  update public.register_map_versions
  set status = 'superseded'
  where map_id = p_map_id and status = 'published';

  update public.register_map_versions
  set status = 'published', published_at = now()
  where id = v.id;

  update public.register_maps
  set published_version = v.version
  where id = p_map_id;

  return jsonb_build_object(
    'status', 'published',
    'version', v.version,
    'superseded_version', previous
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- RPC: vector search over the documentation snapshot
-- ---------------------------------------------------------------------------

create or replace function public.match_doc_chunks(
  query_vec extensions.vector(1536),
  model_id text,
  filter_library text default null,
  match_count int default 5
)
returns table (
  chunk_id text,
  source_id uuid,
  library_id text,
  topic text,
  source_url text,
  content text,
  similarity double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    c.id as chunk_id,
    c.source_id,
    s.library_id,
    c.topic,
    c.source_url,
    c.content,
    1 - (c.embedding <=> query_vec) as similarity
  from public.doc_chunks c
  join public.doc_sources s on s.id = c.source_id
  where c.embedding_model = model_id
    and (filter_library is null or s.library_id = filter_library)
  order by c.embedding <=> query_vec
  limit least(coalesce(match_count, 5), 10);
$$;

revoke all on function public.create_register_map_version(uuid) from public, anon;
revoke all on function public.publish_register_map_version(uuid, int) from public, anon;
revoke all on function public.match_doc_chunks(extensions.vector, text, text, int)
  from public, anon;
grant execute on function public.create_register_map_version(uuid) to authenticated;
grant execute on function public.publish_register_map_version(uuid, int) to authenticated;
grant execute on function public.match_doc_chunks(extensions.vector, text, text, int)
  to authenticated;
