import {
  getNextDeptInPipeline,
  resolveDepartmentRouting,
  type AuthorityTier,
  type DepartmentId,
} from '../../shared/departments';
import {
  CONTAMINATION_CATEGORIES,
  type Category,
  type FtkReading,
  type HotspotAlert,
  type Lineman,
  type LogEvent,
  type Priority,
  type PublicAdvisory,
  type Status,
  type TurbidityLevel,
} from '../../shared/types';
import { VIJAYAPURA_TALUKS, type AreaType } from '../../shared/vijayapura';
import type { OfficerRow } from '../types';
import { hmacHex } from './crypto';
import { ApiError } from './errors';
import { computeOverviewStats, filterAndPaginateReports, isReportOverdue, resolveReportDeptFields, type Repo } from './repo';

/**
 * Local-only Vijayapura District preview store persisted in Miniflare R2 (`_dev/vijayapura-v4.json`),
 * used strictly on `localhost` before real Supabase credentials are added to `.dev.vars`.
 * Seeds ALL 13 taluks with linemen + phone numbers, 2 jurisdiction-scoped officer accounts
 * (District Executive Engineer + Basavana Bagewadi Taluk Officer), realistic reports (with SLA & FTK),
 * and an active bilingual official advisory.
 */
const STATE_KEY = '_dev/vijayapura-v4.json';
const LOCAL_OFFICER_PASS = 'JalMitra@2026';

interface StoredLog {
  event: LogEvent;
  actor: 'citizen' | 'officer';
  actor_name: string | null;
  note: string | null;
  department?: DepartmentId | null;
  to_department?: DepartmentId | null;
  tier?: AuthorityTier | null;
  created_at: string;
}

interface StoredOfficer extends OfficerRow {
  failed_attempts: number;
  locked_until: string | null;
}

interface StoredLineman {
  id: string;
  name: string;
  phone: string;
  taluk_id: string;
  ulb_id: string | null;
  department?: DepartmentId | null;
  active: boolean;
}

interface StoredReport {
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
  description: string | null;
  landmark: string | null;
  lat: number | null;
  lng: number | null;
  gps_exact: boolean;
  photo_keys: string[];
  reporter_name?: string | null;
  phone_masked?: string | null;
  resolution_photo_key: string | null;
  ftk_ph: number | null;
  ftk_chlorine_ppm: number | null;
  ftk_turbidity: TurbidityLevel | null;
  ftk_lab_sample_id: string | null;
  phone_hash: string;
  status: Status;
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
  resolved_at: string | null;
  confirmed_at: string | null;
  logs: StoredLog[];
}

interface DevState {
  linemen: StoredLineman[];
  officers: StoredOfficer[];
  advisories: PublicAdvisory[];
  reports: StoredReport[];
}

function makeFtk(r: StoredReport): FtkReading | null {
  if (
    r.ftk_ph === null &&
    r.ftk_chlorine_ppm === null &&
    r.ftk_turbidity === null &&
    r.ftk_lab_sample_id === null
  ) {
    return null;
  }
  return {
    ph: r.ftk_ph,
    chlorine_ppm: r.ftk_chlorine_ppm,
    turbidity: r.ftk_turbidity,
    lab_sample_id: r.ftk_lab_sample_id,
  };
}

