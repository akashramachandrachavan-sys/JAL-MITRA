// Single source of truth shared by the Worker (validation) and the React app (UI).
import type { AuthorityTier, DepartmentId } from './departments';
import type { AreaType } from './vijayapura';

export const CATEGORIES = [
  'muddy_water',
  'bad_smell_taste',
  'sewage_mixing',
  'pipe_leak',
  'tank_contamination',
  'no_supply',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

/** Categories that count towards the ward/village hotspot rule (supply faults do not). */
export const CONTAMINATION_CATEGORIES: readonly Category[] = [
  'muddy_water',
  'bad_smell_taste',
  'sewage_mixing',
  'tank_contamination',
];

export const PRIORITIES = ['critical', 'high', 'normal'] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CATEGORY_SLA_HOURS: Record<Category, { priority: Priority; hours: number }> = {
  sewage_mixing: { priority: 'critical', hours: 12 },
  tank_contamination: { priority: 'critical', hours: 12 },
  muddy_water: { priority: 'high', hours: 24 },
  bad_smell_taste: { priority: 'high', hours: 24 },
  no_supply: { priority: 'normal', hours: 36 },
  pipe_leak: { priority: 'normal', hours: 48 },
  other: { priority: 'normal', hours: 48 },
};

export const STATUSES = ['reported', 'in_progress', 'resolved', 'confirmed', 'rejected'] as const;
export type Status = (typeof STATUSES)[number];

/** Four happy-path citizen tracking stages (rejected is rendered as a closed exception state). */
export const CITIZEN_STEPS = ['reported', 'in_progress', 'resolved', 'confirmed'] as const;

export type LogEvent =
  | 'created'
  | 'in_progress'
  | 'progress_note'
  | 'handoff'
  | 'escalated'
  | 'resolved'
  | 'confirmed'
  | 'reopened'
  | 'rejected';

export type OfficerRole = 'district_admin' | 'taluk_officer' | 'ulb_officer';

export type AdvisorySeverity = 'boil_water' | 'tanker_supply' | 'advisory';

export type TurbidityLevel = 'clear' | 'mild' | 'high';

export const TICKET_PATTERN = /^JM-[A-HJ-NP-Z2-9]{6}$/;

export const LIMITS = {
  description: 500,
  landmark: 120,
  remark: 500,
  note: 500,
  advisoryTitle: 140,
  advisoryBody: 600,
  photoBytes: 3 * 1024 * 1024,
  maxPhotos: 4,
  reporterName: 80,
} as const;

// ---- API shapes -------------------------------------------------------------

export interface FtkReading {
  ph: number | null;
  chlorine_ppm: number | null;
  turbidity: TurbidityLevel | null;
  lab_sample_id: string | null;
}

export interface ReportLocationFields {
  location_key: string;
  taluk_id: string;
  area_type: AreaType;
  ulb_id: string | null;
  ward_no: number | null;
  village_name: string | null;
}

export interface Meta {
  district: { en: string; kn: string };
  contacts: { lineman: string; pdo: string };
  hotspot: { threshold: number; days: number };
}

export interface HotspotAlert {
  location_key: string;
  taluk_id: string;
  area_type: AreaType;
  ulb_id: string | null;
  ward_no: number | null;
  village_name: string | null;
  recent: number;
  top_category: Category | null;
}

export interface PublicAdvisory {
  id: string;
  taluk_id: string;
  location_key: string | null;
  severity: AdvisorySeverity;
  title_en: string;
  title_kn: string | null;
  body_en: string;
  body_kn: string | null;
  active: boolean;
  published_by: string;
  created_at: string;
  cleared_at: string | null;
  clearance_note: string | null;
}

export interface TalukStatusSummary {
  taluk_id: string;
  open: number;
  alerts: number;
}

export interface PublicStatus {
  taluks: TalukStatusSummary[];
  alerts: HotspotAlert[];
  advisories: PublicAdvisory[];
  open_total: number;
  resolved_month: number;
}

export interface TimelineEntry {
  event: LogEvent;
  actor: 'citizen' | 'officer';
  note: string | null;
  created_at: string;
  department?: DepartmentId | null;
  to_department?: DepartmentId | null;
  tier?: AuthorityTier | null;
}

export interface ReportDepartmentState {
  primary_dept: DepartmentId;
  current_dept: DepartmentId;
  next_dept: DepartmentId | null;
  dept_pipeline: DepartmentId[];
  authority_tier: AuthorityTier;
  escalated_at: string | null;
  handoff_note: string | null;
}

export interface TrackedReport extends ReportLocationFields, ReportDepartmentState {
  ticket_id: string;
  category: Category;
  priority: Priority;
  sla_due_at: string;
  status: Status;
  description: string | null;
  landmark: string | null;
  reporter_name: string | null;
  phone_masked: string | null;
  has_photo: boolean;
  photo_urls: string[];
  has_resolution_photo: boolean;
  resolution_photo_url: string | null;
  ftk: FtkReading | null;
  assigned_lineman_name: string | null;
  assigned_lineman_phone: string | null;
  officer_remark: string | null;
  created_at: string;
  updated_at: string;
  timeline: TimelineEntry[];
}

export interface CitizenTicketSummary extends ReportLocationFields {
  ticket_id: string;
  category: Category;
  status: Status;
  priority: Priority;
  current_dept?: DepartmentId;
  authority_tier?: AuthorityTier;
  created_at: string;
}

export interface Officer {
  email: string;
  full_name: string;
  designation: string;
  role: OfficerRole;
  department: DepartmentId | null;
  taluk_id: string | null;
  ulb_id: string | null;
}

export interface AdminReportSummary extends ReportLocationFields, ReportDepartmentState {
  ticket_id: string;
  category: Category;
  priority: Priority;
  sla_due_at: string;
  overdue: boolean;
  status: Status;
  description: string | null;
  landmark: string | null;
  lat: number | null;
  lng: number | null;
  gps_exact: boolean;
  has_photo: boolean;
  has_resolution_photo: boolean;
  assigned_to: string | null;
  assigned_name: string | null;
  officer_remark: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminReportDetail extends AdminReportSummary {
  photo_urls: string[];
  reporter_name: string | null;
  resolution_photo_url: string | null;
  ftk: FtkReading | null;
  timeline: (TimelineEntry & { actor_name: string | null })[];
}

export interface AdminReportList {
  items: AdminReportSummary[];
  total: number;
  counts: Record<Status, number> & { overdue: number };
}

export interface AdminOverviewStats {
  open_total: number;
  overdue_total: number;
  critical_open: number;
  resolved_month: number;
  avg_resolution_hours: number | null;
  by_status: Record<Status, number>;
  by_category: Record<Category, number>;
  by_taluk: {
    taluk_id: string;
    open: number;
    overdue: number;
    resolved_month: number;
    alerts: number;
    linemen: number;
  }[];
  by_department: {
    department: DepartmentId;
    open: number;
    overdue: number;
    handoffs_waiting: number;
  }[];
  alerts: HotspotAlert[];
  active_advisories: PublicAdvisory[];
}

export interface Lineman {
  id: string;
  name: string;
  phone: string;
  taluk_id: string;
  ulb_id: string | null;
  department: DepartmentId | null;
  active: boolean;
  open_count: number;
}

export interface ApiErrorBody {
  error: { code: string; fields?: string[] };
}
