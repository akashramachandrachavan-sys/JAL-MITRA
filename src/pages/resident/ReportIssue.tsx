import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Copy,
  ExternalLink,
  LoaderCircle,
  LocateFixed,
  MapPinOff,
  MessageSquarePlus,
  RefreshCw,
  Trees,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CATEGORIES, LIMITS, type Category } from '../../../shared/types';
import {
  DEPARTMENT_CATALOG,
  getHandlingOfficeLabel,
  resolveDepartmentRouting,
} from '../../../shared/departments';
import { getTaluk, VIJAYAPURA_TALUKS, type AreaType } from '../../../shared/vijayapura';
import { Field } from '../../components/Field';
import { SelectBox } from '../../components/SelectBox';
import { CategoryIcon, DepartmentBadge, Notice } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError } from '../../lib/api';
import { ACCEPTED_TYPES, prepareImage } from '../../lib/image';
import { usePageTitle } from '../../lib/meta';
import { saveRecent } from '../../lib/recent';

const GpsPreviewMap = lazy(() => import('../../components/GpsPreviewMap'));

interface FormErrors {
  category?: string;
  otherDetail?: string;
  taluk?: string;
  ulb?: string;
  ward?: string;
  village?: string;
  photos?: string;
  reporterName?: string;
  phone?: string;
}

interface ReportDraft {
  category: Category | null;
  otherDetail: string;
  talukId: string;
  areaType: AreaType;
  ulbId: string;
  wardNo: string;
  villageName: string;
  customVillageName: string;
  landmark: string;
  description: string;
  reporterName: string;
}

type WizardStep = 1 | 2 | 3;

const DRAFT_KEY = 'jm_report_draft';
const OTHER_VILLAGE = '__other__';
const VISUAL_CATEGORIES: readonly Exclude<Category, 'other'>[] = [
  'muddy_water',
  'bad_smell_taste',
  'sewage_mixing',
  'pipe_leak',
  'tank_contamination',
  'no_supply',
];

const normalisePhone = (value: string) => value.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');
const isValidPhone = (value: string) => /^[6-9]\d{9}$/.test(normalisePhone(value));

