-- =============================================================================
-- Jal Mitra — Vijayapura District Database Schema (Supabase / PostgreSQL)
--
-- Covers all 13 Taluks, 15 Urban Local Bodies (CC / TMC / TP) with exact ward
-- bounds, rural villages/tandas, officer jurisdiction scoping, Before/After R2
-- photos, FTK water quality checks, SLA tracking, and public advisories.
--
-- SECURITY MODEL
--   * Browser NEVER talks to Supabase. Only the Cloudflare Worker connects.
--   * Row Level Security is enabled on EVERY table with NO public policies, and
--     all privileges are revoked from `anon` and `authenticated`.
--   * Citizen mobile numbers are never stored — only a keyed HMAC-SHA256 hash.
-- =============================================================================

create table public.taluks (
  id             text primary key check (id ~ '^[a-z0-9-]+$'),
  name_en        text not null check (char_length(name_en) between 2 and 80),
  name_kn        text not null check (char_length(name_kn) between 2 and 80),
  lat            double precision not null check (lat between -90 and 90),
  lng            double precision not null check (lng between -180 and 180),
  control_phone  text not null check (control_phone ~ '^[+0-9-]{8,20}$')
);

create table public.ulbs (
  id          text primary key check (id ~ '^[a-z0-9-]+$'),
  taluk_id    text not null references public.taluks (id),
  name_en     text not null check (char_length(name_en) between 2 and 100),
  name_kn     text not null check (char_length(name_kn) between 2 and 100),
  body_type   text not null check (body_type in ('CC', 'TMC', 'TP')),
  ward_count  smallint not null check (ward_count between 1 and 100),
  lat         double precision not null check (lat between -90 and 90),
  lng         double precision not null check (lng between -180 and 180)
);

create table public.linemen (
  id        uuid primary key default gen_random_uuid(),
  name      text not null check (char_length(name) between 2 and 80),
  phone     text not null check (phone ~ '^[+0-9-]{10,20}$'),
  taluk_id  text not null references public.taluks (id),
  ulb_id    text references public.ulbs (id),
  department text check (department is null or department in ('ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation')),
  active    boolean not null default true,
  created_at timestamptz not null default now()
);

create index linemen_taluk_active_idx on public.linemen (taluk_id, active);

-- Department staff allow-list with strict jurisdiction roles (credentials verified via Supabase Auth).
create table public.officers (
  id               uuid primary key default gen_random_uuid(),
  auth_user_id     uuid not null unique references auth.users (id) on delete cascade,
  email            text not null unique check (email = lower(email) and char_length(email) <= 254),
  full_name        text not null check (char_length(full_name) between 2 and 80),
  designation      text not null default 'Officer' check (char_length(designation) <= 80),
  role             text not null default 'district_admin'
                     check (role in ('district_admin', 'taluk_officer', 'ulb_officer')),
  department       text check (department is null or department in ('ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation')),
  taluk_id         text references public.taluks (id),
  ulb_id           text references public.ulbs (id),
  active           boolean not null default true,
  failed_attempts  integer not null default 0,
  locked_until     timestamptz,
  last_login_at    timestamptz,
  created_at       timestamptz not null default now(),
  constraint officers_jurisdiction_chk check (
    (role = 'district_admin' and taluk_id is null and ulb_id is null)
    or (role = 'taluk_officer' and taluk_id is not null and ulb_id is null)
    or (role = 'ulb_officer' and taluk_id is not null and ulb_id is not null)
  )
);

