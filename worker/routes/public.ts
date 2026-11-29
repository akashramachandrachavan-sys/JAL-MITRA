import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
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

const MULTIPART_MAX = LIMITS.photoBytes + 64 * 1024;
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
  c.header('Cache-Control', 'public, max-age=15');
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
  let photo: File | null = null;
  for (const [key, value] of form.entries()) {
    if (typeof value === 'string') fields[key] = value;
    else if (key === 'photo' && value.size > 0) photo = value;
  }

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

  // Photo: size cap, then identify by magic bytes (never trust client MIME headers).
  let photoKey: string | null = null;
  let photoBytes: ArrayBuffer | null = null;
  let photoMime: string | null = null;
  if (photo) {
    const file: File = photo;
    if (file.size > LIMITS.photoBytes) throw new ApiError(413, 'PHOTO_TOO_LARGE');
    photoBytes = await file.arrayBuffer();
    const kind = sniffImage(new Uint8Array(photoBytes, 0, Math.min(16, photoBytes.byteLength)));
    if (!kind) throw new ApiError(400, 'INVALID_PHOTO');
    photoKey = `reports/${randomHex(16)}.${kind.ext}`;
    photoMime = kind.mime;
  }

  // Never store raw phone numbers — only a keyed HMAC digest.
  const phoneHash = await hmacHex(c.env.PHONE_PEPPER, `91${input.phone}`);
  const repo = getRepo(c);
  const sla = CATEGORY_SLA_HOURS[input.category];

  // Use exact GPS if supplied; otherwise fall back to the ULB/Taluk coordinate with gps_exact=false
  // so every complaint is visible on the Vijayapura District GIS Map.
  const gpsExact = input.lat !== undefined && input.lng !== undefined;
  const lat = gpsExact ? input.lat! : resolved.lat;
  const lng = gpsExact ? input.lng! : resolved.lng;

  if (photoKey && photoBytes && photoMime) {
    await c.env.MEDIA.put(photoKey, photoBytes, { httpMetadata: { contentType: photoMime } });
  }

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
        photo_key: photoKey,
        phone_hash: phoneHash,
      });
      if (result === 'ok') return c.json({ ticket_id: ticket }, 201);
    }
    throw new Error('Could not allocate a unique ticket id');
  } catch (err) {
    if (photoKey) c.executionCtx.waitUntil(c.env.MEDIA.delete(photoKey));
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
