import type { Context } from 'hono';
import {
  DEPARTMENTS,
  resolveDepartmentRouting,
  type AuthorityTier,
  type DepartmentId,
} from '../../shared/departments';
import {
  CATEGORIES,
  CONTAMINATION_CATEGORIES,
  STATUSES,
  type AdminOverviewStats,
  type AdminReportDetail,
  type AdminReportList,
  type AdminReportSummary,
  type AdvisorySeverity,
  type Category,
  type CitizenTicketSummary,
  type FtkReading,
  type HotspotAlert,
  type Lineman,
  type OfficerRole,
  type Priority,
  type PublicAdvisory,
  type PublicStatus,
  type Status,
  type TimelineEntry,
  type TrackedReport,
  type TurbidityLevel,
} from '../../shared/types';
import { VIJAYAPURA_TALUKS, type AreaType } from '../../shared/vijayapura';
import type { AppEnv, OfficerRow } from '../types';
import { getDb, rpcToken } from './db';
import { ApiError } from './errors';
import { createLocalDevRepo } from './local-dev-repo';

export interface CreateReportInput {
  ticket: string;
  location_key: string;
  taluk_id: string;
  area_type: AreaType;
  ulb_id: string | null;
  ward_no: number | null;
  village_name: string | null;
  category: Category;
  priority: Priority;
  sla_hours: number;
  description: string | null;
  landmark: string | null;
  lat: number | null;
  lng: number | null;
  gps_exact: boolean;
  photo_keys: string[];
  reporter_name: string | null;
  phone_hash: string;
  phone_masked: string;
  primary_dept: DepartmentId;
  current_dept: DepartmentId;
  next_dept: DepartmentId | null;
  dept_pipeline: DepartmentId[];
  authority_tier: AuthorityTier;
}

export interface ListReportsParams {
  q?: string;
  taluk?: string;
  ulb?: string;
  location?: string;
  area_type: 'all' | 'urban' | 'rural';
  category: 'all' | Category;
  department: 'all' | DepartmentId;
  assignee?: string;
  status: 'all' | 'open' | 'overdue' | Status;
  sort: 'urgent' | 'newest' | 'oldest';
  page: number;
  page_size: number;
}

export interface UpdateReportParams {
  ticket: string;
  officer_name: string;
  action: 'start' | 'progress' | 'handoff' | 'escalate' | 'resolve' | 'reject';
  assignee_id?: string;
  target_dept?: DepartmentId;
  target_tier?: AuthorityTier;
  remark: string;
  resolution_photo_key?: string | null;
  ftk_ph?: number;
  ftk_chlorine_ppm?: number;
  ftk_turbidity?: TurbidityLevel;
  ftk_lab_sample_id?: string;
}

export interface JurisdictionScope {
  taluk_id: string | null;
  ulb_id: string | null;
  department?: DepartmentId | null;
}

export interface Repo {
  getPublicStatus(threshold: number, days: number): Promise<PublicStatus>;
  createReport(input: CreateReportInput): Promise<'ok' | 'collision'>;
  getTrackedReport(ticket: string): Promise<TrackedReport | null>;
  getReportPhotoKeys(ticket: string): Promise<string[]>;
  getResolutionPhotoKey(ticket: string): Promise<string | null>;
  findTicketsByPhone(phoneHash: string, talukId?: string): Promise<CitizenTicketSummary[]>;
  citizenRespond(ticket: string, phoneHash: string, action: 'confirm' | 'reopen', note: string | null): Promise<string>;
  authenticateOfficer(email: string, password: string): Promise<OfficerRow>;
  getActiveOfficer(id: string): Promise<OfficerRow | null>;
  getOverview(scope: JurisdictionScope, threshold: number, days: number): Promise<AdminOverviewStats>;
  listLinemen(scope: JurisdictionScope, includeInactive: boolean): Promise<Lineman[]>;
  createLineman(input: {
    name: string;
    phone: string;
    taluk_id: string;
    ulb_id: string | null;
    department: DepartmentId | null;
  }): Promise<Lineman>;
  patchLineman(id: string, scope: JurisdictionScope, patch: { name?: string; phone?: string; active?: boolean }): Promise<Lineman>;
  deleteLineman(id: string, scope: JurisdictionScope): Promise<void>;
  listAdminReports(params: ListReportsParams): Promise<AdminReportList>;
  getAdminReport(ticket: string): Promise<AdminReportDetail | null>;
  updateReport(params: UpdateReportParams): Promise<void>;
  listAdvisories(scope: JurisdictionScope): Promise<PublicAdvisory[]>;
  createAdvisory(input: {
    taluk_id: string;
    location_key: string | null;
    severity: AdvisorySeverity;
    title_en: string;
    title_kn: string | null;
    body_en: string;
    body_kn: string | null;
    published_by: string;
  }): Promise<PublicAdvisory>;
  clearAdvisory(id: string, scope: JurisdictionScope, clearanceNote: string): Promise<PublicAdvisory>;
}

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

