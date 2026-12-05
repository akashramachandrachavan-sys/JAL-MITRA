import type { AuthorityTier, DepartmentId } from '../../shared/departments';
import type {
  AdminOverviewStats,
  AdminReportDetail,
  AdminReportList,
  AdvisorySeverity,
  ApiErrorBody,
  CitizenTicketSummary,
  Lineman,
  Meta,
  Officer,
  PublicAdvisory,
  PublicStatus,
  TrackedReport,
  TurbidityLevel,
} from '../../shared/types';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    public readonly fields: string[] = [],
  ) {
    super(code);
  }
}

export type AdminUpdateAction = 'start' | 'progress' | 'handoff' | 'escalate' | 'resolve' | 'reject';

export interface AdminUpdatePayload {
  action: AdminUpdateAction;
  assignee_id?: string;
  target_dept?: DepartmentId;
  target_tier?: AuthorityTier;
  remark: string;
  ftk_ph?: number;
  ftk_chlorine_ppm?: number;
  ftk_turbidity?: TurbidityLevel;
  ftk_lab_sample_id?: string;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      credentials: 'same-origin',
      cache: 'no-store',
      ...init,
      headers: {
        Accept: 'application/json',
        ...(typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiClientError(0, 'NETWORK');
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiClientError(response.status, body?.error?.code ?? 'INTERNAL', body?.error?.fields);
  }
  return (await response.json()) as T;
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const api = {
  meta: () => request<Meta>('/meta'),
  status: () => request<PublicStatus>('/status'),
  createReport: (form: FormData) => request<{ ticket_id: string }>('/reports', { method: 'POST', body: form }),
  track: (ticket: string) => request<TrackedReport>(`/track/${encodeURIComponent(ticket)}`),
  trackByPhone: (phone: string, taluk_id?: string) =>
    request<{ tickets: CitizenTicketSummary[] }>(
      '/track/by-phone',
      json('POST', taluk_id ? { phone, taluk_id } : { phone }),
    ),
  respond: (ticket: string, body: { phone: string; action: 'confirm' | 'reopen'; note?: string }) =>
    request<{ status: string }>(`/track/${encodeURIComponent(ticket)}/respond`, json('POST', body)),

  admin: {
    login: (email: string, password: string) =>
      request<{ officer: Officer }>('/admin/login', json('POST', { email, password })),
    logout: () => request<{ ok: true }>('/admin/logout', { method: 'POST' }),
    me: () => request<{ officer: Officer }>('/admin/me'),
    overview: (taluk?: string, department?: string) => {
      const p = new URLSearchParams();
      if (taluk) p.set('taluk', taluk);
      if (department) p.set('department', department);
      const q = p.toString();
      return request<AdminOverviewStats>(q ? `/admin/overview?${q}` : '/admin/overview');
    },
    reports: (params: URLSearchParams) => request<AdminReportList>(`/admin/reports?${params.toString()}`),
    exportUrl: (params: URLSearchParams) => `/api/admin/reports/export.csv?${params.toString()}`,
    report: (ticket: string) => request<AdminReportDetail>(`/admin/reports/${encodeURIComponent(ticket)}`),
    update: (ticket: string, body: AdminUpdatePayload | FormData) =>
      request<{ ok: true }>(
        `/admin/reports/${encodeURIComponent(ticket)}`,
        body instanceof FormData ? { method: 'PATCH', body } : json('PATCH', body),
      ),
    linemen: (includeAll = false) => request<Lineman[]>(includeAll ? '/admin/linemen?all=1' : '/admin/linemen'),
    createLineman: (body: { name: string; phone: string; taluk_id: string; ulb_id?: string | null; department?: DepartmentId | null }) =>
      request<Lineman>('/admin/linemen', json('POST', body)),
    patchLineman: (id: string, body: { name?: string; phone?: string; active?: boolean }) =>
      request<Lineman>(`/admin/linemen/${encodeURIComponent(id)}`, json('PATCH', body)),
    deleteLineman: (id: string) =>
      request<{ ok: true }>(`/admin/linemen/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    advisories: () => request<PublicAdvisory[]>('/admin/advisories'),
    createAdvisory: (body: {
      taluk_id: string;
      location_key?: string | null;
      severity: AdvisorySeverity;
      title_en: string;
      title_kn?: string | null;
      body_en: string;
      body_kn?: string | null;
    }) => request<PublicAdvisory>('/admin/advisories', json('POST', body)),
    clearAdvisory: (id: string, clearance_note: string) =>
      request<PublicAdvisory>(`/admin/advisories/${encodeURIComponent(id)}/clear`, json('PATCH', { clearance_note })),
  },
};