function initialSeed(demoPhoneHash: string): DevState {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();
  const hoursFrom = (createdHoursAgo: number, slaHours: number) =>
    new Date(now - createdHoursAgo * 3_600_000 + slaHours * 3_600_000).toISOString();

  return {
    linemen: [
      { id: '11111111-1111-4111-8111-111111111101', name: 'Mallikarjun Biradar', phone: '+91-9845011001', taluk_id: 'vijayapura', ulb_id: 'vijayapura-cc', active: true },
      { id: '11111111-1111-4111-8111-111111111102', name: 'Sangamesh Patil', phone: '+91-9845011002', taluk_id: 'basavana-bagewadi', ulb_id: 'basavana-bagewadi-tmc', active: true },
      { id: '11111111-1111-4111-8111-111111111103', name: 'Siddappa Kori', phone: '+91-9845011003', taluk_id: 'basavana-bagewadi', ulb_id: 'managuli-tp', active: true },
      { id: '11111111-1111-4111-8111-111111111104', name: 'Basavaraj Nadagouda', phone: '+91-9845011004', taluk_id: 'muddebihal', ulb_id: 'muddebihal-tmc', active: true },
      { id: '11111111-1111-4111-8111-111111111105', name: 'Shivanand Koujalgi', phone: '+91-9845011005', taluk_id: 'indi', ulb_id: 'indi-tmc', active: true },
      { id: '11111111-1111-4111-8111-111111111106', name: 'Mahantesh Hipparagi', phone: '+91-9845011006', taluk_id: 'sindagi', ulb_id: 'sindagi-tmc', active: true },
      { id: '11111111-1111-4111-8111-111111111107', name: 'Iranna Kulkarni', phone: '+91-9845011007', taluk_id: 'talikoti', ulb_id: 'talikoti-tmc', active: true },
      { id: '11111111-1111-4111-8111-111111111108', name: 'Sharanappa Hugar', phone: '+91-9845011008', taluk_id: 'almel', ulb_id: 'almel-tp', active: true },
      { id: '11111111-1111-4111-8111-111111111109', name: 'Prakash Chavan', phone: '+91-9845011009', taluk_id: 'chadchan', ulb_id: 'chadchan-tp', active: true },
      { id: '11111111-1111-4111-8111-111111111110', name: 'Ningappa Angadi', phone: '+91-9845011010', taluk_id: 'devara-hipparagi', ulb_id: 'devara-hipparagi-tp', active: true },
      { id: '11111111-1111-4111-8111-111111111111', name: 'Vithal Jamadar', phone: '+91-9845011011', taluk_id: 'kolhar', ulb_id: 'kolhar-tp', active: true },
      { id: '11111111-1111-4111-8111-111111111112', name: 'Hanamantappa Pujari', phone: '+91-9845011012', taluk_id: 'nidagundi', ulb_id: 'nidagundi-tp', active: true },
      { id: '11111111-1111-4111-8111-111111111113', name: 'Gururaj Deshmukh', phone: '+91-9845011013', taluk_id: 'tikota', ulb_id: 'tikota-tp', department: 'ulb_water', active: true },
      { id: '11111111-1111-4111-8111-111111111114', name: 'Rajashekhar Teli', phone: '+91-9845011014', taluk_id: 'babaleshwar', ulb_id: 'babaleshwar-tp', department: 'ulb_water', active: true },
      { id: '11111111-1111-4111-8111-111111111115', name: 'Saddam Shekh (UGD Crew)', phone: '+91-9845011015', taluk_id: 'vijayapura', ulb_id: 'vijayapura-cc', department: 'ugd_sanitation', active: true },
      { id: '11111111-1111-4111-8111-111111111116', name: 'Anitha Rathod (FTK Lab Tech)', phone: '+91-9845011016', taluk_id: 'vijayapura', ulb_id: null, department: 'water_lab', active: true },
      { id: '11111111-1111-4111-8111-111111111117', name: 'Bhimanna Naik (Rural Waterman)', phone: '+91-9845011017', taluk_id: 'vijayapura', ulb_id: null, department: 'rdwsd_gp', active: true },
    ],
    officers: [
      {
        id: '00000000-0000-4000-8000-000000000001',
        email: 'pdo@jalmitra.local',
        full_name: 'S. M. Kulkarni',
        designation: 'Executive Engineer · Vijayapura District',
        role: 'district_admin',
        department: null,
        taluk_id: null,
        ulb_id: null,
        active: true,
        failed_attempts: 0,
        locked_until: null,
      },
      {
        id: '00000000-0000-4000-8000-000000000002',
        email: 'bagewadi@jalmitra.local',
        full_name: 'R. B. Desai',
        designation: 'Department Water Officer · Vijayapura District',
        role: 'district_admin',
        department: null,
        taluk_id: null,
        ulb_id: null,
        active: true,
        failed_attempts: 0,
        locked_until: null,
      },
      {
        id: '00000000-0000-4000-8000-000000000003',
        email: 'kuwsdb@jalmitra.local',
        full_name: 'Suresh M. Tangolli',
        designation: 'Executive Engineer · KUWSDB & Urban Water',
        role: 'district_admin',
        department: 'ulb_water',
        taluk_id: null,
        ulb_id: null,
        active: true,
        failed_attempts: 0,
        locked_until: null,
      },
      {
        id: '00000000-0000-4000-8000-000000000004',
        email: 'rdwsd@jalmitra.local',
        full_name: 'M. G. Biradar',
        designation: 'Executive Engineer · RDWSD & Gram Panchayat (Rural)',
        role: 'district_admin',
        department: 'rdwsd_gp',
        taluk_id: null,
        ulb_id: null,
        active: true,
        failed_attempts: 0,
        locked_until: null,
      },
      {
        id: '00000000-0000-4000-8000-000000000005',
        email: 'lab@jalmitra.local',
        full_name: 'Dr. Kavita Kulkarni',
        designation: 'District Chemist · RDW&SD Water Quality Lab',
        role: 'district_admin',
        department: 'water_lab',
        taluk_id: null,
        ulb_id: null,
        active: true,
        failed_attempts: 0,
        locked_until: null,
      },
      {
        id: '00000000-0000-4000-8000-000000000006',
        email: 'ugd@jalmitra.local',
        full_name: 'Shekhar S. Mali',
        designation: 'UGD & Sanitation Wing · Vijayapura',
        role: 'district_admin',
        department: 'ugd_sanitation',
        taluk_id: null,
        ulb_id: null,
        active: true,
        failed_attempts: 0,
        locked_until: null,
      },
      {
        id: '00000000-0000-4000-8000-000000000099',
        email: 'scoped-taluk@jalmitra.local',
        full_name: 'Taluk Scoped Test Officer',
        designation: 'Taluk Water Officer · Basavana Bagewadi',
        role: 'taluk_officer',
        department: null,
        taluk_id: 'basavana-bagewadi',
        ulb_id: null,
        active: true,
        failed_attempts: 0,
        locked_until: null,
      },
    ],
    advisories: [],
    reports: [
      {
        ticket_id: 'JM-7K4Q2X',
        location_key: 'urban:vijayapura:vijayapura-cc:ward-12',
        taluk_id: 'vijayapura',
        area_type: 'urban',
        ulb_id: 'vijayapura-cc',
        ward_no: 12,
        village_name: null,
        category: 'muddy_water',
        priority: 'high',
        sla_due_at: hoursFrom(5, 24),
        description: 'Muddy brownish water in morning supply near Gol Gumbaz cross line.',
        landmark: 'Near Station Road 3rd Cross, Vijayapura',
        lat: 16.8288,
        lng: 75.7241,
        gps_exact: true,
        photo_keys: [],
        resolution_photo_key: null,
        ftk_ph: null,
        ftk_chlorine_ppm: null,
        ftk_turbidity: null,
        ftk_lab_sample_id: null,
        phone_hash: demoPhoneHash,
        status: 'reported',
        assigned_to: null,
        officer_remark: null,
        created_at: hoursAgo(5),
        updated_at: hoursAgo(5),
        resolved_at: null,
        confirmed_at: null,
        logs: [{ event: 'created', actor: 'citizen', actor_name: null, note: null, created_at: hoursAgo(5) }],
      },
      {
        ticket_id: 'JM-9M3P5R',
        location_key: 'urban:vijayapura:vijayapura-cc:ward-12',
        taluk_id: 'vijayapura',
        area_type: 'urban',
        ulb_id: 'vijayapura-cc',
        ward_no: 12,
        village_name: null,
        category: 'sewage_mixing',
        priority: 'critical',
        sla_due_at: hoursFrom(16, 12), // 4h overdue!
        description: 'Drainage seepage noticed near underground drinking water valve.',
        landmark: 'Behind Govt. Boys High School, Ward 12',
        lat: 16.8297,
        lng: 75.7218,
        gps_exact: true,
        photo_keys: [],
        resolution_photo_key: null,
        ftk_ph: 6.4,
        ftk_chlorine_ppm: 0.0,
        ftk_turbidity: 'high',
        ftk_lab_sample_id: 'VJP-LAB-2026-412',
        phone_hash: 'a'.repeat(64),
        status: 'in_progress',
        assigned_to: '11111111-1111-4111-8111-111111111101',
        officer_remark: 'Lineman Mallikarjun Biradar dispatched; isolated branch valve and sent water sample VJP-LAB-2026-412.',
        created_at: hoursAgo(16),
        updated_at: hoursAgo(12),
        resolved_at: null,
        confirmed_at: null,
        logs: [
          { event: 'created', actor: 'citizen', actor_name: null, note: null, created_at: hoursAgo(16) },
          {
            event: 'in_progress',
            actor: 'officer',
            actor_name: 'S. M. Kulkarni',
            note: 'Lineman Mallikarjun Biradar dispatched; isolated branch valve and sent water sample VJP-LAB-2026-412.',
            created_at: hoursAgo(12),
          },
        ],
      },
      {
        ticket_id: 'JM-4W8N6T',
        location_key: 'urban:vijayapura:vijayapura-cc:ward-12',
        taluk_id: 'vijayapura',
        area_type: 'urban',
        ulb_id: 'vijayapura-cc',
        ward_no: 12,
        village_name: null,
        category: 'bad_smell_taste',
        priority: 'high',
        sla_due_at: hoursFrom(26, 24), // 2h overdue!
        description: 'Foul smell in tap water across 5 houses on the lane.',
        landmark: 'Jadar Galli Corner, Ward 12',
        lat: 16.8311,
        lng: 75.7229,
        gps_exact: true,
        photo_keys: [],
        resolution_photo_key: null,
        ftk_ph: null,
        ftk_chlorine_ppm: null,
        ftk_turbidity: null,
        ftk_lab_sample_id: null,
        phone_hash: 'b'.repeat(64),
        status: 'reported',
        assigned_to: null,
        officer_remark: null,
        created_at: hoursAgo(26),
        updated_at: hoursAgo(26),
        resolved_at: null,
        confirmed_at: null,
        logs: [{ event: 'created', actor: 'citizen', actor_name: null, note: null, created_at: hoursAgo(26) }],
      },
      {
        ticket_id: 'JM-6D2L8P',
        location_key: 'urban:basavana-bagewadi:managuli-tp:ward-5',
        taluk_id: 'basavana-bagewadi',
        area_type: 'urban',
        ulb_id: 'managuli-tp',
        ward_no: 5,
        village_name: null,
        category: 'tank_contamination',
        priority: 'critical',
        sla_due_at: hoursFrom(30, 12),
        description: 'Overhead water tank cover damaged after windstorm; debris entering supply.',
        landmark: 'Managuli Main Overhead Tank, Ward 5',
        lat: 16.6581,
        lng: 75.8174,
        gps_exact: true,
        photo_keys: [],
        resolution_photo_key: null,
        ftk_ph: null,
        ftk_chlorine_ppm: null,
        ftk_turbidity: null,
        ftk_lab_sample_id: null,
        phone_hash: 'c'.repeat(64),
        status: 'in_progress',
        assigned_to: '11111111-1111-4111-8111-111111111103',
        officer_remark: 'Siddappa Kori assigned for tank draining, bleaching, and cover replacement.',
        created_at: hoursAgo(30),
        updated_at: hoursAgo(22),
        resolved_at: null,
        confirmed_at: null,
        logs: [
          { event: 'created', actor: 'citizen', actor_name: null, note: null, created_at: hoursAgo(30) },
          {
            event: 'in_progress',
            actor: 'officer',
            actor_name: 'R. B. Desai',
            note: 'Siddappa Kori assigned for tank draining, bleaching, and cover replacement.',
            created_at: hoursAgo(22),
          },
        ],
      },
      {
        ticket_id: 'JM-2H6V8C',
        location_key: 'rural:vijayapura:tidagundi',
        taluk_id: 'vijayapura',
        area_type: 'rural',
        ulb_id: null,
        ward_no: null,
        village_name: 'Tidagundi',
        category: 'pipe_leak',
        priority: 'normal',
        sla_due_at: hoursFrom(50, 48),
        description: 'Main JJM PVC distribution line leaking near Gram Panchayat office.',
        landmark: 'Near Tidagundi Gram Panchayat Office, NH-50',
        lat: 16.9562,
        lng: 75.7418,
        gps_exact: true,
        photo_keys: [],
        resolution_photo_key: null,
        ftk_ph: 7.3,
        ftk_chlorine_ppm: 0.35,
        ftk_turbidity: 'clear',
        ftk_lab_sample_id: 'JJM-FTK-TDG-09',
        phone_hash: demoPhoneHash,
        status: 'resolved',
        assigned_to: '11111111-1111-4111-8111-111111111101',
        officer_remark: 'Replaced cracked 90mm HDPE coupler, flushed pipeline, and chlorinated village OHT (0.35 mg/L residual chlorine confirmed).',
        created_at: hoursAgo(50),
        updated_at: hoursAgo(18),
        resolved_at: hoursAgo(18),
        confirmed_at: null,
        logs: [
          { event: 'created', actor: 'citizen', actor_name: null, note: null, created_at: hoursAgo(50) },
          {
            event: 'in_progress',
            actor: 'officer',
            actor_name: 'S. M. Kulkarni',
            note: 'Assigned Mallikarjun Biradar to repair main riser near Tidagundi GP.',
            created_at: hoursAgo(42),
          },
          {
            event: 'resolved',
            actor: 'officer',
            actor_name: 'S. M. Kulkarni',
            note: 'Replaced cracked 90mm HDPE coupler, flushed pipeline, and chlorinated village OHT (0.35 mg/L residual chlorine confirmed).',
            created_at: hoursAgo(18),
          },
        ],
      },
    ],
  };
}

