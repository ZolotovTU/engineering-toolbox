-- Harden schematic check quota: service-role-only journal writes and atomic
-- reservation/finalization RPCs. Authenticated clients may only read their own
-- checks (select policy from 0005); all writes go through service_role.

alter table public.schematic_checks
  drop constraint if exists schematic_checks_status_check;
alter table public.schematic_checks
  add constraint schematic_checks_status_check check (
    status in ('reserved', 'ok', 'invalid_output', 'unavailable')
  );

revoke all on public.schematic_checks from anon;
revoke all on public.schematic_checks from authenticated;
grant select on public.schematic_checks to authenticated;
grant select, insert, update, delete on public.schematic_checks to service_role;

drop policy if exists schematic_checks_insert_own on public.schematic_checks;

create or replace function public.reserve_schematic_check(
  p_user_id uuid,
  p_prompt_version text,
  p_image_sha256 text,
  p_image_bytes int,
  p_width int,
  p_height int,
  p_media_type text,
  p_focus text,
  p_reserved_tokens int,
  p_reserved_cost numeric,
  p_max_checks int,
  p_daily_tokens int,
  p_global_tokens int,
  p_global_cost numeric,
  p_rate_seconds int
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_day_start timestamptz := date_trunc('day', v_now at time zone 'UTC') at time zone 'UTC';
  v_checks int;
  v_tokens bigint;
  v_last timestamptz;
  v_global_tokens bigint;
  v_global_cost numeric;
  v_id uuid;
  v_usage jsonb;
begin
  -- Serialize reservations per user and globally to close quota TOCTOU.
  perform pg_advisory_xact_lock(hashtext('schematic:' || p_user_id::text));
  perform pg_advisory_xact_lock(hashtext('schematic:global'));

  select
    count(*) filter (where status in ('ok', 'invalid_output', 'reserved')),
    coalesce(sum(total_tokens) filter (where status in ('ok', 'invalid_output', 'reserved')), 0),
    max(created_at) filter (where status in ('ok', 'invalid_output', 'reserved'))
  into v_checks, v_tokens, v_last
  from public.schematic_checks
  where user_id = p_user_id and created_at >= v_day_start;

  select
    coalesce(sum(total_tokens) filter (where status in ('ok', 'invalid_output', 'reserved')), 0),
    coalesce(sum(cost_rub) filter (where status in ('ok', 'invalid_output', 'reserved')), 0)
  into v_global_tokens, v_global_cost
  from public.schematic_checks
  where created_at >= v_day_start;

  v_usage := jsonb_build_object(
    'checks', v_checks,
    'tokens', v_tokens,
    'last_at', v_last
  );

  if v_checks >= p_max_checks then
    return jsonb_build_object(
      'allowed', false, 'reason', 'quota_exceeded', 'usage', v_usage
    );
  end if;
  if v_last is not null
    and extract(epoch from (v_now - v_last)) < p_rate_seconds then
    return jsonb_build_object(
      'allowed', false, 'reason', 'rate_limited', 'usage', v_usage
    );
  end if;
  if v_tokens + p_reserved_tokens > p_daily_tokens then
    return jsonb_build_object(
      'allowed', false, 'reason', 'budget_exceeded', 'usage', v_usage
    );
  end if;
  if v_global_tokens + p_reserved_tokens > p_global_tokens then
    return jsonb_build_object(
      'allowed', false, 'reason', 'budget_exceeded', 'usage', v_usage
    );
  end if;
  if v_global_cost + p_reserved_cost > p_global_cost then
    return jsonb_build_object(
      'allowed', false, 'reason', 'budget_exceeded', 'usage', v_usage
    );
  end if;

  insert into public.schematic_checks (
    user_id, status, model, prompt_version, image_sha256, image_bytes,
    width, height, media_type, focus, usage, prompt_tokens,
    completion_tokens, total_tokens, cost_rub, findings_count, latency_ms
  )
  values (
    p_user_id, 'reserved', null, coalesce(p_prompt_version, 'schematic-v1'),
    p_image_sha256, p_image_bytes, p_width, p_height, p_media_type,
    p_focus, null, 0, 0, greatest(coalesce(p_reserved_tokens, 0), 0),
    greatest(coalesce(p_reserved_cost, 0), 0), 0, null
  )
  returning id into v_id;

  return jsonb_build_object(
    'allowed', true, 'check_id', v_id, 'usage', v_usage
  );
end;
$$;

create or replace function public.finalize_schematic_check(
  p_id uuid,
  p_status text,
  p_model text,
  p_usage jsonb,
  p_prompt_tokens int,
  p_completion_tokens int,
  p_total_tokens int,
  p_cost_rub numeric,
  p_findings_count int,
  p_latency_ms int
) returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  update public.schematic_checks
  set
    status = p_status,
    model = p_model,
    usage = p_usage,
    prompt_tokens = greatest(coalesce(p_prompt_tokens, 0), 0),
    completion_tokens = greatest(coalesce(p_completion_tokens, 0), 0),
    total_tokens = greatest(coalesce(p_total_tokens, 0), 0),
    cost_rub = greatest(coalesce(p_cost_rub, 0), 0),
    findings_count = greatest(coalesce(p_findings_count, 0), 0),
    latency_ms = greatest(coalesce(p_latency_ms, 0), 0)
  where id = p_id;
$$;

revoke all on function public.reserve_schematic_check(
  uuid, text, text, int, int, int, text, text, int, numeric,
  int, int, int, numeric, int
) from public, anon, authenticated;
revoke all on function public.finalize_schematic_check(
  uuid, text, text, jsonb, int, int, int, numeric, int, int
) from public, anon, authenticated;
grant execute on function public.reserve_schematic_check(
  uuid, text, text, int, int, int, text, text, int, numeric,
  int, int, int, numeric, int
) to service_role;
grant execute on function public.finalize_schematic_check(
  uuid, text, text, jsonb, int, int, int, numeric, int, int
) to service_role;
