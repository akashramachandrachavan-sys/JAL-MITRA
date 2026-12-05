import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { resolveDepartmentRouting } from '../../shared/departments';
import { CATEGORY_SLA_HOURS, LIMITS } from '../../shared/types';
import { resolveVijayapuraLocation } from '../../shared/vijayapura';
import { hmacHex, randomHex, randomTicketId } from '../lib/crypto';
import { ApiError } from '../lib/errors';
import { MEDIA_KEY_PATTERN, MEDIA_MIME, normaliseTicket, sniffImage } from '../lib/media';
import { rateLimit } from '../lib/rate-limit';
import { getRepo } from '../lib/repo';
import { invalidFields, phoneLookupSchema, reportSchema, respondSchema } from '../lib/validation';
import type { AppEnv } from '../types';

export const publicRoutes = new Hono<AppEnv>();

const MULTIPART_MAX = LIMITS.photoBytes * LIMITS.maxPhotos + 128 * 1024;
const tooLarge = (c: Context<AppEnv>) => c.json({ error: { code: 'PAYLOAD_TOO_LARGE' } }, 413);

// ---- District configuration (contacts, hotspot thresholds) ------------------
publicRoutes.get('/meta', (c) => {
  c.header('Cache-Control', 'public, max-age=300');
  return c.json({
    district: { en: c.env.VILLAGE_NAME_EN, kn: c.env.VILLAGE_NAME_KN },
    contacts: { lineman: c.env.LINEMAN_PHONE, pdo: c.env.PDO_PHONE },
    hotspot: { threshold: Number(c.env.HOTSPOT_THRESHOLD), days: Number(c.env.HOTSPOT_WINDOW_DAYS) },
  });
});

// ---- District status + hotspot alerts + active public advisories ------------
publicRoutes.get('/status', async (c) => {
  const data = await getRepo(c).getPublicStatus(
    Number(c.env.HOTSPOT_THRESHOLD),
    Number(c.env.HOTSPOT_WINDOW_DAYS),
  );
  c.header('Cache-Control', 'no-store');
  return c.json(data);
});

// ---- File a report (multipart: fields + optional photo) --------------------
publicRoutes.post('/reports', bodyLimit({ maxSize: MULTIPART_MAX, onError: tooLarge }), async (c) => {
  await rateLimit(c, c.env.RL_WRITE, 'report');

  if (!(c.req.header('Content-Type') ?? '').startsWith('multipart/form-data')) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
  }

  const form = await c.req.formData();
  const fields: Record<string, string> = {};
  const photos: File[] = [];
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') fields[key] = value;
    else if ((key === 'photo' || key === 'photos') && value.size > 0) photos.push(value);
  }
  if (photos.length > LIMITS.maxPhotos) throw new ApiError(400, 'VALIDATION', ['photo']);

  // Honeypot: real users never see or fill this field. Bots get a convincing fake success.
  if (fields.website) return c.json({ ticket_id: randomTicketId() }, 201);

  const parsed = reportSchema.safeParse(fields);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));
  const input = parsed.data;

  const resolved = resolveVijayapuraLocation({
    taluk_id: input.taluk_id,
    area_type: input.area_type,
    ulb_id: input.ulb_id ?? null,
    ward_no: input.ward_no ?? null,
    village_name: input.village_name ?? null,
    custom_village: input.custom_village,
  });
  if (!resolved) throw new ApiError(400, 'VALIDATION', ['location']);

  // Photos: size cap & magic-byte sniff for up to 4 images (never trust client MIME headers).
  const uploadedPhotos: { key: string; bytes: ArrayBuffer; mime: string }[] = [];
  for (const file of photos) {
    if (file.size > LIMITS.photoBytes) throw new ApiError(413, 'PHOTO_TOO_LARGE');
    const bytes = await file.arrayBuffer();
    const kind = sniffImage(new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)));
    if (!kind) throw new ApiError(400, 'INVALID_PHOTO');
    uploadedPhotos.push({
      key: `reports/${randomHex(16)}.${kind.ext}`,
      bytes,
      mime: kind.mime,
    });
  }

  // Never store raw phone numbers — only a keyed HMAC digest + masked display string.
  const phoneHash = await hmacHex(c.env.PHONE_PEPPER, `91${input.phone}`);
  const phoneMasked = `${input.phone.slice(0, 5)}•••••`;
  const repo = getRepo(c);
  const sla = CATEGORY_SLA_HOURS[input.category];
  const routing = resolveDepartmentRouting(resolved.area_type, input.category);

  // Use exact GPS if supplied; otherwise fall back to the ULB/Taluk coordinate with gps_exact=false
  // so every complaint is visible on the Vijayapura District GIS Map.
  const gpsExact = input.lat !== undefined && input.lng !== undefined;
  const lat = gpsExact ? input.lat! : resolved.lat;
  const lng = gpsExact ? input.lng! : resolved.lng;

  for (const p of uploadedPhotos) {
    await c.env.MEDIA.put(p.key, p.bytes, { httpMetadata: { contentType: p.mime } });
  }
  const photoKeys = uploadedPhotos.map((p) => p.key);

  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const ticket = randomTicketId();
      const result = await repo.createReport({
        ticket,
        location_key: resolved.location_key,
        taluk_id: resolved.taluk_id,
        area_type: resolved.area_type,
        ulb_id: resolved.ulb_id,
        ward_no: resolved.ward_no,
        village_name: resolved.village_name,
        category: input.category,
        priority: sla.priority,
        sla_hours: sla.hours,
        description: input.description ?? null,
        landmark: input.landmark ?? null,
        lat,
        lng,
        gps_exact: gpsExact,
        photo_keys: photoKeys,
        reporter_name: input.reporter_name ?? null,
        phone_hash: phoneHash,
        phone_masked: phoneMasked,
        primary_dept: routing.primary_dept,
        current_dept: routing.current_dept,
        next_dept: routing.next_dept,
        dept_pipeline: routing.dept_pipeline,
        authority_tier: routing.authority_tier,
      });
      if (result === 'ok') return c.json({ ticket_id: ticket, routing }, 201);
    }
    throw new Error('Could not allocate a unique ticket id');
  } catch (err) {
    for (const k of photoKeys) c.executionCtx.waitUntil(c.env.MEDIA.delete(k));
    throw err;
  }
});

