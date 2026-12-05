import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { z } from 'zod';
import { DEPARTMENTS, type AuthorityTier, type DepartmentId } from '../../shared/departments';
import { LIMITS } from '../../shared/types';
import { formatLocationLabel, getTaluk } from '../../shared/vijayapura';
import { randomHex } from '../lib/crypto';
import { ApiError } from '../lib/errors';
import { MEDIA_KEY_PATTERN, MEDIA_MIME, normaliseTicket, sniffImage } from '../lib/media';
import { rateLimit } from '../lib/rate-limit';
import { getRepo, type JurisdictionScope } from '../lib/repo';
import { SESSION_TTL_SECONDS, signSession, verifySession } from '../lib/session';
import {
  advisoryClearSchema,
  advisoryCreateSchema,
  invalidFields,
  linemanCreateSchema,
  linemanPatchSchema,
  listSchema,
  loginSchema,
  updateSchema,
} from '../lib/validation';
import type { AppEnv, OfficerRow } from '../types';

export const adminRoutes = new Hono<AppEnv>();

const isHttps = (c: Context<AppEnv>) => new URL(c.req.url).protocol === 'https:';
const cookieName = (c: Context<AppEnv>) => (isHttps(c) ? '__Host-jm_session' : 'jm_session');
const MULTIPART_MAX = LIMITS.photoBytes + 64 * 1024;

const tooLarge = (c: Context<AppEnv>) => c.json({ error: { code: 'PAYLOAD_TOO_LARGE' } }, 413);

function requireJson(c: Context<AppEnv>) {
  if (!(c.req.header('Content-Type') ?? '').startsWith('application/json')) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
  }
}

function publicOfficer(officer: OfficerRow) {
  return {
    email: officer.email,
    full_name: officer.full_name,
    designation: officer.designation,
    role: officer.role,
    department: officer.department,
    taluk_id: officer.taluk_id,
    ulb_id: officer.ulb_id,
  };
}

function officerScope(officer: OfficerRow): JurisdictionScope {
  return { taluk_id: officer.taluk_id, ulb_id: officer.ulb_id, department: officer.department };
}

function assertReportInScope(
  officer: OfficerRow,
  target: { taluk_id: string; ulb_id: string | null; current_dept?: DepartmentId; dept_pipeline?: DepartmentId[] },
) {
  if (officer.taluk_id && target.taluk_id !== officer.taluk_id) {
    throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
  }
  if (officer.ulb_id && target.ulb_id !== officer.ulb_id) {
    throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
  }
  if (
    officer.department &&
    target.current_dept !== officer.department &&
    !(target.dept_pipeline ?? []).includes(officer.department)
  ) {
    throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
  }
}

/** Neutralise Excel / Sheets CSV formula injection (=, +, -, @, tab, CR). */
function csvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

// ---- Login / Logout ---------------------------------------------------------
adminRoutes.post('/login', bodyLimit({ maxSize: 2 * 1024, onError: tooLarge }), async (c) => {
  await rateLimit(c, c.env.RL_LOGIN, 'login');
  requireJson(c);

  const parsed = loginSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  const officer = await getRepo(c).authenticateOfficer(parsed.data.email, parsed.data.password);
  const token = await signSession(c.env.SESSION_SECRET, officer.id);

  setCookie(c, cookieName(c), token, {
    httpOnly: true,
    secure: isHttps(c),
    sameSite: 'Strict',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  console.log(JSON.stringify({ message: 'login_ok', officer: officer.id, role: officer.role }));
  return c.json({ officer: publicOfficer(officer) });
});

adminRoutes.post('/logout', (c) => {
  deleteCookie(c, cookieName(c), { path: '/', secure: isHttps(c) });
  return c.json({ ok: true });
});

const RENEW_AFTER_SECONDS = 30 * 60;

// ---- Authenticated Officer Middleware ---------------------------------------
const requireOfficer = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, cookieName(c));
  if (!token) throw new ApiError(401, 'UNAUTHENTICATED');
  const claims = await verifySession(c.env.SESSION_SECRET, token);
  if (!claims) throw new ApiError(401, 'UNAUTHENTICATED');

  const officer = await getRepo(c).getActiveOfficer(claims.sub);
  if (!officer) throw new ApiError(401, 'UNAUTHENTICATED');

  const nowSec = Math.floor(Date.now() / 1000);
  if (nowSec - claims.iat >= RENEW_AFTER_SECONDS) {
    const freshToken = await signSession(c.env.SESSION_SECRET, officer.id);
    setCookie(c, cookieName(c), freshToken, {
      httpOnly: true,
      secure: isHttps(c),
      sameSite: 'Strict',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    });
  }

  c.set('officer', officer);
  await next();
});

