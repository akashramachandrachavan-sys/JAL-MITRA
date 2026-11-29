import {
  Building2,
  Camera,
  Check,
  Copy,
  ImageOff,
  LoaderCircle,
  LocateFixed,
  MapPinOff,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  Trees,
  TriangleAlert,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CATEGORIES, LIMITS, type Category } from '../../../shared/types';
import { getTaluk, VIJAYAPURA_TALUKS, type AreaType } from '../../../shared/vijayapura';
import { Field } from '../../components/Field';
import { CategoryIcon, Notice } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError } from '../../lib/api';
import { ACCEPTED_TYPES, prepareImage } from '../../lib/image';
import { telHref, useMeta, usePageTitle } from '../../lib/meta';
import { saveRecent } from '../../lib/recent';

interface FormErrors {
  category?: string;
  taluk?: string;
  ulb?: string;
  ward?: string;
  village?: string;
  phone?: string;
}

interface ReportDraft {
  category: Category | null;
  talukId: string;
  areaType: AreaType;
  ulbId: string;
  wardNo: string;
  villageName: string;
  customVillageName: string;
  landmark: string;
  description: string;
}

const DRAFT_KEY = 'jm_report_draft';
const OTHER_VILLAGE = '__other__';

const normalisePhone = (value: string) => value.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
const isValidPhone = (value: string) => /^[6-9]\d{9}$/.test(normalisePhone(value));

function loadDraft(): ReportDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<ReportDraft>;
    if (!d || typeof d !== 'object') return null;
    const hasMeaningful = Boolean(
      d.category || d.talukId || d.landmark || d.description || d.villageName || d.customVillageName,
    );
    if (!hasMeaningful) return null;
    return {
      category: CATEGORIES.includes(d.category as Category) ? (d.category as Category) : null,
      talukId: typeof d.talukId === 'string' && getTaluk(d.talukId) ? d.talukId : '',
      areaType: d.areaType === 'rural' ? 'rural' : 'urban',
      ulbId: typeof d.ulbId === 'string' ? d.ulbId : '',
      wardNo: typeof d.wardNo === 'string' ? d.wardNo : '',
      villageName: typeof d.villageName === 'string' ? d.villageName : '',
      customVillageName: typeof d.customVillageName === 'string' ? d.customVillageName : '',
      landmark: typeof d.landmark === 'string' ? d.landmark : '',
      description: typeof d.description === 'string' ? d.description : '',
    };
  } catch {
    return null;
  }
}

function clearDraftStorage() {
  try {
    sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    /* ignore */
  }
}

