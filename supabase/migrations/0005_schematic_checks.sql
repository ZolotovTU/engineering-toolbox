-- AI schematic check journal: metadata only, images are never stored.
-- Limits and contract: docs/schematic-check/PLAN.md.

create table if not exists public.schematic_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in (
    'ok', 'invalid_output', 'unavailable'
  )),
  model text,
  prompt_version text not null default 'schematic-v1'
    check (char_length(prompt_version) between 1 and 60),
  image_sha256 text not null check (char_length(image_sha256) = 64),
  image_bytes int not null check (image_bytes > 0),
  width int not null check (width > 0),
  height int not null check (height > 0),
  media_type text not null check (media_type in (
    'image/png', 'image/jpeg', 'image/webp'
  )),
  focus text check (focus is null or char_length(focus) <= 500),
  usage jsonb check (usage is null or jsonb_typeof(usage) = 'object'),
  prompt_tokens int not null default 0 check (prompt_tokens >= 0),
  completion_tokens int not null default 0 check (completion_tokens >= 0),
  total_tokens int not null default 0 check (total_tokens >= 0),
  cost_rub numeric(12, 6) not null default 0 check (cost_rub >= 0),
  findings_count int not null default 0 check (findings_count >= 0),
  latency_ms int check (latency_ms is null or latency_ms >= 0),
  created_at timestamptz not null default now()
);

create index if not exists schematic_checks_user_idx
  on public.schematic_checks (user_id, created_at desc);

create index if not exists schematic_checks_created_idx
  on public.schematic_checks (created_at desc);

alter table public.schematic_checks enable row level security;

drop policy if exists schematic_checks_select_own on public.schematic_checks;
create policy schematic_checks_select_own on public.schematic_checks
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists schematic_checks_insert_own on public.schematic_checks;
create policy schematic_checks_insert_own on public.schematic_checks
  for insert to authenticated with check (user_id = (select auth.uid()));

revoke all on public.schematic_checks from anon;
grant select, insert on public.schematic_checks to authenticated;