adminRoutes.use('/me', requireOfficer);
adminRoutes.use('/overview', requireOfficer);
adminRoutes.use('/reports', requireOfficer);
adminRoutes.use('/reports/*', requireOfficer);
adminRoutes.use('/linemen', requireOfficer);
adminRoutes.use('/linemen/*', requireOfficer);
adminRoutes.use('/advisories', requireOfficer);
adminRoutes.use('/advisories/*', requireOfficer);
adminRoutes.use('/media/*', requireOfficer);

adminRoutes.get('/me', (c) => c.json({ officer: publicOfficer(c.get('officer')) }));

// ---- Command Overview & SLA Analytics ---------------------------------------
adminRoutes.get('/overview', async (c) => {
  const officer = c.get('officer');
  const queryTaluk = c.req.query('taluk');
  const queryDept = c.req.query('department');
  const validTaluk = queryTaluk && getTaluk(queryTaluk) ? queryTaluk : undefined;
  const validDept =
    queryDept && (DEPARTMENTS as readonly string[]).includes(queryDept) ? (queryDept as DepartmentId) : undefined;
  const scope: JurisdictionScope = {
    taluk_id: officer.taluk_id ?? validTaluk ?? null,
    ulb_id: officer.ulb_id,
    department: officer.department ?? validDept ?? null,
  };
  const stats = await getRepo(c).getOverview(
    scope,
    Number(c.env.HOTSPOT_THRESHOLD),
    Number(c.env.HOTSPOT_WINDOW_DAYS),
  );
  return c.json(stats);
});

// ---- Linemen Directory & Staff Management -----------------------------------
adminRoutes.get('/linemen', async (c) => {
  const includeInactive = c.req.query('all') === '1';
  return c.json(await getRepo(c).listLinemen(officerScope(c.get('officer')), includeInactive));
});

adminRoutes.post('/linemen', bodyLimit({ maxSize: 4 * 1024, onError: tooLarge }), async (c) => {
  requireJson(c);
  const officer = c.get('officer');
  const parsed = linemanCreateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  if (officer.taluk_id && parsed.data.taluk_id !== officer.taluk_id) {
    throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
  }
  if (officer.ulb_id && parsed.data.ulb_id && parsed.data.ulb_id !== officer.ulb_id) {
    throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
  }

  const created = await getRepo(c).createLineman({
    name: parsed.data.name,
    phone: `+91-${parsed.data.phone}`,
    taluk_id: parsed.data.taluk_id,
    ulb_id: parsed.data.ulb_id ?? officer.ulb_id ?? null,
    department: parsed.data.department ?? officer.department ?? null,
  });
  return c.json(created, 201);
});

adminRoutes.patch('/linemen/:id', bodyLimit({ maxSize: 4 * 1024, onError: tooLarge }), async (c) => {
  requireJson(c);
  const id = c.req.param('id');
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'NOT_FOUND');

  const parsed = linemanPatchSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  const updated = await getRepo(c).patchLineman(id, officerScope(c.get('officer')), {
    ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
    ...(parsed.data.phone !== undefined ? { phone: `+91-${parsed.data.phone}` } : {}),
    ...(parsed.data.active !== undefined ? { active: parsed.data.active } : {}),
  });
  return c.json(updated);
});