const SUMMARY_COLUMNS =
  'ticket_id,location_key,taluk_id,area_type,ulb_id,ward_no,village_name,category,priority,sla_due_at,status,description,landmark,lat,lng,gps_exact,photo_keys,resolution_photo_key,assigned_to,officer_remark,primary_dept,current_dept,next_dept,dept_pipeline,authority_tier,escalated_at,handoff_note,created_at,updated_at';

interface RawReportRow {
  id?: string;
  ticket_id: string;
  location_key: string;
  taluk_id: string;
  area_type: AreaType;
  ulb_id: string | null;
  ward_no: number | null;
  village_name: string | null;
  category: Category;
  priority: Priority;
  sla_due_at: string;
  status: Status;
  description: string | null;
  landmark: string | null;
  lat: number | null;
  lng: number | null;
  gps_exact: boolean;
  photo_keys: string[];
  reporter_name?: string | null;
  phone_masked?: string | null;
  resolution_photo_key: string | null;
  ftk_ph?: number | null;
  ftk_chlorine_ppm?: number | null;
  ftk_turbidity?: TurbidityLevel | null;
  ftk_lab_sample_id?: string | null;
  assigned_to: string | null;
  officer_remark: string | null;
  primary_dept?: DepartmentId;
  current_dept?: DepartmentId;
  next_dept?: DepartmentId | null;
  dept_pipeline?: DepartmentId[];
  authority_tier?: AuthorityTier;
  escalated_at?: string | null;
  handoff_note?: string | null;
  created_at: string;
  updated_at: string;
  resolved_at?: string | null;
}

export function resolveReportDeptFields(
  row: Pick<
    RawReportRow,
    'area_type' | 'category' | 'primary_dept' | 'current_dept' | 'next_dept' | 'dept_pipeline' | 'authority_tier' | 'escalated_at' | 'handoff_note'
  >,
) {
  const fallback = resolveDepartmentRouting(row.area_type, row.category);
  const dept_pipeline =
    Array.isArray(row.dept_pipeline) && row.dept_pipeline.length > 0 ? row.dept_pipeline : fallback.dept_pipeline;
  const primary_dept = row.primary_dept ?? fallback.primary_dept;
  const current_dept = row.current_dept ?? fallback.current_dept;
  const next_dept = row.next_dept !== undefined ? row.next_dept : fallback.next_dept;
  const authority_tier = row.authority_tier ?? fallback.authority_tier;
  return {
    primary_dept,
    current_dept,
    next_dept,
    dept_pipeline,
    authority_tier,
    escalated_at: row.escalated_at ?? null,
    handoff_note: row.handoff_note ?? null,
  };
}

export function isReportOverdue(status: Status, slaDueAt: string, nowMs = Date.now()): boolean {
  return (status === 'reported' || status === 'in_progress') && nowMs > new Date(slaDueAt).getTime();
}

function buildFtk(row: Pick<RawReportRow, 'ftk_ph' | 'ftk_chlorine_ppm' | 'ftk_turbidity' | 'ftk_lab_sample_id'>): FtkReading | null {
  const ph = row.ftk_ph !== undefined && row.ftk_ph !== null ? Number(row.ftk_ph) : null;
  const chlorine = row.ftk_chlorine_ppm !== undefined && row.ftk_chlorine_ppm !== null ? Number(row.ftk_chlorine_ppm) : null;
  const turbidity = row.ftk_turbidity ?? null;
  const labId = row.ftk_lab_sample_id ?? null;
  if (ph === null && chlorine === null && turbidity === null && labId === null) return null;
  return { ph, chlorine_ppm: chlorine, turbidity, lab_sample_id: labId };
}

const PRIORITY_RANK: Record<Priority, number> = { critical: 0, high: 1, normal: 2 };

