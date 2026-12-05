import { z } from 'zod';
import { DEPARTMENTS } from '../../shared/departments';
import { CATEGORIES, LIMITS } from '../../shared/types';
import { getUlb, resolveVijayapuraLocation, VIJAYAPURA_TALUKS } from '../../shared/vijayapura';

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

const cleanText = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim())
    .pipe(z.string().max(max));

const optionalText = (max: number) =>
  z
    .string()
    .optional()
    .transform((s) => (s ? s.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim() : undefined))
    .transform((s) => (s ? s : undefined))
    .pipe(z.string().max(max).optional());

const optionalNumber = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === undefined || v === null || v === '' ? undefined : Number(v)),
    z.number().finite().min(min).max(max).optional(),
  );

const TALUK_IDS = new Set(VIJAYAPURA_TALUKS.map((t) => t.id));

/** Indian mobile number: 10 digits starting 6-9. Accepts +91 / 91 / 0 prefixes and spaces. */
export const phoneSchema = z
  .string()
  .max(20)
  .transform((s) => s.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, ''))
  .pipe(z.string().regex(/^[6-9]\d{9}$/));

export const reportSchema = z
  .object({
    taluk_id: z.string().refine((id) => TALUK_IDS.has(id)),
    area_type: z.enum(['urban', 'rural']),
    ulb_id: optionalText(80),
    ward_no: optionalNumber(1, 100),
    village_name: optionalText(80),
    custom_village: z.preprocess((v) => v === true || v === 'true', z.boolean().default(false)),
    category: z.enum(CATEGORIES),
    reporter_name: optionalText(LIMITS.reporterName),
    phone: phoneSchema,
    description: optionalText(LIMITS.description),
    landmark: optionalText(LIMITS.landmark),
    lat: optionalNumber(-90, 90),
    lng: optionalNumber(-180, 180),
  })
  .refine((v) => (v.lat === undefined) === (v.lng === undefined), { path: ['lat'] })
  .refine(
    (v) =>
      resolveVijayapuraLocation({
        taluk_id: v.taluk_id,
        area_type: v.area_type,
        ulb_id: v.ulb_id ?? null,
        ward_no: v.ward_no ?? null,
        village_name: v.village_name ?? null,
        custom_village: v.custom_village,
      }) !== null,
    { path: ['location'] },
  );

export const phoneLookupSchema = z.object({
  phone: phoneSchema,
  taluk_id: z
    .string()
    .optional()
    .transform((v) => (v && v.trim() ? v.trim() : undefined))
    .refine((id) => !id || TALUK_IDS.has(id)),
});

export const respondSchema = z.object({
  phone: phoneSchema,
  action: z.enum(['confirm', 'reopen']),
  note: optionalText(LIMITS.note),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).max(200),
});

export const listSchema = z.object({
  q: optionalText(80),
  taluk: z
    .string()
    .optional()
    .refine((id) => !id || TALUK_IDS.has(id)),
  ulb: z
    .string()
    .optional()
    .refine((id) => !id || Boolean(getUlb(id))),
  location: optionalText(140),
  area_type: z.enum(['all', 'urban', 'rural']).default('all'),
  category: z.enum(['all', ...CATEGORIES]).default('all'),
  department: z.enum(['all', ...DEPARTMENTS]).default('all'),
  assignee: z
    .string()
    .optional()
    .refine((v) => !v || z.uuid().safeParse(v).success),
  status: z.enum(['all', 'open', 'overdue', 'reported', 'in_progress', 'resolved', 'confirmed', 'rejected']).default('open'),
  sort: z.enum(['urgent', 'newest', 'oldest']).default('urgent'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  page_size: z.coerce.number().int().min(1).max(250).default(20),
});

export const updateSchema = z.object({
  action: z.enum(['start', 'progress', 'handoff', 'escalate', 'resolve', 'reject']),
  assignee_id: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.uuid().optional()),
  target_dept: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.enum(DEPARTMENTS).optional()),
  target_tier: z.preprocess(
    (v) => (v === undefined || v === null || v === '' ? undefined : Number(v)),
    z.number().int().min(1).max(3).optional(),
  ),
  remark: cleanText(LIMITS.remark).pipe(z.string().min(3)),
  ftk_ph: optionalNumber(0, 14),
  ftk_chlorine_ppm: optionalNumber(0, 10),
  ftk_turbidity: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.enum(['clear', 'mild', 'high']).optional(),
  ),
  ftk_lab_sample_id: optionalText(60),
}).refine((v) => v.action !== 'handoff' || Boolean(v.target_dept), { path: ['target_dept'] });

export const advisoryCreateSchema = z.object({
  taluk_id: z.string().refine((id) => TALUK_IDS.has(id)),
  location_key: optionalText(140),
  severity: z.enum(['boil_water', 'tanker_supply', 'advisory']),
  title_en: cleanText(LIMITS.advisoryTitle).pipe(z.string().min(4)),
  title_kn: optionalText(LIMITS.advisoryTitle),
  body_en: cleanText(LIMITS.advisoryBody).pipe(z.string().min(10)),
  body_kn: optionalText(LIMITS.advisoryBody),
});

export const advisoryClearSchema = z.object({
  clearance_note: cleanText(LIMITS.remark).pipe(z.string().min(5)),
});

export const linemanCreateSchema = z
  .object({
    name: cleanText(80).pipe(z.string().min(2)),
    phone: phoneSchema,
    taluk_id: z.string().refine((id) => TALUK_IDS.has(id)),
    ulb_id: optionalText(80),
    department: z.preprocess((v) => (v === '' || v === null ? undefined : v), z.enum(DEPARTMENTS).optional()),
  })
  .refine((v) => !v.ulb_id || getUlb(v.ulb_id)?.taluk.id === v.taluk_id, { path: ['ulb_id'] });

export const linemanPatchSchema = z.object({
  name: cleanText(80).pipe(z.string().min(2)).optional(),
  phone: phoneSchema.optional(),
  active: z.boolean().optional(),
});

export function invalidFields(error: z.ZodError): string[] {
  return [...new Set(error.issues.map((i) => String(i.path[0] ?? 'body')))];
}
