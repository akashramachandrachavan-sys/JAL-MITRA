import {
  ArrowLeft,
  ArrowRight,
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
  Trees,
  TriangleAlert,
  Upload,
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
import { telHref, usePageTitle } from '../../lib/meta';
import { saveRecent } from '../../lib/recent';
import { useSession } from '../../lib/session';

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

type WizardStep = 1 | 2 | 3;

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
  const [searchParams, setSearchParams] = useSearchParams();
  usePageTitle(t('report.title'));

  const initialCat = searchParams.get('category');
  const initialTalukParam = searchParams.get('taluk') ?? '';
  const validInitialTaluk = getTaluk(initialTalukParam) ? initialTalukParam : '';
  const initialDraft = useMemo(() => loadDraft(), []);

  const [step, setStep] = useState<WizardStep>(1);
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

  function validateStep1(): FormErrors {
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
    return next;
  }

  function validateAll(): FormErrors {
    const next = validateStep1();
    if (!isValidPhone(phone)) next.phone = t('report.errors.phone');
    return next;
  }

  function goToStep2() {
    const step1Errs = validateStep1();
    setErrors(step1Errs);
    if (Object.keys(step1Errs).length > 0) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function goToStep3() {
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'instant' });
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

    if (step === 1) {
      goToStep2();
      return;
    }
    if (step === 2) {
      goToStep3();
      return;
    }

    const found = validateAll();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      if (found.category || found.taluk || found.ulb || found.ward || found.village) {
        setStep(1);
      }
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
    setStep(1);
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
  const locationSummary = selectedTaluk
    ? areaType === 'urban' && selectedUlb && wardNo
      ? `${lang === 'kn' ? selectedUlb.name_kn : selectedUlb.name_en} · ${t('common.ward')} ${wardNo}`
      : areaType === 'rural' && (isCustomVillage ? customVillageName.trim() : villageName)
        ? `${isCustomVillage ? customVillageName.trim() : villageName} (${lang === 'kn' ? selectedTaluk.name_kn : selectedTaluk.name_en})`
        : lang === 'kn'
          ? selectedTaluk.name_kn
          : selectedTaluk.name_en
    : null;

  const stepsMeta: { id: WizardStep; title: string }[] = [
    { id: 1, title: `${t('report.step1')} & ${t('common.taluk')}` },
    { id: 2, title: t('report.step3') },
    { id: 3, title: t('report.step4') },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header + Optional Taluk Emergency Control Strip */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{t('report.title')}</h1>
          <p className="mt-1 text-sm text-ink-soft sm:text-base">{t('report.intro')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedTaluk && (
            <a
              href={telHref(selectedTaluk.control_phone)}
              className="btn btn-secondary btn-sm"
              aria-label={`${t('common.call')}: ${t('report.contacts.talukControl', {
                taluk: lang === 'kn' ? selectedTaluk.name_kn : selectedTaluk.name_en,
              })}`}
            >
              <Phone aria-hidden="true" className="size-3.5 text-brand-700" />
              <span className="tabular-nums">{selectedTaluk.control_phone}</span>
            </a>
          )}
          {draftRestored && (
            <button type="button" onClick={resetForm} className="btn btn-secondary btn-sm">
              <RotateCcw aria-hidden="true" className="size-3.5" />
              {t('report.draftClear')}
            </button>
          )}
        </div>
      </div>

      {/* Stepper Bar */}
      <ol
        aria-label={t('report.progressStep', { current: step, total: 3 })}
        className="grid grid-cols-3 gap-2 rounded-lg border border-line bg-canvas p-1.5"
      >
        {stepsMeta.map((s) => {
          const active = step === s.id;
          const completed = step > s.id;
          return (
            <li key={s.id}>
              <button
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => {
                  if (s.id === 1) setStep(1);
                  else if (s.id === 2) goToStep2();
                  else {
                    const s1 = validateStep1();
                    if (Object.keys(s1).length === 0) setStep(3);
                    else {
                      setErrors(s1);
                      setStep(1);
                    }
                  }
                }}
                className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-surface text-brand-700 shadow-2xs'
                    : completed
                      ? 'text-ink hover:bg-surface/60'
                      : 'text-ink-faint hover:text-ink-soft'
                }`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold tabular-nums ${
                    active
                      ? 'bg-brand-700 text-white'
                      : completed
                        ? 'bg-ok-50 text-ok-700 border border-ok-200'
                        : 'bg-surface text-ink-faint border border-line'
                  }`}
                >
                  {completed ? <Check aria-hidden="true" className="size-3" strokeWidth={2.5} /> : s.id}
                </span>
                <span className="truncate">{s.title}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-6" aria-label={t('report.title')}>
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

        {/* STEP 1: Category + Location */}
        {step === 1 && (
          <div className="space-y-6">
            <fieldset className="card p-5 sm:p-6" aria-describedby={errors.category ? 'category-error' : undefined}>
              <legend className="px-1 text-base font-bold text-ink">{t('report.step1')}</legend>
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
                    <span className="flex min-h-24 flex-col items-start gap-2.5 rounded-lg border border-line bg-canvas/50 p-3.5 transition-colors duration-150 hover:border-brand-600 hover:bg-brand-50 peer-checked:border-brand-700 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-700 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600">
                      <CategoryIcon category={c} className="size-5 text-brand-700" />
                      <span className="text-sm leading-snug font-semibold text-ink">{categoryLabel(c)}</span>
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

            <fieldset className="card space-y-5 p-5 sm:p-6">
              <legend className="px-1 text-base font-bold text-ink">{t('report.step2')}</legend>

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
                      <span className="flex items-start gap-3 rounded-lg border border-line bg-canvas/50 p-3.5 transition-colors duration-150 hover:border-brand-600 peer-checked:border-brand-700 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-700">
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
                      <span className="flex items-start gap-3 rounded-lg border border-line bg-canvas/50 p-3.5 transition-colors duration-150 hover:border-brand-600 peer-checked:border-brand-700 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-700">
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

            <div className="flex justify-end">
              <button type="button" onClick={goToStep2} className="btn btn-primary min-h-11 px-6">
                <span>{t('report.nextStep')}</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Optional Photo + Short Description */}
        {step === 2 && (
          <div className="space-y-6">
            <fieldset className="card space-y-5 p-5 sm:p-6">
              <legend className="px-1 text-base font-bold text-ink">{t('report.step3')}</legend>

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
                    <img
                      src={photo.url}
                      alt=""
                      width={80}
                      height={80}
                      className="size-20 rounded-md object-cover"
                    />
                    <div className="flex flex-wrap gap-2">
                      <label htmlFor="photo-input" className="btn btn-secondary btn-sm cursor-pointer bg-surface">
                        <Camera aria-hidden="true" className="size-4 text-brand-700" />
                        {t('report.photo.change')}
                      </label>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm bg-surface"
                        onClick={() => setPhoto(null)}
                      >
                        <ImageOff aria-hidden="true" className="size-4" />
                        {t('report.photo.remove')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <label
                    htmlFor="photo-input"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      void onPhoto(e.dataTransfer.files?.[0]);
                    }}
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line-strong bg-canvas/50 px-4 py-6 text-center transition-colors hover:border-brand-700 hover:bg-brand-50/40"
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                      <Upload aria-hidden="true" className="size-5" />
                    </span>
                    <span className="text-sm font-semibold text-brand-700">{t('dept.detail.uploadPrompt')}</span>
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

            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(1)} className="btn btn-secondary">
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span>{t('report.prevStep')}</span>
              </button>
              <button type="button" onClick={goToStep3} className="btn btn-primary min-h-11 px-6">
                <span>{t('report.nextStep')}</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Mobile Number + Clean Summary + Submit */}
        {step === 3 && (
          <div className="space-y-6">
            {/* Compact Review Summary */}
            {category && locationSummary && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50/70 px-4 py-3 text-sm">
                <div className="flex min-w-0 items-center gap-2.5">
                  <CategoryIcon category={category} className="size-5 shrink-0 text-brand-700" />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">{categoryLabel(category)}</p>
                    <p className="truncate text-xs text-ink-soft">
                      {locationSummary}
                      {landmark.trim() ? ` · ${landmark.trim()}` : ''}
                    </p>
                  </div>
                </div>
                <button type="button" onClick={() => setStep(1)} className="btn btn-secondary btn-sm bg-surface">
                  {t('report.prevStep')}
                </button>
              </div>
            )}

            <fieldset className="card p-5 sm:p-6">
              <legend className="px-1 text-base font-bold text-ink">{t('report.step4')}</legend>
              <div className="mt-3 max-w-md">
                <Field label={t('report.phone.label')} required hint={t('report.phone.hint')} error={errors.phone}>
                  <input
                    name="phone"
                    type="tel"
                    required
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="9845012345…"
                    maxLength={16}
                    className="input tabular-nums"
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

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(2)} className="btn btn-secondary">
                <ArrowLeft aria-hidden="true" className="size-4" />
                <span>{t('report.prevStep')}</span>
              </button>
              <button type="submit" className="btn btn-primary min-h-12 px-8 text-base" disabled={submitting}>
                {submitting && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
                {submitting ? t('report.submitting') : t('report.submit')}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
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
  const { officer } = useSession();
  const [copied, setCopied] = useState(false);
  const canOpenDept =
    Boolean(officer) ||
    (typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'));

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

        <div className="mt-4 rounded-md border border-brand-100 bg-surface px-3.5 py-2.5 text-xs font-medium text-brand-700">
          {t('report.success.nextStage')}
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={`/track/${ticket}`} className="btn btn-primary">
            {t('report.success.track')}
          </Link>
          {canOpenDept && (
            <Link
              to={`/department/queue?ticket=${encodeURIComponent(ticket)}`}
              className="btn btn-secondary bg-surface"
            >
              <Building2 aria-hidden="true" className="size-4 text-brand-700" />
              <span>{t('report.success.openTriage')}</span>
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          )}
          <button type="button" className="btn btn-secondary bg-surface" onClick={onReset}>
            {t('report.success.another')}
          </button>
        </div>
      </div>
    </div>
  );
}