export function sortReports<T extends { status: Status; priority: Priority; sla_due_at: string; created_at: string }>(
  items: T[],
  sort: 'urgent' | 'newest' | 'oldest',
): T[] {
  const now = Date.now();
  const copy = [...items];
  if (sort === 'newest') {
    return copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }
  if (sort === 'oldest') {
    return copy.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }
  return copy.sort((a, b) => {
    const ao = isReportOverdue(a.status, a.sla_due_at, now) ? 0 : 1;
    const bo = isReportOverdue(b.status, b.sla_due_at, now) ? 0 : 1;
    if (ao !== bo) return ao - bo;
    const ap = PRIORITY_RANK[a.priority];
    const bp = PRIORITY_RANK[b.priority];
    if (ap !== bp) return ap - bp;
    return new Date(a.sla_due_at).getTime() - new Date(b.sla_due_at).getTime();
  });
}

function toSummary(row: RawReportRow, linemanNameMap: Map<string, string>): AdminReportSummary {
  const dept = resolveReportDeptFields(row);
  return {
    ticket_id: row.ticket_id,
    location_key: row.location_key,
    taluk_id: row.taluk_id,
    area_type: row.area_type,
    ulb_id: row.ulb_id,
    ward_no: row.ward_no,
    village_name: row.village_name,
    category: row.category,
    priority: row.priority,
    sla_due_at: row.sla_due_at,
    overdue: isReportOverdue(row.status, row.sla_due_at),
    status: row.status,
    description: row.description,
    landmark: row.landmark,
    lat: row.lat,
    lng: row.lng,
    gps_exact: row.gps_exact,
    has_photo: (row.photo_keys ?? []).length > 0,
    has_resolution_photo: row.resolution_photo_key !== null,
    assigned_to: row.assigned_to,
    assigned_name: row.assigned_to ? (linemanNameMap.get(row.assigned_to) ?? null) : null,
    officer_remark: row.officer_remark,
    ...dept,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function createSupabaseRepo(env: Env): Repo {
  const db = getDb(env);

  async function linemanNameMap(): Promise<Map<string, string>> {
    const { data } = await db.from('linemen').select('id,name');
    return new Map(((data ?? []) as { id: string; name: string }[]).map((l) => [l.id, l.name]));
  }

  return {
    async getPublicStatus(threshold, days) {
      const { data, error } = await db.rpc('jm_public_status', {
        p_threshold: threshold,
        p_days: days,
      });
      if (error) throw error;
      return data as PublicStatus;
    },

    async createReport(input) {
      const { error } = await db.rpc('jm_create_report', {
        p_ticket: input.ticket,
        p_location_key: input.location_key,
        p_taluk_id: input.taluk_id,
        p_area_type: input.area_type,
        p_ulb_id: input.ulb_id,
        p_ward_no: input.ward_no,
        p_village_name: input.village_name,
        p_category: input.category,
        p_priority: input.priority,
        p_sla_hours: input.sla_hours,
        p_description: input.description,
        p_landmark: input.landmark,
        p_lat: input.lat,
        p_lng: input.lng,
        p_gps_exact: input.gps_exact,
        p_photo_keys: input.photo_keys,
        p_reporter_name: input.reporter_name,
        p_phone_hash: input.phone_hash,
        p_phone_masked: input.phone_masked,
        p_primary_dept: input.primary_dept,
        p_current_dept: input.current_dept,
        p_next_dept: input.next_dept,
        p_dept_pipeline: input.dept_pipeline,
        p_authority_tier: input.authority_tier,
      });
      if (!error) return 'ok';
      if (error.code === '23505') return 'collision';
      if (error.code === '23503' || error.code === '23514') {
        throw new ApiError(400, 'VALIDATION', ['location']);
      }
      const token = rpcToken(error, ['INVALID_LOCATION', 'RATE_LIMIT', 'DUPLICATE'] as const);
      if (token === 'INVALID_LOCATION') throw new ApiError(400, 'VALIDATION', ['location']);
      if (token === 'RATE_LIMIT') throw new ApiError(429, 'REPORT_LIMIT');
      if (token === 'DUPLICATE') throw new ApiError(409, 'DUPLICATE_REPORT');
      throw error;
    },

    async getTrackedReport(ticket) {
      const { data: report, error } = await db
        .from('reports')
        .select(
          'id,ticket_id,location_key,taluk_id,area_type,ulb_id,ward_no,village_name,category,priority,sla_due_at,status,description,landmark,reporter_name,phone_masked,photo_keys,resolution_photo_key,ftk_ph,ftk_chlorine_ppm,ftk_turbidity,ftk_lab_sample_id,assigned_to,officer_remark,primary_dept,current_dept,next_dept,dept_pipeline,authority_tier,escalated_at,handoff_note,created_at,updated_at',
        )
        .eq('ticket_id', ticket)
        .maybeSingle();
      if (error) throw error;
      if (!report) return null;

      const [logsRes, linemanRes] = await Promise.all([
        db
          .from('report_logs')
          .select('event,actor,note,department,to_department,tier,created_at')
          .eq('report_id', report.id)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
        report.assigned_to
          ? db.from('linemen').select('name,phone').eq('id', report.assigned_to).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (logsRes.error) throw logsRes.error;

      const r = report as unknown as RawReportRow;
      const lm = linemanRes.data as { name: string; phone: string } | null;
      const dept = resolveReportDeptFields(r);

      return {
        ticket_id: r.ticket_id,
        location_key: r.location_key,
        taluk_id: r.taluk_id,
        area_type: r.area_type,
        ulb_id: r.ulb_id,
        ward_no: r.ward_no,
        village_name: r.village_name,
        category: r.category,
        priority: r.priority,
        sla_due_at: r.sla_due_at,
        status: r.status,
        description: r.description,
        landmark: r.landmark,
        reporter_name: r.reporter_name ?? null,
        phone_masked: r.phone_masked ?? null,
        has_photo: (r.photo_keys ?? []).length > 0,
        photo_urls: (r.photo_keys ?? []).map((_, idx) => `/api/track/${encodeURIComponent(r.ticket_id)}/photo/${idx}`),
        has_resolution_photo: r.resolution_photo_key !== null,
        resolution_photo_url: r.resolution_photo_key ? `/api/track/${encodeURIComponent(r.ticket_id)}/resolution-photo` : null,
        ftk: buildFtk(r),
        assigned_lineman_name: lm?.name ?? null,
        assigned_lineman_phone: lm?.phone ?? null,
        officer_remark: r.officer_remark,
        ...dept,
        created_at: r.created_at,
        updated_at: r.updated_at,
        timeline: (logsRes.data ?? []) as TimelineEntry[],
      };
    },

    async getReportPhotoKeys(ticket) {
      const { data, error } = await db
        .from('reports')
        .select('photo_keys')
        .eq('ticket_id', ticket)
        .maybeSingle();
      if (error) throw error;
      return (data as { photo_keys: string[] | null } | null)?.photo_keys ?? [];
    },

    async getResolutionPhotoKey(ticket) {
      const { data, error } = await db
        .from('reports')
        .select('resolution_photo_key')
        .eq('ticket_id', ticket)
        .maybeSingle();
      if (error) throw error;
      return (data as { resolution_photo_key: string | null } | null)?.resolution_photo_key ?? null;
    },

    async findTicketsByPhone(phoneHash, talukId) {
      let q = db
        .from('reports')
        .select(
          'ticket_id,location_key,taluk_id,area_type,ulb_id,ward_no,village_name,category,status,priority,current_dept,authority_tier,created_at',
        )
        .eq('phone_hash', phoneHash);
      if (talukId) q = q.eq('taluk_id', talukId);
      const { data, error } = await q.order('created_at', { ascending: false }).limit(20);
      if (error) throw error;
      return (data ?? []) as CitizenTicketSummary[];
    },

    async citizenRespond(ticket, phoneHash, action, note) {
      const { data, error } = await db.rpc('jm_citizen_respond', {
        p_ticket: ticket,
        p_phone_hash: phoneHash,
        p_action: action,
        p_note: note,
      });
      const token = rpcToken(error, ['NOT_FOUND', 'INVALID_STATE'] as const);
      if (token === 'NOT_FOUND') throw new ApiError(404, 'NOT_FOUND');
      if (token === 'INVALID_STATE') throw new ApiError(409, 'INVALID_STATE');
      if (error) throw error;
      return data as string;
    },

    async authenticateOfficer(email, password) {
      const { data: officer } = await db
        .from('officers')
        .select('id,auth_user_id,email,full_name,designation,role,department,taluk_id,ulb_id,active,failed_attempts,locked_until')
        .eq('email', email)
        .maybeSingle();

      const locked = officer?.locked_until ? new Date(officer.locked_until).getTime() > Date.now() : false;

      const authResponse = await fetch(`${env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
        method: 'POST',
        headers: { apikey: env.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      let authUserId: string | null = null;
      if (authResponse.ok) {
        const body = (await authResponse.json().catch(() => null)) as { user?: { id?: string } } | null;
        authUserId = body?.user?.id ?? null;
      } else {
        await authResponse.body?.cancel();
      }

      const ok = Boolean(officer && officer.active && !locked && authUserId && authUserId === officer.auth_user_id);
      if (!ok || !officer) {
        if (officer && !locked) {
          const attempts = officer.failed_attempts + 1;
          const lock = attempts >= MAX_FAILED_LOGINS;
          await db
            .from('officers')
            .update({
              failed_attempts: lock ? 0 : attempts,
              locked_until: lock ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null,
            })
            .eq('id', officer.id);
        }
        console.warn(JSON.stringify({ message: 'login_failed', known_account: Boolean(officer), locked }));
        throw new ApiError(401, 'INVALID_CREDENTIALS');
      }

      await db
        .from('officers')
        .update({ failed_attempts: 0, locked_until: null, last_login_at: new Date().toISOString() })
        .eq('id', officer.id);

      return {
        id: officer.id,
        email: officer.email,
        full_name: officer.full_name,
        designation: officer.designation,
        role: officer.role as OfficerRole,
        department: (officer.department as DepartmentId | null) ?? null,
        taluk_id: officer.taluk_id,
        ulb_id: officer.ulb_id,
        active: officer.active,
      };
    },

    async getActiveOfficer(id) {
      const { data } = await db
        .from('officers')
        .select('id,email,full_name,designation,role,department,taluk_id,ulb_id,active')
        .eq('id', id)
        .maybeSingle();
      if (!data || !data.active) return null;
      return {
        ...(data as Omit<OfficerRow, 'department'>),
        department: ((data as { department?: DepartmentId | null }).department ?? null),
      };
    },

    async getOverview(scope, threshold, days) {
      let repQuery = db
        .from('reports')
        .select(
          'location_key,taluk_id,area_type,ulb_id,ward_no,village_name,category,priority,sla_due_at,status,primary_dept,current_dept,next_dept,dept_pipeline,authority_tier,created_at,resolved_at',
        );
      if (scope.taluk_id) repQuery = repQuery.eq('taluk_id', scope.taluk_id);
      if (scope.ulb_id) repQuery = repQuery.eq('ulb_id', scope.ulb_id);
      if (scope.department) repQuery = repQuery.eq('current_dept', scope.department);

      let lmQuery = db.from('linemen').select('taluk_id,active').eq('active', true);
      if (scope.taluk_id) lmQuery = lmQuery.eq('taluk_id', scope.taluk_id);

      let advQuery = db.from('advisories').select('*').eq('active', true).order('created_at', { ascending: false });
      if (scope.taluk_id) advQuery = advQuery.eq('taluk_id', scope.taluk_id);

      const [repRes, lmRes, advRes] = await Promise.all([repQuery, lmQuery, advQuery]);
      if (repRes.error) throw repRes.error;
      if (lmRes.error) throw lmRes.error;
      if (advRes.error) throw advRes.error;

      return computeOverviewStats(
        (repRes.data ?? []) as RawReportRow[],
        (lmRes.data ?? []) as { taluk_id: string }[],
        (advRes.data ?? []) as PublicAdvisory[],
        scope,
        threshold,
        days,
      );
    },

    async listLinemen(scope, includeInactive) {
      let q = db.from('linemen').select('id,name,phone,taluk_id,ulb_id,department,active').order('name');
      if (scope.taluk_id) q = q.eq('taluk_id', scope.taluk_id);
      if (!includeInactive) q = q.eq('active', true);

      let openQuery = db.from('reports').select('assigned_to').in('status', ['reported', 'in_progress']);
      if (scope.taluk_id) openQuery = openQuery.eq('taluk_id', scope.taluk_id);

      const [lmRes, openRes] = await Promise.all([q, openQuery]);
      if (lmRes.error) throw lmRes.error;
      if (openRes.error) throw openRes.error;

      const loadById = new Map<string, number>();
      for (const row of (openRes.data ?? []) as { assigned_to: string | null }[]) {
        if (row.assigned_to) loadById.set(row.assigned_to, (loadById.get(row.assigned_to) ?? 0) + 1);
      }

      return ((lmRes.data ?? []) as Omit<Lineman, 'open_count'>[]).map((l) => ({
        ...l,
        department: l.department ?? null,
        open_count: loadById.get(l.id) ?? 0,
      }));
    },

    async createLineman(input) {
      const { data, error } = await db
        .from('linemen')
        .insert({
          name: input.name,
          phone: input.phone,
          taluk_id: input.taluk_id,
          ulb_id: input.ulb_id,
          department: input.department,
          active: true,
        })
        .select('id,name,phone,taluk_id,ulb_id,department,active')
        .single();
      if (error) throw error;
      return { ...(data as Omit<Lineman, 'open_count'>), department: (data as Lineman).department ?? null, open_count: 0 };
    },

    async patchLineman(id, scope, patch) {
      const { data: existing, error: fetchErr } = await db
        .from('linemen')
        .select('id,taluk_id,ulb_id')
        .eq('id', id)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing) throw new ApiError(404, 'NOT_FOUND');
      if (scope.taluk_id && existing.taluk_id !== scope.taluk_id) {
        throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
      }

      const { data, error } = await db
        .from('linemen')
        .update(patch)
        .eq('id', id)
        .select('id,name,phone,taluk_id,ulb_id,active')
        .single();
      if (error) throw error;
      return { ...(data as Omit<Lineman, 'open_count'>), open_count: 0 };
    },

    async deleteLineman(id, scope) {
      const { data: existing, error: fetchErr } = await db
        .from('linemen')
        .select('id,taluk_id')
        .eq('id', id)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing) throw new ApiError(404, 'NOT_FOUND');
      if (scope.taluk_id && existing.taluk_id !== scope.taluk_id) {
        throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
      }
      await db.from('reports').update({ assigned_to: null }).eq('assigned_to', id).in('status', ['reported', 'in_progress']);
      const { error } = await db.from('linemen').delete().eq('id', id);
      if (error) throw error;
    },

    async listAdminReports(params) {
      let query = db.from('reports').select(SUMMARY_COLUMNS);
      if (params.taluk) query = query.eq('taluk_id', params.taluk);
      if (params.ulb) query = query.eq('ulb_id', params.ulb);
      if (params.location) query = query.eq('location_key', params.location);
      if (params.area_type !== 'all') query = query.eq('area_type', params.area_type);
      if (params.category !== 'all') query = query.eq('category', params.category);
      if (params.department !== 'all') query = query.eq('current_dept', params.department);
      if (params.assignee) query = query.eq('assigned_to', params.assignee);

      const [res, lmMap] = await Promise.all([query, linemanNameMap()]);
      if (res.error) throw res.error;
      const rows = (res.data ?? []) as RawReportRow[];
      return filterAndPaginateReports(rows, params, lmMap);
    },

    async getAdminReport(ticket) {
      const { data: report, error } = await db
        .from('reports')
        .select(`id,${SUMMARY_COLUMNS},reporter_name,ftk_ph,ftk_chlorine_ppm,ftk_turbidity,ftk_lab_sample_id`)
        .eq('ticket_id', ticket)
        .maybeSingle();
      if (error) throw error;
      if (!report) return null;

      const [logsRes, lmMap] = await Promise.all([
        db
          .from('report_logs')
          .select('event,actor,actor_name,note,department,to_department,tier,created_at')
          .eq('report_id', report.id)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
        linemanNameMap(),
      ]);
      if (logsRes.error) throw logsRes.error;

      const row = report as unknown as RawReportRow;
      return {
        ...toSummary(row, lmMap),
        photo_urls: (row.photo_keys ?? []).map((k) => `/api/admin/media/${k}`),
        reporter_name: row.reporter_name ?? null,
        resolution_photo_url: row.resolution_photo_key ? `/api/admin/media/${row.resolution_photo_key}` : null,
        ftk: buildFtk(row),
        timeline: (logsRes.data ?? []) as AdminReportDetail['timeline'],
      };
    },

    async updateReport(params) {
      const { error } = await db.rpc('jm_update_report', {
        p_ticket: params.ticket,
        p_officer_name: params.officer_name,
        p_action: params.action,
        p_assignee: params.assignee_id ?? null,
        p_remark: params.remark,
        p_resolution_photo_key: params.resolution_photo_key ?? null,
        p_ftk_ph: params.ftk_ph ?? null,
        p_ftk_chlorine_ppm: params.ftk_chlorine_ppm ?? null,
        p_ftk_turbidity: params.ftk_turbidity ?? null,
        p_ftk_lab_sample_id: params.ftk_lab_sample_id ?? null,
        p_target_dept: params.target_dept ?? null,
        p_target_tier: params.target_tier ?? null,
      });
      const token = rpcToken(error, [
        'NOT_FOUND',
        'REMARK_REQUIRED',
        'INVALID_TRANSITION',
        'INVALID_ASSIGNEE',
        'ASSIGNEE_REQUIRED',
      ] as const);
      if (token === 'NOT_FOUND') throw new ApiError(404, 'NOT_FOUND');
      if (token === 'INVALID_TRANSITION') throw new ApiError(409, 'INVALID_TRANSITION');
      if (token === 'REMARK_REQUIRED') throw new ApiError(400, 'VALIDATION', ['remark']);
      if (token === 'INVALID_ASSIGNEE' || token === 'ASSIGNEE_REQUIRED') throw new ApiError(400, token);
      if (error) throw error;
    },

    async listAdvisories(scope) {
      let q = db.from('advisories').select('*').order('active', { ascending: false }).order('created_at', { ascending: false }).limit(50);
      if (scope.taluk_id) q = q.eq('taluk_id', scope.taluk_id);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as PublicAdvisory[];
    },

    async createAdvisory(input) {
      const { data, error } = await db
        .from('advisories')
        .insert({
          taluk_id: input.taluk_id,
          location_key: input.location_key,
          severity: input.severity,
          title_en: input.title_en,
          title_kn: input.title_kn,
          body_en: input.body_en,
          body_kn: input.body_kn,
          published_by: input.published_by,
          active: true,
        })
        .select('*')
        .single();
      if (error) throw error;
      return data as PublicAdvisory;
    },

    async clearAdvisory(id, scope, clearanceNote) {
      const { data: existing, error: fetchErr } = await db
        .from('advisories')
        .select('id,taluk_id,active')
        .eq('id', id)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing) throw new ApiError(404, 'NOT_FOUND');
      if (scope.taluk_id && existing.taluk_id !== scope.taluk_id) {
        throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
      }
      if (!existing.active) throw new ApiError(409, 'INVALID_STATE');

      const { data, error } = await db
        .from('advisories')
        .update({ active: false, cleared_at: new Date().toISOString(), clearance_note: clearanceNote })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      return data as PublicAdvisory;
    },
  };
}

export function filterAndPaginateReports(
  allScoped: RawReportRow[],
  params: ListReportsParams,
  lmMap: Map<string, string>,
): AdminReportList {
  const q = params.q?.trim().toLowerCase() ?? '';
  const searchMatched = q
    ? allScoped.filter(
        (r) =>
          r.ticket_id.toLowerCase().includes(q) ||
          (r.landmark ?? '').toLowerCase().includes(q) ||
          (r.village_name ?? '').toLowerCase().includes(q) ||
          (r.description ?? '').toLowerCase().includes(q),
      )
    : allScoped;

  const now = Date.now();
  const counts = {
    reported: 0,
    in_progress: 0,
    resolved: 0,
    confirmed: 0,
    rejected: 0,
    overdue: 0,
  } as Record<Status, number> & { overdue: number };

  for (const r of searchMatched) {
    counts[r.status] += 1;
    if (isReportOverdue(r.status, r.sla_due_at, now)) counts.overdue += 1;
  }

  const statusMatched =
    params.status === 'all'
      ? searchMatched
      : params.status === 'open'
        ? searchMatched.filter((r) => r.status === 'reported' || r.status === 'in_progress')
        : params.status === 'overdue'
          ? searchMatched.filter((r) => isReportOverdue(r.status, r.sla_due_at, now))
          : searchMatched.filter((r) => r.status === params.status);

  const sorted = sortReports(statusMatched, params.sort);
  const start = (params.page - 1) * params.page_size;
  const pageItems = sorted.slice(start, start + params.page_size).map((r) => toSummary(r, lmMap));

  return { items: pageItems, total: sorted.length, counts };
}

export function computeOverviewStats(
  reports: Pick<
    RawReportRow,
    | 'location_key'
    | 'taluk_id'
    | 'area_type'
    | 'ulb_id'
    | 'ward_no'
    | 'village_name'
    | 'category'
    | 'priority'
    | 'sla_due_at'
    | 'status'
    | 'primary_dept'
    | 'current_dept'
    | 'next_dept'
    | 'dept_pipeline'
    | 'authority_tier'
    | 'created_at'
    | 'resolved_at'
  >[],
  activeLinemen: { taluk_id: string }[],
  activeAdvisories: PublicAdvisory[],
  scope: JurisdictionScope,
  threshold: number,
  days: number,
): AdminOverviewStats {
  const now = Date.now();
  const cutoff = now - days * 86_400_000;
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  let open_total = 0;
  let overdue_total = 0;
  let critical_open = 0;
  let resolved_month = 0;
  let resDurationSumMs = 0;
  let resDurationCount = 0;

  const by_status = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
  const by_category = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<Category, number>;
  const clusterMap = new Map<string, typeof reports>();

  for (const r of reports) {
    by_status[r.status] = (by_status[r.status] ?? 0) + 1;
    const isOpen = r.status === 'reported' || r.status === 'in_progress';
    if (isOpen) {
      open_total += 1;
      by_category[r.category] += 1;
      if (isReportOverdue(r.status, r.sla_due_at, now)) overdue_total += 1;
      if (r.priority === 'critical') critical_open += 1;
      if (CONTAMINATION_CATEGORIES.includes(r.category) && new Date(r.created_at).getTime() > cutoff) {
        const list = clusterMap.get(r.location_key) ?? [];
        list.push(r);
        clusterMap.set(r.location_key, list);
      }
    }
    if ((r.status === 'resolved' || r.status === 'confirmed') && r.resolved_at) {
      const resMs = new Date(r.resolved_at).getTime();
      if (resMs >= monthStart.getTime()) resolved_month += 1;
      const diff = resMs - new Date(r.created_at).getTime();
      if (diff >= 0) {
        resDurationSumMs += diff;
        resDurationCount += 1;
      }
    }
  }

  const alerts: HotspotAlert[] = [];
  for (const [location_key, items] of clusterMap.entries()) {
    if (items.length >= threshold) {
      const sample = items[0]!;
      const tally = new Map<Category, number>();
      for (const item of items) tally.set(item.category, (tally.get(item.category) ?? 0) + 1);
      const top_category = [...tally.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      alerts.push({
        location_key,
        taluk_id: sample.taluk_id,
        area_type: sample.area_type,
        ulb_id: sample.ulb_id,
        ward_no: sample.ward_no,
        village_name: sample.village_name,
        recent: items.length,
        top_category,
      });
    }
  }
  alerts.sort((a, b) => b.recent - a.recent);

  const visibleTaluks = scope.taluk_id
    ? VIJAYAPURA_TALUKS.filter((t) => t.id === scope.taluk_id)
    : VIJAYAPURA_TALUKS;

  const by_taluk = visibleTaluks.map((t) => {
    const tkReports = reports.filter((r) => r.taluk_id === t.id);
    const open = tkReports.filter((r) => r.status === 'reported' || r.status === 'in_progress');
    return {
      taluk_id: t.id,
      open: open.length,
      overdue: open.filter((r) => isReportOverdue(r.status, r.sla_due_at, now)).length,
      resolved_month: tkReports.filter(
        (r) =>
          (r.status === 'resolved' || r.status === 'confirmed') &&
          r.resolved_at &&
          new Date(r.resolved_at).getTime() >= monthStart.getTime(),
      ).length,
      alerts: alerts.filter((a) => a.taluk_id === t.id).length,
      linemen: activeLinemen.filter((l) => l.taluk_id === t.id).length,
    };
  });

  const by_department = DEPARTMENTS.map((dept) => {
    const deptOpen = reports.filter((r) => {
      const isOpen = r.status === 'reported' || r.status === 'in_progress';
      if (!isOpen) return false;
      return resolveReportDeptFields(r).current_dept === dept;
    });
    const handoffs_waiting = reports.filter((r) => {
      const isOpen = r.status === 'reported' || r.status === 'in_progress';
      if (!isOpen) return false;
      return resolveReportDeptFields(r).next_dept === dept;
    }).length;
    return {
      department: dept,
      open: deptOpen.length,
      overdue: deptOpen.filter((r) => isReportOverdue(r.status, r.sla_due_at, now)).length,
      handoffs_waiting,
    };
  });

  return {
    open_total,
    overdue_total,
    critical_open,
    resolved_month,
    avg_resolution_hours:
      resDurationCount > 0 ? Number((resDurationSumMs / resDurationCount / 3_600_000).toFixed(1)) : null,
    by_status,
    by_category,
    by_taluk,
    by_department,
    alerts,
    active_advisories: activeAdvisories,
  };
}

export function getRepo(c: Context<AppEnv>): Repo {
  const host = new URL(c.req.url).hostname;
  const isLocalhost = host === 'localhost' || host === '127.0.0.1';
  if (isLocalhost && c.env.SUPABASE_URL === 'https://placeholder.supabase.co') {
    return createLocalDevRepo(c.env);
  }
  return createSupabaseRepo(c.env);
}