-- Water quality & supply reports across Urban Wards and Rural Villages/Tandas.
create table public.reports (
  id                    uuid primary key default gen_random_uuid(),
  ticket_id             text not null unique check (ticket_id ~ '^JM-[A-HJ-NP-Z2-9]{6}$'),
  location_key          text not null check (char_length(location_key) between 8 and 140),
  taluk_id              text not null references public.taluks (id),
  area_type             text not null check (area_type in ('urban', 'rural')),
  ulb_id                text references public.ulbs (id),
  ward_no               smallint check (ward_no is null or ward_no between 1 and 100),
  village_name          text check (village_name is null or char_length(village_name) between 2 and 80),
  category              text not null check (category in (
                          'muddy_water', 'bad_smell_taste', 'sewage_mixing',
                          'pipe_leak', 'tank_contamination', 'no_supply', 'other')),
  priority              text not null check (priority in ('critical', 'high', 'normal')),
  sla_due_at            timestamptz not null,
  description           text check (description is null or char_length(description) <= 500),
  landmark              text check (landmark is null or char_length(landmark) <= 120),
  lat                   double precision check (lat is null or lat between -90 and 90),
  lng                   double precision check (lng is null or lng between -180 and 180),
  gps_exact             boolean not null default false,
  photo_keys            text[] not null default '{}' check (cardinality(photo_keys) <= 4),
  reporter_name         text check (reporter_name is null or char_length(reporter_name) between 2 and 80),
  phone_masked          text check (phone_masked is null or char_length(phone_masked) <= 20),
  resolution_photo_key  text check (resolution_photo_key is null or resolution_photo_key ~ '^resolutions/[0-9a-f]{32}\.(jpg|png|webp)$'),
  ftk_ph                numeric(4,2) check (ftk_ph is null or ftk_ph between 0 and 14),
  ftk_chlorine_ppm      numeric(4,2) check (ftk_chlorine_ppm is null or ftk_chlorine_ppm between 0 and 10),
  ftk_turbidity         text check (ftk_turbidity is null or ftk_turbidity in ('clear', 'mild', 'high')),
  ftk_lab_sample_id     text check (ftk_lab_sample_id is null or char_length(ftk_lab_sample_id) <= 60),
  phone_hash            text not null check (char_length(phone_hash) = 64),
  status                text not null default 'reported'
                          check (status in ('reported', 'in_progress', 'resolved', 'confirmed', 'rejected')),
  assigned_to           uuid references public.linemen (id),
  officer_remark        text check (officer_remark is null or char_length(officer_remark) <= 500),
  primary_dept          text not null default 'ulb_water'
                          check (primary_dept in ('ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation')),
  current_dept          text not null default 'ulb_water'
                          check (current_dept in ('ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation')),
  next_dept             text check (next_dept is null or next_dept in ('ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation')),
  dept_pipeline         text[] not null default '{ulb_water}',
  authority_tier        smallint not null default 1 check (authority_tier between 1 and 3),
  escalated_at          timestamptz,
  handoff_note          text check (handoff_note is null or char_length(handoff_note) <= 500),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  resolved_at           timestamptz,
  confirmed_at          timestamptz,
  constraint reports_area_shape_chk check (
    (area_type = 'urban' and ulb_id is not null and ward_no is not null and village_name is null)
    or
    (area_type = 'rural' and village_name is not null and ulb_id is null and ward_no is null)
  )
);

create index reports_location_created_idx on public.reports (location_key, created_at desc);
create index reports_taluk_created_idx    on public.reports (taluk_id, created_at desc);
create index reports_status_sla_idx       on public.reports (status, sla_due_at asc);
create index reports_phone_created_idx    on public.reports (phone_hash, created_at desc);

create table public.report_logs (
  id          bigint generated always as identity primary key,
  report_id   uuid not null references public.reports (id) on delete cascade,
  event         text not null check (event in (
                  'created', 'in_progress', 'progress_note', 'handoff', 'escalated', 'resolved', 'confirmed', 'reopened', 'rejected')),
  actor         text not null check (actor in ('citizen', 'officer')),
  actor_name    text check (actor_name is null or char_length(actor_name) <= 80),
  note          text check (note is null or char_length(note) <= 500),
  department    text check (department is null or department in ('ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation')),
  to_department text check (to_department is null or to_department in ('ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation')),
  tier          smallint check (tier is null or tier between 1 and 3),
  created_at    timestamptz not null default now()
);

create index report_logs_report_idx on public.report_logs (report_id, created_at);

-- Official bilingual public water advisories published and cleared by department officers.
create table public.advisories (
  id              uuid primary key default gen_random_uuid(),
  taluk_id        text not null references public.taluks (id),
  location_key    text check (location_key is null or char_length(location_key) between 8 and 140),
  severity        text not null check (severity in ('boil_water', 'tanker_supply', 'advisory')),
  title_en        text not null check (char_length(title_en) between 4 and 140),
  title_kn        text check (title_kn is null or char_length(title_kn) <= 140),
  body_en         text not null check (char_length(body_en) between 10 and 600),
  body_kn         text check (body_kn is null or char_length(body_kn) <= 600),
  active          boolean not null default true,
  published_by    text not null check (char_length(published_by) between 2 and 80),
  created_at      timestamptz not null default now(),
  cleared_at      timestamptz,
  clearance_note  text check (clearance_note is null or char_length(clearance_note) <= 500)
);

create index advisories_active_created_idx on public.advisories (active, created_at desc);