function loadDraft(): ReportDraft | null {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<ReportDraft>;
    if (!d || typeof d !== 'object') return null;
    const hasMeaningful = Boolean(
      d.category || d.otherDetail || d.talukId || d.landmark || d.description || d.villageName || d.customVillageName,
    );
    if (!hasMeaningful) return null;
    return {
      category: CATEGORIES.includes(d.category as Category) ? (d.category as Category) : null,
      otherDetail: typeof d.otherDetail === 'string' ? d.otherDetail : '',
      talukId: typeof d.talukId === 'string' && getTaluk(d.talukId) ? d.talukId : '',
      areaType: d.areaType === 'rural' ? 'rural' : 'urban',
      ulbId: typeof d.ulbId === 'string' ? d.ulbId : '',
      wardNo: typeof d.wardNo === 'string' ? d.wardNo : '',
      villageName: typeof d.villageName === 'string' ? d.villageName : '',
      customVillageName: typeof d.customVillageName === 'string' ? d.customVillageName : '',
      landmark: typeof d.landmark === 'string' ? d.landmark : '',
      description: typeof d.description === 'string' ? d.description : '',
      reporterName: typeof d.reporterName === 'string' ? d.reporterName : '',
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
  const [category, setCategory] = useState<Category | null>(() => {
    if (CATEGORIES.includes(initialCat as Category)) return initialCat as Category;
    return initialDraft?.category ?? null;
  });
  const [otherDetail, setOtherDetail] = useState(() => initialDraft?.otherDetail ?? '');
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
  const [villageName, setVillageName] = useState(() => (validInitialTaluk ? '' : initialDraft?.villageName ?? ''));
  const [customVillageName, setCustomVillageName] = useState(() =>
    validInitialTaluk ? '' : initialDraft?.customVillageName ?? '',
  );

  const [landmark, setLandmark] = useState(() => initialDraft?.landmark ?? '');
  const [gps, setGps] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [gpsState, setGpsState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [description, setDescription] = useState(() => initialDraft?.description ?? '');
  const [reporterName, setReporterName] = useState(() => initialDraft?.reporterName ?? '');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [ticket, setTicket] = useState<string | null>(null);

  const summaryRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), [photos]);
  useEffect(() => {
    if (ticket) successRef.current?.focus();
  }, [ticket]);

  useEffect(() => {
    if (ticket) return;
    try {
      const payload: ReportDraft = {
        category,
        otherDetail,
        talukId,
        areaType,
        ulbId,
        wardNo,
        villageName,
        customVillageName,
        landmark,
        description,
        reporterName,
      };
      const hasData = Boolean(
        category || otherDetail || talukId || landmark || description || reporterName || villageName || customVillageName,
      );
      if (hasData) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
      else sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore unavailable storage */
    }
  }, [ticket, category, otherDetail, talukId, areaType, ulbId, wardNo, villageName, customVillageName, landmark, description, reporterName]);

  const selectedTaluk = useMemo(() => getTaluk(talukId), [talukId]);
  const selectedUlb = useMemo(
    () => selectedTaluk?.urban_bodies.find((u) => u.id === ulbId) ?? null,
    [selectedTaluk, ulbId],
  );
  const isCustomVillage = villageName === OTHER_VILLAGE;
  const routingPreview = useMemo(
    () => (category ? resolveDepartmentRouting(areaType, category) : null),
    [areaType, category],
  );
  const routingOffice = useMemo(() => {
    if (!routingPreview || !selectedTaluk) return null;
    const village =
      areaType === 'rural' ? (isCustomVillage ? customVillageName.trim() : villageName) || null : null;
    return getHandlingOfficeLabel(
      {
        taluk_id: selectedTaluk.id,
        area_type: areaType,
        ulb_id: areaType === 'urban' ? ulbId || null : null,
        village_name: village,
      },
      routingPreview.current_dept,
      routingPreview.authority_tier,
      lang,
    );
  }, [routingPreview, selectedTaluk, areaType, isCustomVillage, customVillageName, villageName, ulbId, lang]);

  function onSelectTaluk(nextId: string) {
    setTalukId(nextId);
    const tk = getTaluk(nextId);
    setUlbId(tk && tk.urban_bodies.length === 1 ? tk.urban_bodies[0]!.id : '');
    setWardNo('');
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
    else if (category === 'other' && otherDetail.trim().length < 3) {
      next.otherDetail = t('report.errors.other');
    }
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

  function validateStep2(): FormErrors {
    const next: FormErrors = {};
    if (photos.length === 0) next.photos = t('report.errors.photoRequired');
    return next;
  }

  function validateAll(): FormErrors {
    const next = { ...validateStep1(), ...validateStep2() };
    if (reporterName.trim().length < 2) next.reporterName = t('report.errors.reporter');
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
    const step2Errs = validateStep2();
    setErrors((prev) => ({ ...prev, ...step2Errs }));
    if (Object.keys(step2Errs).length > 0) {
      setPhotoError(step2Errs.photos ?? null);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function useGps() {
    if (!('geolocation' in navigator)) return setGpsState('failed');
    setGpsState('loading');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Number.isFinite(pos.coords.accuracy) ? Math.round(pos.coords.accuracy) : undefined,
        });
        setGpsState('idle');
      },
      () => setGpsState('failed'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    );
  }

  async function onPhotos(fileList: FileList | null) {
    setPhotoError(null);
    if (!fileList || fileList.length === 0) return;
    const remaining = LIMITS.maxPhotos - photos.length;
    if (remaining <= 0) return;
    const picked = Array.from(fileList).slice(0, remaining);
    const prepared: { blob: Blob; url: string }[] = [];
    try {
      for (const file of picked) {
        const blob = await prepareImage(file);
        prepared.push({ blob, url: URL.createObjectURL(blob) });
      }
      setPhotos((prev) => [...prev, ...prepared].slice(0, LIMITS.maxPhotos));
      setErrors((x) => ({ ...x, photos: undefined }));
    } catch (err) {
      prepared.forEach((p) => URL.revokeObjectURL(p.url));
      const code = err instanceof Error ? err.message : 'failed';
      setPhotoError(code === 'type' ? t('report.photo.invalid') : t('report.photo.failed'));
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  function removePhotoAt(index: number) {
    setPhotos((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((_, i) => i !== index);
    });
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
      if (found.category || found.otherDetail || found.taluk || found.ulb || found.ward || found.village) {
        setStep(1);
      } else if (found.photos) {
        setStep(2);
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
    body.set('reporter_name', reporterName.trim());
    body.set('phone', normalisePhone(phone));
    const combinedDesc =
      category === 'other' && otherDetail.trim()
        ? description.trim()
          ? `${otherDetail.trim()} — ${description.trim()}`
          : otherDetail.trim()
        : description.trim();
    if (combinedDesc) body.set('description', combinedDesc.slice(0, LIMITS.description));
    if (landmark.trim()) body.set('landmark', landmark.trim());
    if (gps) {
      body.set('lat', String(gps.lat));
      body.set('lng', String(gps.lng));
    }
    photos.forEach((p, idx) => body.append('photos', p.blob, `photo-${idx + 1}.jpg`));
    if (typeof honeypot === 'string') body.set('website', honeypot);

    setSubmitting(true);
    try {
      const result = await api.createReport(body);
      saveRecent({ ticket: result.ticket_id, category: category!, createdAt: new Date().toISOString() });
      clearDraftStorage();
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
    setTicket(null);
    setStep(1);
    setCategory(null);
    setOtherDetail('');
    setTalukId('');
    setAreaType('urban');
    setUlbId('');
    setWardNo('');
    setVillageName('');
    setCustomVillageName('');
    setLandmark('');
    setGps(null);
    setGpsState('idle');
    photos.forEach((p) => URL.revokeObjectURL(p.url));
    setPhotos([]);
    setPhotoError(null);
    setDescription('');
    setReporterName('');
    setPhone('');
    setErrors({});
    setApiError(null);
    if (searchParams.size > 0) setSearchParams({}, { replace: true });
  }

  if (ticket) {
    return (
      <SuccessCard
        ticket={ticket}
        headingRef={successRef}
        onReset={resetForm}
        routingDept={routingPreview?.current_dept ?? null}
        routingOffice={routingOffice?.office ?? null}
      />
    );
  }

  const errorList = Object.values(errors).filter(Boolean) as string[];

  const stepsMeta: { id: WizardStep; title: string }[] = [
    { id: 1, title: `${t('report.step1')} & ${t('common.taluk')}` },
    { id: 2, title: t('report.step3') },
    { id: 3, title: t('report.step4') },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">{t('report.title')}</h1>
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
                className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-semibold transition-colors ${active
                  ? 'bg-surface text-brand-700 shadow-2xs'
                  : completed
                    ? 'text-ink hover:bg-surface/60'
                    : 'text-ink-faint hover:text-ink-soft'
                  }`}
              >
                <span
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold tabular-nums ${active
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
                {VISUAL_CATEGORIES.map((c) => (
                  <label key={c} className="block cursor-pointer">
                    <input
                      type="radio"
                      name="category"
                      value={c}
                      checked={category === c}
                      onChange={() => {
                        setCategory(c);
                        setErrors((e) => ({ ...e, category: undefined, otherDetail: undefined }));
                      }}
                      className="peer visually-hidden"
                    />
                    <span className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface transition-all duration-150 hover:border-brand-600 peer-checked:border-brand-700 peer-checked:bg-brand-50/60 peer-checked:ring-2 peer-checked:ring-brand-700 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600">
                      <span className="relative block aspect-[16/9] w-full overflow-hidden border-b border-line bg-canvas">
                        <img
                          src={`/images/issues/${c}.svg`}
                          alt=""
                          loading="lazy"
                          className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </span>
                      <span className="flex flex-1 items-center gap-2 p-3">
                        <CategoryIcon category={c} className="size-4 shrink-0 text-brand-700" />
                        <span className="text-sm leading-snug font-semibold text-ink">{categoryLabel(c)}</span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>

              {/* 7th Option: Other water issue + custom explanation */}
              <div className="mt-3">
                <label className="block cursor-pointer">
                  <input
                    type="radio"
                    name="category"
                    value="other"
                    checked={category === 'other'}
                    onChange={() => {
                      setCategory('other');
                      setErrors((e) => ({ ...e, category: undefined }));
                    }}
                    className="peer visually-hidden"
                  />
                  <span className="flex items-center gap-3 rounded-lg border border-line bg-canvas/50 px-4 py-3.5 transition-colors duration-150 hover:border-brand-600 hover:bg-brand-50 peer-checked:border-brand-700 peer-checked:bg-brand-50 peer-checked:ring-2 peer-checked:ring-brand-700 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600">
                    <MessageSquarePlus aria-hidden="true" className="size-5 shrink-0 text-brand-700" />
                    <span className="text-sm font-semibold text-ink">{categoryLabel('other')}</span>
                  </span>
                </label>

                {category === 'other' && (
                  <div className="mt-3 rounded-lg border border-brand-100 bg-canvas p-4">
                    <Field label={t('report.other.label')} required error={errors.otherDetail}>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={LIMITS.description}
                        placeholder={t('report.other.placeholder')}
                        className="input bg-surface"
                        value={otherDetail}
                        onChange={(e) => {
                          setOtherDetail(e.target.value);
                          if (errors.otherDetail && e.target.value.trim().length >= 3) {
                            setErrors((x) => ({ ...x, otherDetail: undefined }));
                          }
                        }}
                      />
                    </Field>
                  </div>
                )}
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
                <SelectBox
                  value={talukId}
                  onChange={onSelectTaluk}
                  placeholder={t('report.taluk.placeholder')}
                  searchable
                  searchPlaceholder={lang === 'kn' ? 'ತಾಲೂಕು ಹುಡುಕಿ…' : 'Type to filter taluks…'}
                  options={VIJAYAPURA_TALUKS.map((tk) => ({
                    value: tk.id,
                    label: lang === 'kn' ? tk.name_kn : tk.name_en,
                  }))}
                />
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
                    <SelectBox
                      value={ulbId}
                      onChange={(next) => {
                        setUlbId(next);
                        setWardNo('');
                        setErrors((x) => ({ ...x, ulb: undefined, ward: undefined }));
                      }}
                      placeholder={t('report.ulb.placeholder')}
                      options={selectedTaluk.urban_bodies.map((u) => ({
                        value: u.id,
                        label: lang === 'kn' ? u.name_kn : u.name_en,
                        sublabel: t('report.ulb.wardsTag', { n: u.wards }),
                      }))}
                    />
                  </Field>

                  <Field label={t('report.ward.label')} required error={errors.ward}>
                    <SelectBox
                      value={wardNo}
                      disabled={!selectedUlb}
                      searchable
                      searchPlaceholder={lang === 'kn' ? 'ವಾರ್ಡ್ ಸಂಖ್ಯೆ ಹುಡುಕಿ…' : 'Search ward number…'}
                      onChange={(next) => {
                        setWardNo(next);
                        setErrors((x) => ({ ...x, ward: undefined }));
                      }}
                      placeholder={t('report.ward.placeholder')}
                      options={
                        selectedUlb
                          ? Array.from({ length: selectedUlb.wards }, (_, i) => ({
                            value: String(i + 1),
                            label: `${t('common.ward')} ${i + 1}`,
                          }))
                          : []
                      }
                    />
                  </Field>
                </div>
              )}

              {selectedTaluk && areaType === 'rural' && (
                <div className="space-y-3 rounded-lg border border-line bg-canvas p-4">
                  <Field label={t('report.village.label')} required error={!isCustomVillage ? errors.village : undefined}>
                    <SelectBox
                      value={villageName}
                      searchable
                      searchPlaceholder={t('report.village.searchPlaceholder')}
                      emptyText={t('report.village.noMatch')}
                      placeholder={t('report.village.placeholder', { n: selectedTaluk.villages.length })}
                      onChange={(next) => {
                        setVillageName(next);
                        if (next !== OTHER_VILLAGE) setCustomVillageName('');
                        setErrors((x) => ({ ...x, village: undefined }));
                      }}
                      options={[
                        ...selectedTaluk.villages.map((v) => ({ value: v, label: v })),
                        { value: OTHER_VILLAGE, label: t('report.village.otherOption') },
                      ]}
                    />
                  </Field>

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
                        className="input bg-surface"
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
                  <div className="space-y-3 rounded-lg border border-ok-200 bg-ok-50 p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-semibold text-ok-700">
                        <Check aria-hidden="true" className="size-4 shrink-0" />
                        <span>{t('report.gps.done')}</span>
                        {gps.accuracy !== undefined && (
                          <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-xs font-medium text-ink-soft">
                            ±{gps.accuracy}m
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm bg-surface"
                          onClick={useGps}
                          disabled={gpsState === 'loading'}
                        >
                          <RefreshCw
                            aria-hidden="true"
                            className={`size-3.5 text-brand-700 ${gpsState === 'loading' ? 'animate-spin' : ''}`}
                          />
                          <span>{lang === 'kn' ? 'ನವೀಕರಿಸಿ' : 'Refresh'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm bg-surface"
                          onClick={() => setGps(null)}
                        >
                          <X aria-hidden="true" className="size-4" />
                          <span>{t('report.gps.remove')}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <Suspense
                        fallback={
                          <div className="flex h-44 items-center justify-center rounded-md border border-ok-200/70 bg-surface">
                            <LoaderCircle aria-hidden="true" className="size-5 animate-spin text-brand-700" />
                          </div>
                        }
                      >
                        <GpsPreviewMap lat={gps.lat} lng={gps.lng} label={t('report.gps.done')} />
                      </Suspense>

                      <div className="flex flex-col justify-between gap-3 rounded-md border border-ok-200/70 bg-surface p-3.5">
                        <div className="space-y-3">
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                              {lang === 'kn' ? 'ಅಕ್ಷಾಂಶ (Latitude)' : 'Latitude'}
                            </p>
                            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-ink">
                              {gps.lat.toFixed(6)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-faint">
                              {lang === 'kn' ? 'ರೇಖಾಂಶ (Longitude)' : 'Longitude'}
                            </p>
                            <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-ink">
                              {gps.lng.toFixed(6)}
                            </p>
                          </div>
                        </div>
                        <a
                          href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(gps.lat)}&mlon=${encodeURIComponent(gps.lng)}#map=17/${encodeURIComponent(gps.lat)}/${encodeURIComponent(gps.lng)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
                        >
                          <span>{t('dept.detail.gps')}</span>
                          <ExternalLink aria-hidden="true" className="size-3.5" />
                        </a>
                      </div>
                    </div>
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

            {routingPreview && (
              <div className="rounded-lg border border-brand-100 bg-brand-50/70 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-ink-soft">
                    {t('report.routingPreview', { dept: '' }).replace(/:\s*$/, '')}:
                  </span>
                  <DepartmentBadge department={routingPreview.current_dept} />
                </div>
                {routingOffice && (
                  <p className="mt-1.5 text-xs font-medium text-ink">
                    {t('report.routingOffice', { office: `${routingOffice.office} (${routingOffice.officerTitle})` })}
                  </p>
                )}
                {routingPreview.dept_pipeline.length > 1 && (
                  <p className="mt-1 text-xs text-ink-soft">
                    {t('report.routingPipeline', {
                      steps: routingPreview.dept_pipeline
                        .map((d) => (lang === 'kn' ? DEPARTMENT_CATALOG[d].short_kn : DEPARTMENT_CATALOG[d].short_en))
                        .join(' → '),
                    })}
                  </p>
                )}
              </div>
            )}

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
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="label mb-0">
                    {t('report.photo.label')} <span className="text-alert-700">*</span>
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-ink-soft">
                    {photos.length} / {LIMITS.maxPhotos}
                  </span>
                </div>
                <input
                  ref={fileRef}
                  id="photo-input"
                  type="file"
                  name="photo_picker"
                  multiple
                  accept={ACCEPTED_TYPES.join(',')}
                  className="visually-hidden"
                  onChange={(e) => void onPhotos(e.target.files)}
                  aria-describedby="photo-hint"
                />

                {photos.length > 0 && (
                  <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {photos.map((p, idx) => (
                      <div
                        key={p.url}
                        className="group relative overflow-hidden rounded-lg border border-line bg-canvas"
                      >
                        <img
                          src={p.url}
                          alt={`Upload ${idx + 1}`}
                          className="aspect-square w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => removePhotoAt(idx)}
                          aria-label={t('report.photo.remove')}
                          className="absolute end-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-ink/80 text-white transition-colors hover:bg-alert-700"
                        >
                          <X aria-hidden="true" className="size-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {photos.length < LIMITS.maxPhotos && (
                  <label
                    htmlFor="photo-input"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      void onPhotos(e.dataTransfer.files);
                    }}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed bg-canvas/50 px-4 py-6 text-center transition-colors hover:border-brand-700 hover:bg-brand-50/40 ${errors.photos && photos.length === 0 ? 'border-alert-700 bg-alert-50/40' : 'border-line-strong'
                      }`}
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                      <Upload aria-hidden="true" className="size-5" />
                    </span>
                    <span className="text-sm font-semibold text-brand-700">
                      {photos.length === 0 ? t('report.photo.dropHint') : t('report.photo.change')}
                    </span>
                  </label>
                )}

                <p id="photo-hint" className="hint font-medium text-ink-soft">
                  {t('report.photo.hint')}
                </p>
                {(photoError || errors.photos) && (
                  <p role="alert" className="field-error">
                    <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    {photoError ?? errors.photos}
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

        {/* STEP 3: Mobile Number + Submit */}
        {step === 3 && (
          <div className="space-y-6">
            <fieldset className="card space-y-5 p-5 sm:p-6">
              <legend className="px-1 text-base font-bold text-ink">{t('report.step4')}</legend>
              <div className="grid max-w-2xl gap-5 sm:grid-cols-2">
                <Field label={t('report.reporter.label')} required error={errors.reporterName}>
                  <input
                    name="reporter_name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={LIMITS.reporterName}
                    autoComplete="name"
                    placeholder={t('report.reporter.placeholder')}
                    className="input"
                    value={reporterName}
                    enterKeyHint="next"
                    onChange={(e) => {
                      setReporterName(e.target.value);
                      if (errors.reporterName && e.target.value.trim().length >= 2) {
                        setErrors((x) => ({ ...x, reporterName: undefined }));
                      }
                    }}
                  />
                </Field>

                <Field label={t('report.phone.label')} required error={errors.phone}>
                  <input
                    name="phone"
                    type="tel"
                    required
                    inputMode="numeric"
                    autoComplete="tel-national"
                    placeholder="9845012345"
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
  routingDept,
  routingOffice,
}: {
  ticket: string;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
  onReset: () => void;
  routingDept: keyof typeof DEPARTMENT_CATALOG | null;
  routingOffice: string | null;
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
          {routingDept && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs text-ink-soft">
              <span className="font-medium">{t('report.success.routedTo')}:</span>
              <DepartmentBadge department={routingDept} compact />
              {routingOffice && <span className="text-ink-faint">· {routingOffice}</span>}
            </div>
          )}
          <button type="button" onClick={() => void copy()} className="btn btn-secondary btn-sm mt-3">
            {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
            {copied ? t('common.copied') : t('common.copy')}
          </button>
          <span role="status" className="visually-hidden">
            {copied ? t('common.copied') : ''}
          </span>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="btn btn-secondary bg-surface" onClick={onReset}>
            {t('report.success.another')}
          </button>
          <Link to={`/track/${ticket}`} className="btn btn-primary min-h-12 px-7 text-base">
            <span>{t('report.success.track')}</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