export default function ReportIssue() {
  const { t, lang, category: categoryLabel } = useI18n();
  const { meta } = useMeta();
  const [searchParams, setSearchParams] = useSearchParams();
  usePageTitle(t('report.title'));

  const initialCat = searchParams.get('category');
  const initialTalukParam = searchParams.get('taluk') ?? '';
  const validInitialTaluk = getTaluk(initialTalukParam) ? initialTalukParam : '';
  const initialDraft = useMemo(() => loadDraft(), []);

  const [draftRestored, setDraftRestored] = useState(Boolean(initialDraft && !initialCat && !validInitialTaluk));
  const [category, setCategory] = useState<Category | null>(() => {
    if (CATEGORIES.includes(initialCat as Category)) return initialCat as Category;
    return initialDraft?.category ?? null;
  });
  const [talukId, setTalukId] = useState(() => validInitialTaluk || initialDraft?.talukId || '');
  const [areaType, setAreaType] = useState<AreaType>(() =>
    validInitialTaluk ? 'urban' : initialDraft?.areaType ?? 'urban',
  );
  const [ulbId, setUlbId] = useState(() => {
    const chosenTaluk = validInitialTaluk || initialDraft?.talukId || '';
    const tk = getTaluk(chosenTaluk);
    if (!tk) return '';
    if (!validInitialTaluk && initialDraft?.ulbId && tk.urban_bodies.some((u) => u.id === initialDraft.ulbId)) {
      return initialDraft.ulbId;
    }
    return tk.urban_bodies.length === 1 ? tk.urban_bodies[0]!.id : '';
  });
  const [wardNo, setWardNo] = useState(() => (validInitialTaluk ? '' : initialDraft?.wardNo ?? ''));
  const [villageQuery, setVillageQuery] = useState('');
  const [villageName, setVillageName] = useState(() => (validInitialTaluk ? '' : initialDraft?.villageName ?? ''));
  const [customVillageName, setCustomVillageName] = useState(() =>
    validInitialTaluk ? '' : initialDraft?.customVillageName ?? '',
  );

  const [landmark, setLandmark] = useState(() => initialDraft?.landmark ?? '');
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsState, setGpsState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [description, setDescription] = useState(() => initialDraft?.description ?? '');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<string | null>(null);

  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (photo && URL.revokeObjectURL(photo.url)), [photo]);
  useEffect(() => {
    if (ticket) successRef.current?.focus();
  }, [ticket]);

  // Persist non-sensitive form draft in sessionStorage (never stores phone or photo).
  useEffect(() => {
    if (ticket) return;
    try {
      const payload: ReportDraft = {
        category,
        talukId,
        areaType,
        ulbId,
        wardNo,
        villageName,
        customVillageName,
        landmark,
        description,
      };
      const hasData = Boolean(
        category || talukId || landmark || description || villageName || customVillageName,
      );
      if (hasData) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
      else sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore unavailable storage */
    }
  }, [ticket, category, talukId, areaType, ulbId, wardNo, villageName, customVillageName, landmark, description]);

  const selectedTaluk = useMemo(() => getTaluk(talukId), [talukId]);
  const selectedUlb = useMemo(
    () => selectedTaluk?.urban_bodies.find((u) => u.id === ulbId) ?? null,
    [selectedTaluk, ulbId],
  );
  const isCustomVillage = villageName === OTHER_VILLAGE;

  const filteredVillages = useMemo(() => {
    if (!selectedTaluk) return [];
    const q = villageQuery.trim().toLowerCase();
    if (!q) return selectedTaluk.villages;
    return selectedTaluk.villages.filter((v) => v.toLowerCase().includes(q));
  }, [selectedTaluk, villageQuery]);

  function onSelectTaluk(nextId: string) {
    setTalukId(nextId);
    const tk = getTaluk(nextId);
    setUlbId(tk && tk.urban_bodies.length === 1 ? tk.urban_bodies[0]!.id : '');
    setWardNo('');
    setVillageQuery('');
    setVillageName('');
    setCustomVillageName('');
    setErrors((e) => ({ ...e, taluk: undefined, ulb: undefined, ward: undefined, village: undefined }));
  }

  function onSelectAreaType(next: AreaType) {
    setAreaType(next);
    setErrors((e) => ({ ...e, ulb: undefined, ward: undefined, village: undefined }));
    if (next === 'urban' && selectedTaluk && selectedTaluk.urban_bodies.length === 1) {
      setUlbId(selectedTaluk.urban_bodies[0]!.id);
    }
  }

  function validate(): FormErrors {
    const next: FormErrors = {};
    if (!category) next.category = t('report.errors.category');
    if (!selectedTaluk) {
      next.taluk = t('report.errors.taluk');
    } else if (areaType === 'urban') {
      if (!selectedUlb) next.ulb = t('report.errors.ulb');
      else if (!wardNo || Number(wardNo) < 1 || Number(wardNo) > selectedUlb.wards) {
        next.ward = t('report.errors.ward');
      }
    } else if (isCustomVillage) {
      if (customVillageName.trim().length < 2 || customVillageName.trim().length > 80) {
        next.village = t('report.errors.village');
      }
    } else if (!villageName || !selectedTaluk.villages.includes(villageName)) {
      next.village = t('report.errors.village');
    }
    if (!isValidPhone(phone)) next.phone = t('report.errors.phone');
    return next;
  }

  function useGps() {
    if (!('geolocation' in navigator)) return setGpsState('failed');
    setGpsState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: Number(pos.coords.latitude.toFixed(5)), lng: Number(pos.coords.longitude.toFixed(5)) });
        setGpsState('idle');
      },
      () => setGpsState('failed'),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 },
    );
  }

  async function onPhoto(file: File | undefined) {
    setPhotoError(null);
    if (!file) return;
    try {
      const blob = await prepareImage(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'failed';
      setPhotoError(code === 'type' ? t('report.photo.invalid') : t('report.photo.failed'));
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setApiError(null);

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }

    const honeypot = new FormData(event.currentTarget).get('website');
    const body = new FormData();
    body.set('taluk_id', talukId);
    body.set('area_type', areaType);
    if (areaType === 'urban') {
      body.set('ulb_id', ulbId);
      body.set('ward_no', wardNo);
    } else if (isCustomVillage) {
      body.set('village_name', customVillageName.trim());
      body.set('custom_village', 'true');
    } else {
      body.set('village_name', villageName);
    }
    body.set('category', category!);
    body.set('phone', normalisePhone(phone));
    if (description.trim()) body.set('description', description.trim());
    if (landmark.trim()) body.set('landmark', landmark.trim());
    if (gps) {
      body.set('lat', String(gps.lat));
      body.set('lng', String(gps.lng));
    }
    if (photo) body.set('photo', photo.blob, 'photo.jpg');
    if (typeof honeypot === 'string') body.set('website', honeypot);

    setSubmitting(true);
    try {
      const result = await api.createReport(body);
      saveRecent({ ticket: result.ticket_id, category: category!, createdAt: new Date().toISOString() });
      clearDraftStorage();
      setDraftRestored(false);
      setTicket(result.ticket_id);
    } catch (error) {
      const code = error instanceof ApiClientError ? error.code : 'INTERNAL';
      setApiError(t(`err.${code}` as TKey) === `err.${code}` ? t('err.INTERNAL') : t(`err.${code}` as TKey));
      requestAnimationFrame(() => summaryRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  }

  function resetForm() {
    clearDraftStorage();
    setDraftRestored(false);
    setTicket(null);
    setCategory(null);
    setTalukId('');
    setAreaType('urban');
    setUlbId('');
    setWardNo('');
    setVillageQuery('');
    setVillageName('');
    setCustomVillageName('');
    setLandmark('');
    setGps(null);
    setGpsState('idle');
    setPhoto(null);
    setPhotoError(null);
    setDescription('');
    setPhone('');
    setErrors({});
    setApiError(null);
    if (searchParams.size > 0) setSearchParams({}, { replace: true });
  }

  if (ticket) return <SuccessCard ticket={ticket} headingRef={successRef} onReset={resetForm} />;

  const errorList = Object.values(errors).filter(Boolean) as string[];

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('report.title')}</h1>
          <p className="mt-1 text-ink-soft">{t('report.intro')}</p>
        </div>
        {draftRestored && (
          <div className="flex items-center gap-2 rounded-md border border-brand-100 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700">
            <span>{t('report.draftRestored')}</span>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded bg-surface px-2 py-0.5 font-semibold text-ink hover:bg-canvas"
            >
              <RotateCcw aria-hidden="true" className="size-3" />
              {t('report.draftClear')}
            </button>
          </div>
        )}
      </div>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_23rem] xl:grid-cols-[1fr_25rem] xl:gap-12">
        <form onSubmit={onSubmit} noValidate className="space-y-8" aria-label={t('report.title')}>
          <div ref={summaryRef} tabIndex={-1} className="outline-none">
            {(errorList.length > 0 || apiError) && (
              <Notice tone="alert" role="alert" title={t('report.errors.summary')}>
                <ul className="list-disc ps-5">
                  {apiError && <li>{apiError}</li>}
                  {errorList.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </Notice>
            )}
          </div>

          {/* Step 1: category */}
          <fieldset className="card p-5 sm:p-6" aria-describedby={errors.category ? 'category-error' : undefined}>
            <legend className="px-1 text-lg font-bold">
              <StepNumber n={1} /> {t('report.step1')}
            </legend>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CATEGORIES.map((c) => (
                <label key={c} className="block cursor-pointer">
                  <input
                    type="radio"
                    name="category"
                    value={c}
                    checked={category === c}
                    onChange={() => {
                      setCategory(c);
                      setErrors((e) => ({ ...e, category: undefined }));
                    }}
                    className="peer visually-hidden"
                  />
                  <span className="flex min-h-28 flex-col items-start gap-3 rounded-lg border border-line bg-canvas/60 p-4 transition-colors duration-150 hover:border-brand-600 hover:bg-brand-50 peer-checked:border-brand-700 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-700 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600">
                    <CategoryIcon category={c} className="size-6 text-brand-700" />
                    <span className="text-sm leading-snug font-semibold">{categoryLabel(c)}</span>
                  </span>
                </label>
              ))}
            </div>
            {errors.category && (
              <p id="category-error" className="field-error">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {errors.category}
              </p>
            )}
          </fieldset>

          {/* Step 2: Vijayapura Cascading Location Picker */}
          <fieldset className="card space-y-5 p-5 sm:p-6">
            <legend className="px-1 text-lg font-bold">
              <StepNumber n={2} /> {t('report.step2')}
            </legend>

            {/* Dropdown 1: Taluk (All 13 Taluks of Vijayapura) */}
            <Field label={t('report.taluk.label')} required error={errors.taluk}>
              <select
                name="taluk_id"
                required
                className="input"
                value={talukId}
                onChange={(e) => onSelectTaluk(e.target.value)}
              >
                <option value="">{t('report.taluk.placeholder')}</option>
                {VIJAYAPURA_TALUKS.map((tk) => (
                  <option key={tk.id} value={tk.id}>
                    {lang === 'kn' ? `${tk.name_kn} (${tk.name_en})` : `${tk.name_en} (${tk.name_kn})`}
                  </option>
                ))}
              </select>
            </Field>

            {/* Control 2: Area Type (Urban Ward vs Rural Village) */}
            {selectedTaluk && (
              <div>
                <span className="label">{t('report.areaType.label')}</span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block cursor-pointer">
                    <input
                      type="radio"
                      name="area_type"
                      value="urban"
                      checked={areaType === 'urban'}
                      onChange={() => onSelectAreaType('urban')}
                      className="peer visually-hidden"
                    />
                    <span className="flex items-start gap-3 rounded-lg border border-line bg-canvas/60 p-4 transition-colors duration-150 hover:border-brand-600 peer-checked:border-brand-700 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-700">
                      <Building2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-700" />
                      <span>
                        <span className="block text-sm font-bold">{t('report.areaType.urban')}</span>
                        <span className="block text-xs text-ink-soft">{t('report.areaType.urbanSub')}</span>
                      </span>
                    </span>
                  </label>

                  <label className="block cursor-pointer">
                    <input
                      type="radio"
                      name="area_type"
                      value="rural"
                      checked={areaType === 'rural'}
                      onChange={() => onSelectAreaType('rural')}
                      className="peer visually-hidden"
                    />
                    <span className="flex items-start gap-3 rounded-lg border border-line bg-canvas/60 p-4 transition-colors duration-150 hover:border-brand-600 peer-checked:border-brand-700 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-700">
                      <Trees aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand-700" />
                      <span>
                        <span className="block text-sm font-bold">{t('report.areaType.rural')}</span>
                        <span className="block text-xs text-ink-soft">{t('report.areaType.ruralSub')}</span>
                      </span>
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Dynamic 3A: Urban -> Municipality (CC / TMC / TP) -> Ward 1..N */}
            {selectedTaluk && areaType === 'urban' && (
              <div className="grid gap-4 rounded-lg border border-line bg-canvas p-4 sm:grid-cols-2">
                <Field label={t('report.ulb.label')} required error={errors.ulb}>
                  <select
                    name="ulb_id"
                    required
                    className="input"
                    value={ulbId}
                    onChange={(e) => {
                      setUlbId(e.target.value);
                      setWardNo('');
                      setErrors((x) => ({ ...x, ulb: undefined, ward: undefined }));
                    }}
                  >
                    {selectedTaluk.urban_bodies.length > 1 && (
                      <option value="">{t('report.ulb.placeholder')}</option>
                    )}
                    {selectedTaluk.urban_bodies.map((u) => (
                      <option key={u.id} value={u.id}>
                        {lang === 'kn' ? u.name_kn : u.name_en} — {t('report.ulb.wardsTag', { n: u.wards })}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label={t('report.ward.label')} required error={errors.ward}>
                  <select
                    name="ward_no"
                    required
                    disabled={!selectedUlb}
                    className="input"
                    value={wardNo}
                    onChange={(e) => {
                      setWardNo(e.target.value);
                      setErrors((x) => ({ ...x, ward: undefined }));
                    }}
                  >
                    <option value="">{t('report.ward.placeholder')}</option>
                    {selectedUlb &&
                      Array.from({ length: selectedUlb.wards }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {t('common.ward')} {n}
                        </option>
                      ))}
                  </select>
                </Field>
              </div>
            )}

            {/* Dynamic 3B: Rural -> Search Filter + Village Dropdown + Custom Hamlet/Tanda */}
            {selectedTaluk && areaType === 'rural' && (
              <div className="space-y-3 rounded-lg border border-line bg-canvas p-4">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute start-3 top-3.5 size-4 text-ink-faint"
                  />
                  <input
                    type="search"
                    aria-label={t('report.village.searchPlaceholder')}
                    placeholder={t('report.village.searchPlaceholder')}
                    value={villageQuery}
                    onChange={(e) => setVillageQuery(e.target.value)}
                    className="input min-h-11 ps-9 text-sm"
                  />
                </div>

                <Field label={t('report.village.label')} required error={!isCustomVillage ? errors.village : undefined}>
                  <select
                    name="village_name"
                    required
                    className="input"
                    value={villageName}
                    onChange={(e) => {
                      setVillageName(e.target.value);
                      if (e.target.value !== OTHER_VILLAGE) setCustomVillageName('');
                      setErrors((x) => ({ ...x, village: undefined }));
                    }}
                  >
                    <option value="">
                      {filteredVillages.length === 0
                        ? t('report.village.noMatch')
                        : t('report.village.placeholder', { n: filteredVillages.length })}
                    </option>
                    {filteredVillages.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                    <option value={OTHER_VILLAGE}>{t('report.village.otherOption')}</option>
                  </select>
                </Field>

                {/* Quick-tap chips when typing a search query */}
                {villageQuery.trim().length > 0 && filteredVillages.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {filteredVillages.slice(0, 8).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => {
                          setVillageName(v);
                          setCustomVillageName('');
                          setErrors((x) => ({ ...x, village: undefined }));
                        }}
                        className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${
                          villageName === v
                            ? 'border-brand-700 bg-brand-700 text-white'
                            : 'border-brand-100 bg-surface text-brand-700 hover:bg-brand-50'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                )}

                {/* 1-tap fallback if searched village/tanda is not in the key list */}
                {villageQuery.trim().length >= 2 && filteredVillages.length === 0 && !isCustomVillage && (
                  <button
                    type="button"
                    onClick={() => {
                      setVillageName(OTHER_VILLAGE);
                      setCustomVillageName(villageQuery.trim());
                      setErrors((x) => ({ ...x, village: undefined }));
                    }}
                    className="btn btn-secondary btn-sm bg-surface"
                  >
                    {t('report.village.otherOption')}: &ldquo;{villageQuery.trim()}&rdquo;
                  </button>
                )}

                {isCustomVillage && (
                  <Field
                    label={t('report.village.customLabel')}
                    required
                    hint={t('report.village.customHint')}
                    error={errors.village}
                  >
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      placeholder={t('report.village.customPlaceholder')}
                      className="input"
                      value={customVillageName}
                      onChange={(e) => {
                        setCustomVillageName(e.target.value);
                        if (errors.village) setErrors((x) => ({ ...x, village: undefined }));
                      }}
                    />
                  </Field>
                )}
              </div>
            )}

            <Field
              label={t('report.landmark.label')}
              optionalLabel={t('common.optional')}
              hint={t('report.landmark.hint')}
            >
              <input
                name="landmark"
                type="text"
                className="input"
                maxLength={LIMITS.landmark}
                autoComplete="off"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                enterKeyHint="next"
              />
            </Field>

            <div>
              {gps ? (
                <div className="flex items-center justify-between gap-3 rounded-md border border-ok-200 bg-ok-50 px-3.5 py-2.5 text-sm font-medium text-ok-700">
                  <span className="flex items-center gap-2">
                    <Check aria-hidden="true" className="size-4" />
                    {t('report.gps.done')}
                  </span>
                  <button type="button" className="btn btn-secondary btn-sm bg-surface" onClick={() => setGps(null)}>
                    <X aria-hidden="true" className="size-4" />
                    {t('report.gps.remove')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary w-full sm:w-auto"
                  onClick={useGps}
                  disabled={gpsState === 'loading'}
                >
                  {gpsState === 'loading' ? (
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  ) : (
                    <LocateFixed aria-hidden="true" className="size-4 text-brand-700" />
                  )}
                  {gpsState === 'loading' ? t('report.gps.getting') : t('report.gps.use')}
                </button>
              )}
              {gpsState === 'failed' && (
                <p role="status" className="mt-2 flex items-start gap-1.5 text-sm text-ink-soft">
                  <MapPinOff aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {t('report.gps.failed')}
                </p>
              )}
            </div>
          </fieldset>

          {/* Step 3: photo + description */}
          <fieldset className="card space-y-4 p-5 sm:p-6">
            <legend className="px-1 text-lg font-bold">
              <StepNumber n={3} /> {t('report.step3')}
            </legend>

            <div>
              <span className="label">
                {t('report.photo.label')} <span className="font-normal text-ink-faint">({t('common.optional')})</span>
              </span>
              <input
                ref={fileRef}
                id="photo-input"
                type="file"
                name="photo_picker"
                accept={ACCEPTED_TYPES.join(',')}
                className="visually-hidden"
                onChange={(e) => void onPhoto(e.target.files?.[0])}
                aria-describedby="photo-hint"
              />
              {photo ? (
                <div className="flex items-center gap-4 rounded-lg border border-line bg-canvas p-3">
                  <img src={photo.url} alt="" className="size-20 rounded-md object-cover" />
                  <div className="flex flex-wrap gap-2">
                    <label htmlFor="photo-input" className="btn btn-secondary btn-sm cursor-pointer bg-surface">
                      <Camera aria-hidden="true" className="size-4 text-brand-700" />
                      {t('report.photo.change')}
                    </label>
                    <button type="button" className="btn btn-secondary btn-sm bg-surface" onClick={() => setPhoto(null)}>
                      <ImageOff aria-hidden="true" className="size-4" />
                      {t('report.photo.remove')}
                    </button>
                  </div>
                </div>
              ) : (
                <label htmlFor="photo-input" className="btn btn-secondary w-full cursor-pointer sm:w-auto">
                  <Camera aria-hidden="true" className="size-4 text-brand-700" />
                  {t('report.photo.add')}
                </label>
              )}
              <p id="photo-hint" className="hint">
                {t('report.photo.hint')}
              </p>
              {photoError && (
                <p role="alert" className="field-error">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {photoError}
                </p>
              )}
            </div>

            <Field
              label={t('report.desc.label')}
              optionalLabel={t('common.optional')}
              hint={`${t('report.desc.hint')} ${description.length}/${LIMITS.description}`}
            >
              <textarea
                name="description"
                className="input"
                rows={3}
                maxLength={LIMITS.description}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
          </fieldset>

          {/* Step 4: phone */}
          <fieldset className="card p-5 sm:p-6">
            <legend className="px-1 text-lg font-bold">
              <StepNumber n={4} /> {t('report.step4')}
            </legend>
            <div className="mt-3 max-w-md">
              <Field label={t('report.phone.label')} required hint={t('report.phone.hint')} error={errors.phone}>
                <input
                  name="phone"
                  type="tel"
                  required
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={16}
                  className="input"
                  value={phone}
                  enterKeyHint="done"
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errors.phone) setErrors((x) => ({ ...x, phone: undefined }));
                  }}
                  onBlur={() =>
                    phone && !isValidPhone(phone) && setErrors((x) => ({ ...x, phone: t('report.errors.phone') }))
                  }
                />
              </Field>
            </div>
          </fieldset>

          {/* Honeypot */}
          <div aria-hidden="true" className="absolute -start-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Website
              <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
            </label>
          </div>

          <button type="submit" className="btn btn-primary w-full sm:w-auto sm:min-w-64" disabled={submitting}>
            {submitting && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            {submitting ? t('report.submitting') : t('report.submit')}
          </button>
        </form>

        {/* Right sticky column */}
        <aside className="space-y-5 lg:sticky lg:top-24">
          <div className="card-tint p-6">
            <div className="flex items-center gap-2 text-brand-700">
              <ShieldCheck aria-hidden="true" className="size-5" />
              <h2 className="text-base font-bold text-ink">{t('landing.workflow.eyebrow')}</h2>
            </div>
            <ol className="mt-4 space-y-3.5 text-sm">
              {(['s1', 's2', 's3', 's4'] as const).map((s, idx) => (
                <li key={s} className="flex gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-brand-100 bg-surface font-mono text-xs font-bold text-brand-700">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-ink">{t(`landing.workflow.${s}.title` as TKey)}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">{t(`landing.workflow.${s}.desc` as TKey)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          {(selectedTaluk || meta) && (
            <div className="card p-5">
              <h2 className="text-sm font-bold">{t('home.contacts.title')}</h2>
              <ul className="mt-3 divide-y divide-line text-sm">
                {selectedTaluk && (
                  <li className="flex items-center justify-between gap-2 py-2.5 first:pt-1">
                    <div>
                      <p className="text-xs font-semibold text-brand-700">
                        {t('report.contacts.talukControl', {
                          taluk: lang === 'kn' ? selectedTaluk.name_kn : selectedTaluk.name_en,
                        })}
                      </p>
                      <p className="font-semibold tabular-nums">{selectedTaluk.control_phone}</p>
                    </div>
                    <a href={telHref(selectedTaluk.control_phone)} className="btn btn-primary btn-sm">
                      <Phone aria-hidden="true" className="size-4" />
                      {t('common.call')}
                    </a>
                  </li>
                )}
                {meta &&
                  (
                    [
                      ['home.contacts.lineman', meta.contacts.lineman],
                      ['home.contacts.pdo', meta.contacts.pdo],
                    ] as const
                  ).map(([label, ph]) => (
                    <li key={label} className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0">
                      <div>
                        <p className="text-xs text-ink-soft">{t(label)}</p>
                        <p className="font-semibold tabular-nums">{ph}</p>
                      </div>
                      <a href={telHref(ph)} className="btn btn-secondary btn-sm">
                        <Phone aria-hidden="true" className="size-4 text-brand-700" />
                        {t('common.call')}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function StepNumber({ n }: { n: number }) {
  return (
    <span
      aria-hidden="true"
      className="me-2 inline-flex size-7 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white"
    >
      {n}
    </span>
  );
}

function SuccessCard({
  ticket,
  headingRef,
  onReset,
}: {
  ticket: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onReset: () => void;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(ticket);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-6">
      <div className="card-tint p-7 sm:p-9">
        <span className="flex size-12 items-center justify-center rounded-full border border-ok-200 bg-ok-50 text-ok-700">
          <Check aria-hidden="true" className="size-6" strokeWidth={2.25} />
        </span>
        <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-2xl font-bold outline-none">
          {t('report.success.title')}
        </h1>
        <p className="mt-1 text-ink-soft">{t('report.success.body')}</p>

        <div className="mt-6 rounded-lg border border-line bg-surface p-5">
          <p className="text-sm font-medium text-ink-soft">{t('report.success.ticket')}</p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-wider text-brand-700 select-all">{ticket}</p>
          <button type="button" onClick={() => void copy()} className="btn btn-secondary btn-sm mt-3">
            {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
            {copied ? t('common.copied') : t('common.copy')}
          </button>
          <span role="status" className="visually-hidden">
            {copied ? t('common.copied') : ''}
          </span>
        </div>
        <p className="hint">{t('report.success.saved')}</p>

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link to={`/resident/track/${ticket}`} className="btn btn-primary">
            {t('report.success.track')}
          </Link>
          <button type="button" className="btn btn-secondary bg-surface" onClick={onReset}>
            {t('report.success.another')}
          </button>
        </div>
      </div>
    </div>
  );
}