-- Lock down direct public access (Worker service_role only).
alter table public.taluks      enable row level security;
alter table public.ulbs        enable row level security;
alter table public.linemen     enable row level security;
alter table public.officers    enable row level security;
alter table public.reports     enable row level security;
alter table public.report_logs enable row level security;
alter table public.advisories  enable row level security;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------- functions --

create or replace function public.jm_create_report(
  p_ticket        text,
  p_location_key  text,
  p_taluk_id      text,
  p_area_type     text,
  p_ulb_id        text,
  p_ward_no       smallint,
  p_village_name  text,
  p_category      text,
  p_priority      text,
  p_sla_hours     integer,
  p_description   text,
  p_landmark      text,
  p_lat           double precision,
  p_lng           double precision,
  p_gps_exact     boolean,
  p_photo_keys    text[],
  p_reporter_name   text,
  p_phone_hash      text,
  p_phone_masked    text default null,
  p_primary_dept    text default 'ulb_water',
  p_current_dept    text default 'ulb_water',
  p_next_dept       text default null,
  p_dept_pipeline   text[] default '{ulb_water}',
  p_authority_tier  smallint default 1
) returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_id uuid;
  v_max_ward smallint;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_phone_hash, 0));

  if p_area_type = 'urban' then
    select ward_count into v_max_ward from ulbs where id = p_ulb_id and taluk_id = p_taluk_id;
    if not found or p_ward_no < 1 or p_ward_no > v_max_ward then
      raise exception 'INVALID_LOCATION';
    end if;
  end if;

  if (select count(*) from reports
        where phone_hash = p_phone_hash and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'RATE_LIMIT';
  end if;

  if exists (select 1 from reports
               where phone_hash = p_phone_hash
                 and location_key = p_location_key
                 and category = p_category
                 and status in ('reported', 'in_progress')
                 and created_at > now() - interval '2 hours') then
    raise exception 'DUPLICATE';
  end if;

  insert into reports (
    ticket_id, location_key, taluk_id, area_type, ulb_id, ward_no, village_name,
    category, priority, sla_due_at, description, landmark, lat, lng, gps_exact, photo_keys,
    reporter_name, phone_hash, phone_masked,
    primary_dept, current_dept, next_dept, dept_pipeline, authority_tier
  )
  values (
    p_ticket, p_location_key, p_taluk_id, p_area_type, p_ulb_id, p_ward_no, p_village_name,
    p_category, p_priority, now() + make_interval(hours => p_sla_hours),
    p_description, p_landmark, p_lat, p_lng, p_gps_exact, coalesce(p_photo_keys, '{}'),
    p_reporter_name, p_phone_hash, p_phone_masked,
    p_primary_dept, p_current_dept, p_next_dept, coalesce(p_dept_pipeline, array[p_current_dept]), p_authority_tier
  )
  returning id into v_id;

  insert into report_logs (report_id, event, actor, department, tier)
  values (v_id, 'created', 'citizen', p_current_dept, p_authority_tier);
  return p_ticket;
end;
$$;

-- Full department state machine:
--   reported    -> in_progress (requires active assignee + remark) | rejected (remark)
--   in_progress -> in_progress (progress update / lineman reassignment + optional FTK)
--               -> resolved    (mandatory remark + optional After photo + optional FTK)
--               -> rejected    (mandatory remark)
create or replace function public.jm_update_report(
  p_ticket                text,
  p_officer_name          text,
  p_action                text,
  p_assignee              uuid,
  p_remark                text,
  p_resolution_photo_key  text,
  p_ftk_ph                numeric,
  p_ftk_chlorine_ppm      numeric,
  p_ftk_turbidity         text,
  p_ftk_lab_sample_id     text,
  p_target_dept           text default null,
  p_target_tier           smallint default null
) returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  r reports%rowtype;
  v_remark text := nullif(btrim(p_remark), '');
  v_next_status text;
  v_log_event text;
  v_next_dept_after text;
  v_idx integer;
  v_new_tier smallint := null;
begin
  select * into r from reports where ticket_id = p_ticket for update;
  if not found then raise exception 'NOT_FOUND'; end if;

  if v_remark is null or char_length(v_remark) < 3 then raise exception 'REMARK_REQUIRED'; end if;

  if p_assignee is not null
     and not exists (select 1 from linemen where id = p_assignee and active) then
    raise exception 'INVALID_ASSIGNEE';
  end if;

  if p_action = 'start' then
    if r.status not in ('reported', 'in_progress') then raise exception 'INVALID_TRANSITION'; end if;
    if coalesce(p_assignee, r.assigned_to) is null then raise exception 'ASSIGNEE_REQUIRED'; end if;
    v_next_status := 'in_progress';
    v_log_event := case when r.status = 'reported' then 'in_progress' else 'progress_note' end;
  elsif p_action = 'progress' then
    if r.status not in ('reported', 'in_progress') then raise exception 'INVALID_TRANSITION'; end if;
    v_next_status := 'in_progress';
    v_log_event := 'progress_note';
  elsif p_action = 'handoff' then
    if r.status not in ('reported', 'in_progress') then raise exception 'INVALID_TRANSITION'; end if;
    if p_target_dept is null or p_target_dept not in ('ulb_water', 'rdwsd_gp', 'water_lab', 'ugd_sanitation') then
      raise exception 'INVALID_TRANSITION';
    end if;
    v_next_status := 'in_progress';
    v_log_event := 'handoff';
    v_idx := array_position(r.dept_pipeline, p_target_dept);
    if v_idx is not null and v_idx < array_length(r.dept_pipeline, 1) then
      v_next_dept_after := r.dept_pipeline[v_idx + 1];
    else
      v_next_dept_after := null;
    end if;
  elsif p_action = 'escalate' then
    if r.status not in ('reported', 'in_progress') then raise exception 'INVALID_TRANSITION'; end if;
    v_new_tier := least(3, coalesce(p_target_tier, r.authority_tier + 1))::smallint;
    v_next_status := r.status;
    v_log_event := 'escalated';
  elsif p_action = 'resolve' then
    if r.status not in ('reported', 'in_progress') then raise exception 'INVALID_TRANSITION'; end if;
    v_next_status := 'resolved';
    v_log_event := 'resolved';
  elsif p_action = 'reject' then
    if r.status not in ('reported', 'in_progress') then raise exception 'INVALID_TRANSITION'; end if;
    v_next_status := 'rejected';
    v_log_event := 'rejected';
  else
    raise exception 'INVALID_TRANSITION';
  end if;

  update reports
     set status               = v_next_status,
         assigned_to          = coalesce(p_assignee, assigned_to),
         officer_remark       = v_remark,
         current_dept         = case when p_action = 'handoff' then p_target_dept else current_dept end,
         next_dept            = case
                                  when p_action = 'handoff' then v_next_dept_after
                                  when v_next_status in ('resolved', 'rejected') then null
                                  else next_dept
                                end,
         handoff_note         = case when p_action = 'handoff' then v_remark else handoff_note end,
         authority_tier       = coalesce(v_new_tier, authority_tier),
         escalated_at         = case when p_action = 'escalate' then now() else escalated_at end,
         resolution_photo_key = coalesce(p_resolution_photo_key, resolution_photo_key),
         ftk_ph               = coalesce(p_ftk_ph, ftk_ph),
         ftk_chlorine_ppm     = coalesce(p_ftk_chlorine_ppm, ftk_chlorine_ppm),
         ftk_turbidity        = coalesce(p_ftk_turbidity, ftk_turbidity),
         ftk_lab_sample_id    = coalesce(nullif(btrim(p_ftk_lab_sample_id), ''), ftk_lab_sample_id),
         updated_at           = now(),
         resolved_at          = case when v_next_status = 'resolved' then now() else resolved_at end
   where id = r.id;

  insert into report_logs (report_id, event, actor, actor_name, note, department, to_department, tier)
  values (
    r.id,
    v_log_event,
    'officer',
    left(p_officer_name, 80),
    v_remark,
    r.current_dept,
    case when p_action = 'handoff' then p_target_dept else null end,
    coalesce(v_new_tier, r.authority_tier)
  );
end;
$$;

create or replace function public.jm_citizen_respond(
  p_ticket      text,
  p_phone_hash  text,
  p_action      text,
  p_note        text
) returns text
language plpgsql
security invoker
set search_path = public
as $$
declare
  r reports%rowtype;
  v_note text := nullif(btrim(p_note), '');
begin
  select * into r from reports where ticket_id = p_ticket for update;
  if not found or r.phone_hash <> p_phone_hash then raise exception 'NOT_FOUND'; end if;
  if r.status <> 'resolved' then raise exception 'INVALID_STATE'; end if;

  if p_action = 'confirm' then
    update reports set status = 'confirmed', confirmed_at = now(), updated_at = now() where id = r.id;
    insert into report_logs (report_id, event, actor, note) values (r.id, 'confirmed', 'citizen', v_note);
    return 'confirmed';
  elsif p_action = 'reopen' then
    update reports set status = 'in_progress', resolved_at = null, updated_at = now() where id = r.id;
    insert into report_logs (report_id, event, actor, note) values (r.id, 'reopened', 'citizen', v_note);
    return 'in_progress';
  end if;

  raise exception 'INVALID_ACTION';
end;
$$;

-- District status:
--   * Hotspot clusters count ONLY active/unresolved ('reported', 'in_progress') contamination reports
--     in the last `p_days`, so fixing issues automatically clears the alert!
--   * Also returns active official bilingual advisories.
create or replace function public.jm_public_status(p_threshold integer, p_days integer)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with hotspots as (
    select location_key,
           taluk_id,
           area_type,
           ulb_id,
           ward_no,
           village_name,
           count(*)                                as recent,
           mode() within group (order by category) as top_category
      from reports
     where status in ('reported', 'in_progress')
       and category in ('muddy_water', 'bad_smell_taste', 'sewage_mixing', 'tank_contamination')
       and created_at > now() - make_interval(days => p_days)
     group by location_key, taluk_id, area_type, ulb_id, ward_no, village_name
    having count(*) >= p_threshold
  ),
  open_by_taluk as (
    select taluk_id, count(*) as open
      from reports
     where status in ('reported', 'in_progress')
     group by taluk_id
  ),
  alerts_by_taluk as (
    select taluk_id, count(*) as alerts
      from hotspots
     group by taluk_id
  )
  select jsonb_build_object(
    'taluks', coalesce((
      select jsonb_agg(jsonb_build_object(
               'taluk_id', t.id,
               'open', coalesce(ob.open, 0),
               'alerts', coalesce(ab.alerts, 0)
             ) order by t.name_en)
        from taluks t
        left join open_by_taluk ob on ob.taluk_id = t.id
        left join alerts_by_taluk ab on ab.taluk_id = t.id
    ), '[]'::jsonb),
    'alerts', coalesce((
      select jsonb_agg(jsonb_build_object(
               'location_key', h.location_key,
               'taluk_id', h.taluk_id,
               'area_type', h.area_type,
               'ulb_id', h.ulb_id,
               'ward_no', h.ward_no,
               'village_name', h.village_name,
               'recent', h.recent,
               'top_category', h.top_category
             ) order by h.recent desc)
        from hotspots h
    ), '[]'::jsonb),
    'advisories', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id,
               'taluk_id', a.taluk_id,
               'location_key', a.location_key,
               'severity', a.severity,
               'title_en', a.title_en,
               'title_kn', a.title_kn,
               'body_en', a.body_en,
               'body_kn', a.body_kn,
               'active', a.active,
               'published_by', a.published_by,
               'created_at', a.created_at,
               'cleared_at', a.cleared_at,
               'clearance_note', a.clearance_note
             ) order by a.created_at desc)
        from advisories a
       where a.active = true
    ), '[]'::jsonb),
    'open_total', (select count(*) from reports where status in ('reported', 'in_progress')),
    'resolved_month', (
      select count(*) from reports
       where status in ('resolved', 'confirmed')
         and resolved_at >= date_trunc('month', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata'
    )
  );
$$;

revoke execute on function public.jm_create_report(text, text, text, text, text, smallint, text, text, text, integer, text, text, double precision, double precision, boolean, text[], text, text, text, text, text, text, text[], smallint) from public, anon, authenticated;
revoke execute on function public.jm_update_report(text, text, text, uuid, text, text, numeric, numeric, text, text, text, smallint)                                                                          from public, anon, authenticated;
revoke execute on function public.jm_citizen_respond(text, text, text, text)                                                                                                                                    from public, anon, authenticated;
revoke execute on function public.jm_public_status(integer, integer)                                                                                                                                            from public, anon, authenticated;

grant execute on function public.jm_create_report(text, text, text, text, text, smallint, text, text, text, integer, text, text, double precision, double precision, boolean, text[], text, text, text, text, text, text, text[], smallint) to service_role;
grant execute on function public.jm_update_report(text, text, text, uuid, text, text, numeric, numeric, text, text, text, smallint)                                                                          to service_role;
grant execute on function public.jm_citizen_respond(text, text, text, text)                                                                                                                 to service_role;
grant execute on function public.jm_public_status(integer, integer)                                                                                                                         to service_role;