async function constantTimeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  return crypto.subtle.timingSafeEqual(ha, hb);
}

export function createLocalDevRepo(env: Env): Repo {
  async function load(): Promise<DevState> {
    const existing = await env.MEDIA.get(STATE_KEY);
    if (existing) {
      const state = (await existing.json()) as DevState;
      let dirty = false;

      for (const off of state.officers) {
        if (off.department === undefined) {
          off.department = null;
          dirty = true;
        }
        if (
          (off.email === 'bagewadi@jalmitra.local' || off.email === 'pdo@jalmitra.local') &&
          (off.role !== 'district_admin' || off.taluk_id !== null || off.ulb_id !== null)
        ) {
          off.role = 'district_admin';
          off.taluk_id = null;
          off.ulb_id = null;
          off.designation = 'Department Water Officer · Vijayapura District';
          dirty = true;
        }
      }

      const requiredOfficers: StoredOfficer[] = [
        {
          id: '00000000-0000-4000-8000-000000000003',
          email: 'kuwsdb@jalmitra.local',
          full_name: 'Suresh M. Tangolli',
          designation: 'Executive Engineer · KUWSDB & Urban Water',
          role: 'district_admin',
          department: 'ulb_water',
          taluk_id: null,
          ulb_id: null,
          active: true,
          failed_attempts: 0,
          locked_until: null,
        },
        {
          id: '00000000-0000-4000-8000-000000000004',
          email: 'rdwsd@jalmitra.local',
          full_name: 'M. G. Biradar',
          designation: 'Executive Engineer · RDWSD & Gram Panchayat (Rural)',
          role: 'district_admin',
          department: 'rdwsd_gp',
          taluk_id: null,
          ulb_id: null,
          active: true,
          failed_attempts: 0,
          locked_until: null,
        },
        {
          id: '00000000-0000-4000-8000-000000000005',
          email: 'lab@jalmitra.local',
          full_name: 'Dr. Kavita Kulkarni',
          designation: 'District Chemist · RDW&SD Water Quality Lab',
          role: 'district_admin',
          department: 'water_lab',
          taluk_id: null,
          ulb_id: null,
          active: true,
          failed_attempts: 0,
          locked_until: null,
        },
        {
          id: '00000000-0000-4000-8000-000000000006',
          email: 'ugd@jalmitra.local',
          full_name: 'Shekhar S. Mali',
          designation: 'UGD & Sanitation Wing · Vijayapura',
          role: 'district_admin',
          department: 'ugd_sanitation',
          taluk_id: null,
          ulb_id: null,
          active: true,
          failed_attempts: 0,
          locked_until: null,
        },
        {
          id: '00000000-0000-4000-8000-000000000099',
          email: 'scoped-taluk@jalmitra.local',
          full_name: 'Taluk Scoped Test Officer',
          designation: 'Taluk Water Officer · Basavana Bagewadi',
          role: 'taluk_officer',
          department: null,
          taluk_id: 'basavana-bagewadi',
          ulb_id: null,
          active: true,
          failed_attempts: 0,
          locked_until: null,
        },
      ];
      for (const reqOff of requiredOfficers) {
        if (!state.officers.some((o) => o.email === reqOff.email)) {
          state.officers.push(reqOff);
          dirty = true;
        }
      }

      const specialistWorkers: StoredLineman[] = [
        { id: '11111111-1111-4111-8111-111111111115', name: 'Saddam Shekh (UGD Crew)', phone: '+91-9845011015', taluk_id: 'vijayapura', ulb_id: 'vijayapura-cc', department: 'ugd_sanitation', active: true },
        { id: '11111111-1111-4111-8111-111111111116', name: 'Anitha Rathod (FTK Lab Tech)', phone: '+91-9845011016', taluk_id: 'vijayapura', ulb_id: null, department: 'water_lab', active: true },
        { id: '11111111-1111-4111-8111-111111111117', name: 'Bhimanna Naik (Rural Waterman)', phone: '+91-9845011017', taluk_id: 'vijayapura', ulb_id: null, department: 'rdwsd_gp', active: true },
      ];
      for (const sw of specialistWorkers) {
        if (!state.linemen.some((l) => l.id === sw.id)) {
          state.linemen.push(sw);
          dirty = true;
        }
      }

      // Ensure all 14 core taluk linemen are active if an older session deactivated Basavana Bagewadi workers
      for (const lm of state.linemen) {
        if (lm.id.startsWith('11111111-1111-4111-8111-1111111111') && !lm.active) {
          lm.active = true;
          dirty = true;
        }
      }

      for (const r of state.reports) {
        if (!r.primary_dept || !r.current_dept || !r.dept_pipeline || !r.authority_tier) {
          const plan = resolveDepartmentRouting(r.area_type, r.category);
          r.primary_dept = plan.primary_dept;
          r.current_dept = plan.current_dept;
          r.next_dept = r.status === 'resolved' || r.status === 'confirmed' || r.status === 'rejected' ? null : plan.next_dept;
          r.dept_pipeline = plan.dept_pipeline;
          r.authority_tier = plan.authority_tier;
          dirty = true;
        }
      }

      for (const a of state.advisories) {
        if (a.id === 'aaaa0000-0000-4000-8000-000000000001' && a.active) {
          a.active = false;
          dirty = true;
        }
      }

      if (dirty) await save(state);
      return state;
    }
    const demoPhoneHash = await hmacHex(env.PHONE_PEPPER, '919876543210');
    const seeded = initialSeed(demoPhoneHash);
    await save(seeded);
    return seeded;
  }

  async function save(state: DevState): Promise<void> {
    await env.MEDIA.put(STATE_KEY, JSON.stringify(state), {
      httpMetadata: { contentType: 'application/json' },
    });
  }

  return {
    async getPublicStatus(threshold, days) {
      const state = await load();
      const cutoff = Date.now() - days * 86_400_000;
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);

      // Fixed: ONLY unresolved ('reported' | 'in_progress') contamination reports trigger hotspots!
      const clusterMap = new Map<string, StoredReport[]>();
      for (const r of state.reports) {
        if (
          (r.status === 'reported' || r.status === 'in_progress') &&
          CONTAMINATION_CATEGORIES.includes(r.category) &&
          new Date(r.created_at).getTime() > cutoff
        ) {
          const arr = clusterMap.get(r.location_key) ?? [];
          arr.push(r);
          clusterMap.set(r.location_key, arr);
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

      const taluks = VIJAYAPURA_TALUKS.map((t) => ({
        taluk_id: t.id,
        open: state.reports.filter(
          (r) => r.taluk_id === t.id && (r.status === 'reported' || r.status === 'in_progress'),
        ).length,
        alerts: alerts.filter((a) => a.taluk_id === t.id).length,
      }));

      const open_total = state.reports.filter((r) => r.status === 'reported' || r.status === 'in_progress').length;
      const resolved_month = state.reports.filter(
        (r) =>
          (r.status === 'resolved' || r.status === 'confirmed') &&
          r.resolved_at !== null &&
          new Date(r.resolved_at).getTime() >= monthStart.getTime(),
      ).length;

      return {
        taluks,
        alerts,
        advisories: state.advisories.filter((a) => a.active),
        open_total,
        resolved_month,
      };
    },

    async createReport(input) {
      const state = await load();
      if (state.reports.some((r) => r.ticket_id === input.ticket)) return 'collision';

      const now = Date.now();
      const recentByPhone = state.reports.filter(
        (r) => r.phone_hash === input.phone_hash && now - new Date(r.created_at).getTime() < 86_400_000,
      );
      if (recentByPhone.length >= 5) throw new ApiError(429, 'REPORT_LIMIT');

      const duplicate = state.reports.some(
        (r) =>
          r.phone_hash === input.phone_hash &&
          r.location_key === input.location_key &&
          r.category === input.category &&
          (r.status === 'reported' || r.status === 'in_progress') &&
          now - new Date(r.created_at).getTime() < 7_200_000,
      );
      if (duplicate) throw new ApiError(409, 'DUPLICATE_REPORT');

      const iso = new Date(now).toISOString();
      const slaDue = new Date(now + input.sla_hours * 3_600_000).toISOString();
      state.reports.unshift({
        ticket_id: input.ticket,
        location_key: input.location_key,
        taluk_id: input.taluk_id,
        area_type: input.area_type,
        ulb_id: input.ulb_id,
        ward_no: input.ward_no,
        village_name: input.village_name,
        category: input.category,
        priority: input.priority,
        sla_due_at: slaDue,
        description: input.description,
        landmark: input.landmark,
        lat: input.lat,
        lng: input.lng,
        gps_exact: input.gps_exact,
        photo_keys: input.photo_keys,
        reporter_name: input.reporter_name,
        phone_masked: input.phone_masked,
        resolution_photo_key: null,
        ftk_ph: null,
        ftk_chlorine_ppm: null,
        ftk_turbidity: null,
        ftk_lab_sample_id: null,
        phone_hash: input.phone_hash,
        status: 'reported',
        assigned_to: null,
        officer_remark: null,
        primary_dept: input.primary_dept,
        current_dept: input.current_dept,
        next_dept: input.next_dept,
        dept_pipeline: input.dept_pipeline,
        authority_tier: input.authority_tier,
        escalated_at: null,
        handoff_note: null,
        created_at: iso,
        updated_at: iso,
        resolved_at: null,
        confirmed_at: null,
        logs: [
          {
            event: 'created',
            actor: 'citizen',
            actor_name: null,
            note: null,
            department: input.current_dept,
            to_department: null,
            tier: input.authority_tier,
            created_at: iso,
          },
        ],
      });
      await save(state);
      return 'ok';
    },

    async getTrackedReport(ticket) {
      const state = await load();
      const r = state.reports.find((item) => item.ticket_id === ticket);
      if (!r) return null;
      const lm = r.assigned_to ? state.linemen.find((l) => l.id === r.assigned_to) : null;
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
        ftk: makeFtk(r),
        assigned_lineman_name: lm?.name ?? null,
        assigned_lineman_phone: lm?.phone ?? null,
        officer_remark: r.officer_remark,
        ...dept,
        created_at: r.created_at,
        updated_at: r.updated_at,
        timeline: r.logs.map(({ event, actor, note, department, to_department, tier, created_at }) => ({
          event,
          actor,
          note,
          department: department ?? null,
          to_department: to_department ?? null,
          tier: tier ?? null,
          created_at,
        })),
      };
    },

    async getReportPhotoKeys(ticket) {
      const state = await load();
      return state.reports.find((r) => r.ticket_id === ticket)?.photo_keys ?? [];
    },

    async getResolutionPhotoKey(ticket) {
      const state = await load();
      return state.reports.find((r) => r.ticket_id === ticket)?.resolution_photo_key ?? null;
    },

    async findTicketsByPhone(phoneHash, talukId) {
      const state = await load();
      const matches = [];
      for (const r of state.reports) {
        if ((!talukId || r.taluk_id === talukId) && (await constantTimeEqual(r.phone_hash, phoneHash))) {
          matches.push({
            ticket_id: r.ticket_id,
            location_key: r.location_key,
            taluk_id: r.taluk_id,
            area_type: r.area_type,
            ulb_id: r.ulb_id,
            ward_no: r.ward_no,
            village_name: r.village_name,
            category: r.category,
            status: r.status,
            priority: r.priority,
            current_dept: resolveReportDeptFields(r).current_dept,
            authority_tier: resolveReportDeptFields(r).authority_tier,
            created_at: r.created_at,
          });
        }
      }
      matches.sort((a, b) => b.created_at.localeCompare(a.created_at));
      return matches.slice(0, 20);
    },

    async citizenRespond(ticket, phoneHash, action, note) {
      const state = await load();
      const r = state.reports.find((item) => item.ticket_id === ticket);
      if (!r || !(await constantTimeEqual(r.phone_hash, phoneHash))) {
        throw new ApiError(404, 'NOT_FOUND');
      }
      if (r.status !== 'resolved') throw new ApiError(409, 'INVALID_STATE');

      const iso = new Date().toISOString();
      if (action === 'confirm') {
        r.status = 'confirmed';
        r.confirmed_at = iso;
        r.updated_at = iso;
        r.logs.push({ event: 'confirmed', actor: 'citizen', actor_name: null, note, created_at: iso });
      } else {
        r.status = 'in_progress';
        r.resolved_at = null;
        r.updated_at = iso;
        r.logs.push({ event: 'reopened', actor: 'citizen', actor_name: null, note, created_at: iso });
      }
      await save(state);
      return r.status;
    },

    async authenticateOfficer(email, password) {
      const state = await load();
      const officer = state.officers.find((o) => o.email === email) ?? null;
      const locked = officer?.locked_until ? new Date(officer.locked_until).getTime() > Date.now() : false;
      const passOk = await constantTimeEqual(password, LOCAL_OFFICER_PASS);

      if (!officer || !passOk || !officer.active || locked) {
        if (officer && !locked) {
          const attempts = officer.failed_attempts + 1;
          const lock = attempts >= 5;
          officer.failed_attempts = lock ? 0 : attempts;
          officer.locked_until = lock ? new Date(Date.now() + 15 * 60_000).toISOString() : null;
          await save(state);
        }
        throw new ApiError(401, 'INVALID_CREDENTIALS');
      }

      officer.failed_attempts = 0;
      officer.locked_until = null;
      await save(state);
      const { failed_attempts: _f, locked_until: _l, ...row } = officer;
      return row;
    },

    async getActiveOfficer(id) {
      const state = await load();
      const officer = state.officers.find((o) => o.id === id && o.active);
      if (!officer) return null;
      const { failed_attempts: _f, locked_until: _l, ...row } = officer;
      return row;
    },

    async getOverview(scope, threshold, days) {
      const state = await load();
      const scopedReports = state.reports.filter(
        (r) =>
          (!scope.taluk_id || r.taluk_id === scope.taluk_id) &&
          (!scope.ulb_id || r.ulb_id === scope.ulb_id) &&
          (!scope.department || resolveReportDeptFields(r).current_dept === scope.department),
      );
      const scopedLinemen = state.linemen.filter(
        (l) => l.active && (!scope.taluk_id || l.taluk_id === scope.taluk_id),
      );
      const scopedAdvisories = state.advisories.filter(
        (a) => a.active && (!scope.taluk_id || a.taluk_id === scope.taluk_id),
      );
      return computeOverviewStats(scopedReports, scopedLinemen, scopedAdvisories, scope, threshold, days);
    },

    async listLinemen(scope, includeInactive) {
      const state = await load();
      const loadById = new Map<string, number>();
      for (const r of state.reports) {
        if ((r.status === 'reported' || r.status === 'in_progress') && r.assigned_to) {
          loadById.set(r.assigned_to, (loadById.get(r.assigned_to) ?? 0) + 1);
        }
      }
      return state.linemen
        .filter((l) => (!scope.taluk_id || l.taluk_id === scope.taluk_id) && (includeInactive || l.active))
        .sort((a, b) => a.name.localeCompare(b.name))
        .map<Lineman>((l) => ({ ...l, department: l.department ?? null, open_count: loadById.get(l.id) ?? 0 }));
    },

    async createLineman(input) {
      const state = await load();
      const item: StoredLineman = {
        id: crypto.randomUUID(),
        name: input.name,
        phone: input.phone,
        taluk_id: input.taluk_id,
        ulb_id: input.ulb_id,
        department: input.department,
        active: true,
      };
      state.linemen.push(item);
      await save(state);
      return { ...item, department: item.department ?? null, open_count: 0 };
    },

    async patchLineman(id, scope, patch) {
      const state = await load();
      const item = state.linemen.find((l) => l.id === id);
      if (!item) throw new ApiError(404, 'NOT_FOUND');
      if (scope.taluk_id && item.taluk_id !== scope.taluk_id) {
        throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
      }
      if (patch.name !== undefined) item.name = patch.name;
      if (patch.phone !== undefined) item.phone = patch.phone;
      if (patch.active !== undefined) item.active = patch.active;
      await save(state);
      const open_count = state.reports.filter(
        (r) => r.assigned_to === id && (r.status === 'reported' || r.status === 'in_progress'),
      ).length;
      return { ...item, department: item.department ?? null, open_count };
    },

    async deleteLineman(id, scope) {
      const state = await load();
      const idx = state.linemen.findIndex((l) => l.id === id);
      if (idx === -1) throw new ApiError(404, 'NOT_FOUND');
      const item = state.linemen[idx]!;
      if (scope.taluk_id && item.taluk_id !== scope.taluk_id) {
        throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
      }
      for (const r of state.reports) {
        if (r.assigned_to === id && (r.status === 'reported' || r.status === 'in_progress')) {
          r.assigned_to = null;
        }
      }
      state.linemen.splice(idx, 1);
      await save(state);
    },

    async listAdminReports(params) {
      const state = await load();
      let scoped = state.reports;
      if (params.taluk) scoped = scoped.filter((r) => r.taluk_id === params.taluk);
      if (params.ulb) scoped = scoped.filter((r) => r.ulb_id === params.ulb);
      if (params.location) scoped = scoped.filter((r) => r.location_key === params.location);
      if (params.area_type !== 'all') scoped = scoped.filter((r) => r.area_type === params.area_type);
      if (params.category !== 'all') scoped = scoped.filter((r) => r.category === params.category);
      if (params.department !== 'all') {
        scoped = scoped.filter((r) => resolveReportDeptFields(r).current_dept === params.department);
      }
      if (params.assignee) scoped = scoped.filter((r) => r.assigned_to === params.assignee);

      const lmMap = new Map(state.linemen.map((l) => [l.id, l.name]));
      return filterAndPaginateReports(scoped, params, lmMap);
    },

    async getAdminReport(ticket) {
      const state = await load();
      const r = state.reports.find((item) => item.ticket_id === ticket);
      if (!r) return null;
      const lm = r.assigned_to ? state.linemen.find((l) => l.id === r.assigned_to) : null;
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
        overdue: isReportOverdue(r.status, r.sla_due_at),
        status: r.status,
        description: r.description,
        landmark: r.landmark,
        lat: r.lat,
        lng: r.lng,
        gps_exact: r.gps_exact,
        has_photo: (r.photo_keys ?? []).length > 0,
        has_resolution_photo: r.resolution_photo_key !== null,
        assigned_to: r.assigned_to,
        assigned_name: lm?.name ?? null,
        officer_remark: r.officer_remark,
        ...dept,
        created_at: r.created_at,
        updated_at: r.updated_at,
        photo_urls: (r.photo_keys ?? []).map((k) => `/api/admin/media/${k}`),
        reporter_name: r.reporter_name ?? null,
        resolution_photo_url: r.resolution_photo_key ? `/api/admin/media/${r.resolution_photo_key}` : null,
        ftk: makeFtk(r),
        timeline: r.logs,
      };
    },

    async updateReport(params) {
      const state = await load();
      const r = state.reports.find((item) => item.ticket_id === params.ticket);
      if (!r) throw new ApiError(404, 'NOT_FOUND');

      const trimmed = params.remark.trim();
      if (trimmed.length < 3) throw new ApiError(400, 'VALIDATION', ['remark']);

      if (params.assignee_id && !state.linemen.some((l) => l.id === params.assignee_id && l.active)) {
        throw new ApiError(400, 'INVALID_ASSIGNEE');
      }

      const deptState = resolveReportDeptFields(r);
      const fromDept = deptState.current_dept;
      let nextStatus: Status;
      let logEvent: LogEvent;
      let toDept: DepartmentId | null = null;
      let logTier: AuthorityTier = deptState.authority_tier;

      if (params.action === 'start') {
        if (r.status !== 'reported' && r.status !== 'in_progress') throw new ApiError(409, 'INVALID_TRANSITION');
        if (!params.assignee_id && !r.assigned_to) throw new ApiError(400, 'ASSIGNEE_REQUIRED');
        nextStatus = 'in_progress';
        logEvent = r.status === 'reported' ? 'in_progress' : 'progress_note';
      } else if (params.action === 'progress') {
        if (r.status !== 'in_progress' && r.status !== 'reported') throw new ApiError(409, 'INVALID_TRANSITION');
        nextStatus = 'in_progress';
        logEvent = 'progress_note';
      } else if (params.action === 'handoff') {
        if (r.status !== 'in_progress' && r.status !== 'reported') throw new ApiError(409, 'INVALID_TRANSITION');
        if (!params.target_dept) throw new ApiError(400, 'VALIDATION', ['target_dept']);
        nextStatus = 'in_progress';
        logEvent = 'handoff';
        toDept = params.target_dept;
        r.current_dept = params.target_dept;
        r.dept_pipeline = deptState.dept_pipeline.includes(params.target_dept)
          ? deptState.dept_pipeline
          : [...deptState.dept_pipeline, params.target_dept];
        r.next_dept = getNextDeptInPipeline(r.dept_pipeline, params.target_dept);
        r.handoff_note = trimmed;
      } else if (params.action === 'escalate') {
        if (r.status !== 'reported' && r.status !== 'in_progress') throw new ApiError(409, 'INVALID_TRANSITION');
        nextStatus = r.status;
        logEvent = 'escalated';
        const nextTier = Math.min(3, params.target_tier ?? deptState.authority_tier + 1) as AuthorityTier;
        r.authority_tier = nextTier;
        r.escalated_at = new Date().toISOString();
        logTier = nextTier;
      } else if (params.action === 'resolve') {
        if (r.status !== 'in_progress' && r.status !== 'reported') throw new ApiError(409, 'INVALID_TRANSITION');
        nextStatus = 'resolved';
        logEvent = 'resolved';
        r.next_dept = null;
      } else {
        if (r.status !== 'reported' && r.status !== 'in_progress') throw new ApiError(409, 'INVALID_TRANSITION');
        nextStatus = 'rejected';
        logEvent = 'rejected';
        r.next_dept = null;
      }

      const iso = new Date().toISOString();
      r.status = nextStatus;
      r.assigned_to = params.assignee_id ?? r.assigned_to;
      r.officer_remark = trimmed;
      if (params.resolution_photo_key) r.resolution_photo_key = params.resolution_photo_key;
      if (params.ftk_ph !== undefined) r.ftk_ph = params.ftk_ph;
      if (params.ftk_chlorine_ppm !== undefined) r.ftk_chlorine_ppm = params.ftk_chlorine_ppm;
      if (params.ftk_turbidity !== undefined) r.ftk_turbidity = params.ftk_turbidity;
      if (params.ftk_lab_sample_id !== undefined) r.ftk_lab_sample_id = params.ftk_lab_sample_id;
      r.updated_at = iso;
      if (nextStatus === 'resolved') r.resolved_at = iso;

      r.logs.push({
        event: logEvent,
        actor: 'officer',
        actor_name: params.officer_name.slice(0, 80),
        note: trimmed,
        department: fromDept,
        to_department: toDept,
        tier: logTier,
        created_at: iso,
      });
      await save(state);
    },

    async listAdvisories(scope) {
      const state = await load();
      return state.advisories
        .filter((a) => !scope.taluk_id || a.taluk_id === scope.taluk_id)
        .sort((a, b) => Number(b.active) - Number(a.active) || b.created_at.localeCompare(a.created_at));
    },

    async createAdvisory(input) {
      const state = await load();
      const item: PublicAdvisory = {
        id: crypto.randomUUID(),
        taluk_id: input.taluk_id,
        location_key: input.location_key,
        severity: input.severity,
        title_en: input.title_en,
        title_kn: input.title_kn,
        body_en: input.body_en,
        body_kn: input.body_kn,
        active: true,
        published_by: input.published_by,
        created_at: new Date().toISOString(),
        cleared_at: null,
        clearance_note: null,
      };
      state.advisories.unshift(item);
      await save(state);
      return item;
    },

    async clearAdvisory(id, scope, clearanceNote) {
      const state = await load();
      const item = state.advisories.find((a) => a.id === id);
      if (!item) throw new ApiError(404, 'NOT_FOUND');
      if (scope.taluk_id && item.taluk_id !== scope.taluk_id) {
        throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
      }
      if (!item.active) throw new ApiError(409, 'INVALID_STATE');
      item.active = false;
      item.cleared_at = new Date().toISOString();
      item.clearance_note = clearanceNote;
      await save(state);
      return item;
    },
  };
}