adminRoutes.delete('/linemen/:id', async (c) => {
  const id = c.req.param('id');
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'NOT_FOUND');
  await getRepo(c).deleteLineman(id, officerScope(c.get('officer')));
  return c.json({ ok: true });
});

// ---- Complaint Queue, CSV Export & Detail -----------------------------------
adminRoutes.get('/reports', async (c) => {
  const parsed = listSchema.safeParse(c.req.query());
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  const officer = c.get('officer');
  const params = {
    ...parsed.data,
    taluk: officer.taluk_id ?? parsed.data.taluk,
    ulb: officer.ulb_id ?? parsed.data.ulb,
    department: officer.department ?? parsed.data.department,
  };
  return c.json(await getRepo(c).listAdminReports(params));
});

adminRoutes.get('/reports/export.csv', async (c) => {
  const parsed = listSchema.safeParse({ ...c.req.query(), page: '1', page_size: '250' });
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  const officer = c.get('officer');
  const list = await getRepo(c).listAdminReports({
    ...parsed.data,
    taluk: officer.taluk_id ?? parsed.data.taluk,
    ulb: officer.ulb_id ?? parsed.data.ulb,
    department: officer.department ?? parsed.data.department,
  });

  const headers = [
    'Ticket ID',
    'Taluk',
    'Area Type',
    'Ward / Village',
    'Category',
    'Priority',
    'Current Department',
    'Authority Tier',
    'Status',
    'Overdue',
    'Assigned Lineman',
    'Landmark',
    'Latest Remark',
    'Reported At',
    'SLA Due',
  ];
  const lines = [headers.map(csvCell).join(',')];
  for (const r of list.items) {
    const loc = formatLocationLabel(r, 'en');
    lines.push(
      [
        r.ticket_id,
        loc.secondary,
        r.area_type,
        loc.primary,
        r.category,
        r.priority,
        r.current_dept,
        `Tier ${r.authority_tier}`,
        r.status,
        r.overdue ? 'YES' : 'NO',
        r.assigned_name ?? '',
        r.landmark ?? '',
        r.officer_remark ?? '',
        r.created_at,
        r.sla_due_at,
      ]
        .map(csvCell)
        .join(','),
    );
  }

  return new Response(lines.join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="jal-mitra-vijayapura-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
});

adminRoutes.get('/reports/:ticket', async (c) => {
  const ticket = normaliseTicket(c.req.param('ticket'));
  if (!ticket) throw new ApiError(404, 'NOT_FOUND');

  const detail = await getRepo(c).getAdminReport(ticket);
  if (!detail) throw new ApiError(404, 'NOT_FOUND');
  assertReportInScope(c.get('officer'), detail);
  return c.json(detail);
});

// Supports JSON or multipart/form-data (when attaching an "After" resolution proof photo).
adminRoutes.patch('/reports/:ticket', bodyLimit({ maxSize: MULTIPART_MAX, onError: tooLarge }), async (c) => {
  const ticket = normaliseTicket(c.req.param('ticket'));
  if (!ticket) throw new ApiError(404, 'NOT_FOUND');

  const officer = c.get('officer');
  const repo = getRepo(c);
  const existing = await repo.getAdminReport(ticket);
  if (!existing) throw new ApiError(404, 'NOT_FOUND');
  assertReportInScope(officer, existing);

  const ct = c.req.header('Content-Type') ?? '';
  let rawFields: Record<string, unknown> | null = null;
  let photo: File | null = null;

  if (ct.startsWith('multipart/form-data')) {
    const form = await c.req.formData();
    const fields: Record<string, string> = {};
    for (const [key, value] of form.entries()) {
      if (typeof value === 'string') fields[key] = value;
      else if (key === 'resolution_photo' && value.size > 0) photo = value;
    }
    rawFields = fields;
  } else if (ct.startsWith('application/json')) {
    rawFields = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
  } else {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
  }

  const parsed = updateSchema.safeParse(rawFields);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  let photoKey: string | null = null;
  if (photo) {
    if (photo.size > LIMITS.photoBytes) throw new ApiError(413, 'PHOTO_TOO_LARGE');
    const bytes = await photo.arrayBuffer();
    const kind = sniffImage(new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)));
    if (!kind) throw new ApiError(400, 'INVALID_PHOTO');
    photoKey = `resolutions/${randomHex(16)}.${kind.ext}`;
    await c.env.MEDIA.put(photoKey, bytes, { httpMetadata: { contentType: kind.mime } });
  }

  try {
    await repo.updateReport({
      ticket,
      officer_name: officer.full_name,
      action: parsed.data.action,
      assignee_id: parsed.data.assignee_id,
      target_dept: parsed.data.target_dept,
      target_tier: parsed.data.target_tier as AuthorityTier | undefined,
      remark: parsed.data.remark,
      resolution_photo_key: photoKey,
      ftk_ph: parsed.data.ftk_ph,
      ftk_chlorine_ppm: parsed.data.ftk_chlorine_ppm,
      ftk_turbidity: parsed.data.ftk_turbidity,
      ftk_lab_sample_id: parsed.data.ftk_lab_sample_id,
    });
  } catch (err) {
    if (photoKey) c.executionCtx.waitUntil(c.env.MEDIA.delete(photoKey));
    throw err;
  }

  console.log(JSON.stringify({ message: 'report_updated', ticket, action: parsed.data.action, officer: officer.id }));
  return c.json({ ok: true });
});