// ---- Recover lost Ticket IDs by phone + taluk (rate-limited, zero PII) ------
publicRoutes.post('/track/by-phone', bodyLimit({ maxSize: 2 * 1024, onError: tooLarge }), async (c) => {
  await rateLimit(c, c.env.RL_TRACK, 'track_phone');
  if (!(c.req.header('Content-Type') ?? '').startsWith('application/json')) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
  }
  const parsed = phoneLookupSchema.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  const phoneHash = await hmacHex(c.env.PHONE_PEPPER, `91${parsed.data.phone}`);
  const tickets = await getRepo(c).findTicketsByPhone(phoneHash, parsed.data.taluk_id);
  return c.json({ tickets });
});

// ---- Track a report by ticket id -------------------------------------------
publicRoutes.get('/track/:ticket', async (c) => {
  await rateLimit(c, c.env.RL_TRACK, 'track');
  const ticket = normaliseTicket(c.req.param('ticket'));
  if (!ticket) throw new ApiError(404, 'NOT_FOUND');

  const report = await getRepo(c).getTrackedReport(ticket);
  if (!report) throw new ApiError(404, 'NOT_FOUND');
  return c.json(report);
});

// ---- Serve citizen's attached "Before" photo to ticket holder ---------------
publicRoutes.get('/track/:ticket/photo/:index', async (c) => {
  await rateLimit(c, c.env.RL_TRACK, 'track_media');
  const ticket = normaliseTicket(c.req.param('ticket'));
  if (!ticket) throw new ApiError(404, 'NOT_FOUND');

  const rawIndex = c.req.param('index');
  if (!/^\d+$/.test(rawIndex)) throw new ApiError(404, 'NOT_FOUND');
  const idx = Number(rawIndex);

  const keys = await getRepo(c).getReportPhotoKeys(ticket);
  const key = keys[idx];
  if (!key || !MEDIA_KEY_PATTERN.test(key) || !key.startsWith('reports/')) {
    throw new ApiError(404, 'NOT_FOUND');
  }

  const object = await c.env.MEDIA.get(key);
  if (!object) throw new ApiError(404, 'NOT_FOUND');

  const ext = key.split('.').pop() ?? '';
  return new Response(object.body, {
    headers: {
      'Content-Type': MEDIA_MIME[ext] ?? 'application/octet-stream',
      'Content-Length': String(object.size),
      'Cache-Control': 'private, max-age=1800',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
});

// ---- Serve department's "After" resolution proof photo to ticket holder -----
publicRoutes.get('/track/:ticket/resolution-photo', async (c) => {
  await rateLimit(c, c.env.RL_TRACK, 'track_media');
  const ticket = normaliseTicket(c.req.param('ticket'));
  if (!ticket) throw new ApiError(404, 'NOT_FOUND');

  const key = await getRepo(c).getResolutionPhotoKey(ticket);
  if (!key || !MEDIA_KEY_PATTERN.test(key) || !key.startsWith('resolutions/')) {
    throw new ApiError(404, 'NOT_FOUND');
  }

  const object = await c.env.MEDIA.get(key);
  if (!object) throw new ApiError(404, 'NOT_FOUND');

  const ext = key.split('.').pop() ?? '';
  return new Response(object.body, {
    headers: {
      'Content-Type': MEDIA_MIME[ext] ?? 'application/octet-stream',
      'Content-Length': String(object.size),
      'Cache-Control': 'private, max-age=1800',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  });
});

// ---- Citizen confirms the fix, or reopens the complaint ---------------------
publicRoutes.post('/track/:ticket/respond', bodyLimit({ maxSize: 4 * 1024, onError: tooLarge }), async (c) => {
  await rateLimit(c, c.env.RL_TRACK, 'respond');
  if (!(c.req.header('Content-Type') ?? '').startsWith('application/json')) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE');
  }
  const ticket = normaliseTicket(c.req.param('ticket'));
  if (!ticket) throw new ApiError(404, 'NOT_FOUND');

  const body = await c.req.json().catch(() => null);
  const parsed = respondSchema.safeParse(body);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION', invalidFields(parsed.error));

  const phoneHash = await hmacHex(c.env.PHONE_PEPPER, `91${parsed.data.phone}`);
  const status = await getRepo(c).citizenRespond(
    ticket,
    phoneHash,
    parsed.data.action,
    parsed.data.note ?? null,
  );
  return c.json({ status });
});