// ---- Public Water Advisories Management -------------------------------------
adminRoutes.get('/advisories', async (c) => {
  return c.json(await getRepo(c).listAdvisories(officerScope(c.get('officer'))));
});

adminRoutes.post('/advisories', bodyLimit({ maxSize: 8 * 1024, onError: tooLarge }), async (c) => {
  requireJson(c);
  const officer = c.get('officer');
  const parsed = advisoryCreateSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  if (officer.taluk_id && parsed.data.taluk_id !== officer.taluk_id) {
    throw new ApiError(403, 'FORBIDDEN_JURISDICTION');
  }

  const created = await getRepo(c).createAdvisory({
    taluk_id: parsed.data.taluk_id,
    location_key: parsed.data.location_key ?? null,
    severity: parsed.data.severity,
    title_en: parsed.data.title_en,
    title_kn: parsed.data.title_kn ?? null,
    body_en: parsed.data.body_en,
    body_kn: parsed.data.body_kn ?? null,
    published_by: officer.full_name,
  });
  return c.json(created, 201);
});

adminRoutes.patch('/advisories/:id/clear', bodyLimit({ maxSize: 4 * 1024, onError: tooLarge }), async (c) => {
  requireJson(c);
  const id = c.req.param('id');
  if (!z.uuid().safeParse(id).success) throw new ApiError(404, 'NOT_FOUND');

  const parsed = advisoryClearSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  const cleared = await getRepo(c).clearAdvisory(id, officerScope(c.get('officer')), parsed.data.clearance_note);
  return c.json(cleared);
});

// ---- Complaint & Resolution Photos (private R2 bucket, officers only) -------
adminRoutes.get('/media/*', async (c) => {
  const key = c.req.path.replace(/^\/api\/admin\/media\//, '');
  if (!MEDIA_KEY_PATTERN.test(key)) throw new ApiError(404, 'NOT_FOUND');

  const object = await c.env.MEDIA.get(key);
  if (!object) throw new ApiError(404, 'NOT_FOUND');

  const ext = key.split('.').pop() ?? '';
  return new Response(object.body, {
    headers: {
      'Content-Type': MEDIA_MIME[ext] ?? 'application/octet-stream',
      'Content-Length': String(object.size),
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
});
