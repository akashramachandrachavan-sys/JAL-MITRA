import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Camera,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  HardHat,
  LoaderCircle,
  MapPin,
  MessageSquare,
  Phone,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  DEPARTMENT_CATALOG,
  DEPARTMENTS,
  getHandlingOfficeLabel,
  getTierLabel,
  type AuthorityTier,
  type DepartmentId,
} from '../../../shared/departments';
import { LIMITS, type Lineman, type TurbidityLevel } from '../../../shared/types';
import { formatLocationLabel, getTaluk } from '../../../shared/vijayapura';
import { Field } from '../../components/Field';
import { Sheet } from '../../components/Sheet';
import {
  CategoryIcon,
  DepartmentBadge,
  FtkCard,
  Notice,
  PriorityBadge,
  SlaBadge,
  Spinner,
  StatusBadge,
  TierBadge,
} from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError, type AdminUpdateAction } from '../../lib/api';
import { ACCEPTED_TYPES, prepareImage } from '../../lib/image';
import { useAsync } from '../../lib/use-async';

interface ReportDetailSheetProps {
  ticket: string;
  linemen: Lineman[];
  context?: 'triage' | 'field';
  initialMode?: AdminUpdateAction;
  onClose: () => void;
  onUpdated: () => void;
  onUnauthenticated: () => void;
}

function cleanPhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

export function ReportDetailSheet({
  ticket,
  linemen,
  context = 'triage',
  initialMode,
  onClose,
  onUpdated,
  onUnauthenticated,
}: ReportDetailSheetProps) {
  const { t, lang, category, formatDate } = useI18n();
  const uploadInputId = useId();

  const detail = useAsync(() => api.admin.report(ticket), [ticket]);
  const [mode, setMode] = useState<AdminUpdateAction>(
    initialMode ?? (context === 'field' ? 'resolve' : 'start'),
  );
  const [assigneeId, setAssigneeId] = useState('');
  const [targetDept, setTargetDept] = useState<DepartmentId>('water_lab');
  const [targetTier, setTargetTier] = useState<AuthorityTier>(2);
  const [remark, setRemark] = useState('');

  // After-work resolution proof photo state
  const [afterPhoto, setAfterPhoto] = useState<Blob | null>(null);
  const [afterPhotoName, setAfterPhotoName] = useState<string>('');
  const [afterPreview, setAfterPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  // Optional FTK water quality readings
  const [showFtk, setShowFtk] = useState(context === 'field' || initialMode === 'resolve');
  const [ftkPh, setFtkPh] = useState('');
  const [ftkChlorine, setFtkChlorine] = useState('');
  const [ftkTurbidity, setFtkTurbidity] = useState<'' | TurbidityLevel>('');
  const [ftkLabId, setFtkLabId] = useState('');

  const [assigneeError, setAssigneeError] = useState<string | null>(null);
  const [remarkError, setRemarkError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (detail.error?.status === 401) onUnauthenticated();
  }, [detail.error, onUnauthenticated]);

  useEffect(() => {
    if (!detail.data) return;
    if (initialMode) {
      if (detail.data.status === 'reported' && initialMode === 'resolve') {
        setMode('resolve');
      } else {
        setMode(initialMode);
      }
    } else if (detail.data.status === 'reported') {
      setMode('start');
    } else if (detail.data.status === 'in_progress') {
      setMode('resolve');
    }

    if (detail.data.assigned_to) {
      setAssigneeId(detail.data.assigned_to);
    } else {
      const candidates = linemen
        .filter((l) => l.active && l.taluk_id === detail.data!.taluk_id)
        .sort((a, b) => {
          const aDept = a.department === detail.data!.current_dept ? 0 : a.department === null ? 1 : 2;
          const bDept = b.department === detail.data!.current_dept ? 0 : b.department === null ? 1 : 2;
          const aExact = detail.data!.ulb_id && a.ulb_id === detail.data!.ulb_id ? 0 : 1;
          const bExact = detail.data!.ulb_id && b.ulb_id === detail.data!.ulb_id ? 0 : 1;
          return aDept - bDept || aExact - bExact || a.open_count - b.open_count;
        });
      const fallback = linemen.find((l) => l.active);
      setAssigneeId(candidates[0]?.id ?? fallback?.id ?? '');
    }

    const fallbackNextDept: DepartmentId =
      detail.data.next_dept ??
      (detail.data.current_dept === 'water_lab'
        ? detail.data.area_type === 'urban'
          ? 'ulb_water'
          : 'rdwsd_gp'
        : 'water_lab');
    setTargetDept(fallbackNextDept);
    setTargetTier(Math.min(3, detail.data.authority_tier + 1) as AuthorityTier);

    if (detail.data.ftk) {
      setFtkPh(detail.data.ftk.ph !== null ? String(detail.data.ftk.ph) : '');
      setFtkChlorine(detail.data.ftk.chlorine_ppm !== null ? String(detail.data.ftk.chlorine_ppm) : '');
      setFtkTurbidity(detail.data.ftk.turbidity ?? '');
      setFtkLabId(detail.data.ftk.lab_sample_id ?? '');
    }
  }, [detail.data, linemen, initialMode]);

  useEffect(() => {
    return () => {
      if (afterPreview) URL.revokeObjectURL(afterPreview);
    };
  }, [afterPreview]);

  const data = detail.data;
  const canEdit = data?.status === 'reported' || data?.status === 'in_progress';

  async function processPickedFile(file: File | undefined) {
    setPhotoError(null);
    if (!file) return;
    try {
      const blob = await prepareImage(file);
      if (afterPreview) URL.revokeObjectURL(afterPreview);
      setAfterPhoto(blob);
      setAfterPhotoName(file.name || 'repair-proof.jpg');
      setAfterPreview(URL.createObjectURL(blob));
    } catch (err) {
      const code = err instanceof Error ? err.message : 'failed';
      setPhotoError(code === 'type' ? t('report.photo.invalid') : t('report.photo.failed'));
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function onPickAfterPhoto(e: ChangeEvent<HTMLInputElement>) {
    void processPickedFile(e.target.files?.[0]);
  }

  function onDropAfterPhoto(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    void processPickedFile(file);
  }

  function removeAfterPhoto() {
    if (afterPreview) URL.revokeObjectURL(afterPreview);
    setAfterPhoto(null);
    setAfterPhotoName('');
    setAfterPreview(null);
    setPhotoError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!data || !canEdit || saving) return;
    setSaveError(null);
    setSavedBanner(false);
    setPhotoError(null);

    const chosenWorker = linemen.find((l) => l.id === assigneeId);
    const needAssignee = mode === 'start' && !assigneeId && !data.assigned_to;

    // Require uploading a repair proof photo when resolving (unless already attached)
    const missingProofPhoto = mode === 'resolve' && !afterPhoto && !data.has_resolution_photo;

    // Auto-fill clean official note if left empty during Assign, Resolve, Handoff, or Escalate
    let finalRemark = remark.trim();
    if (!finalRemark) {
      if (mode === 'start' && chosenWorker) {
        finalRemark = `Assigned field worker ${chosenWorker.name} for on-site inspection and repair.`;
      } else if (mode === 'handoff') {
        const toLabel = DEPARTMENT_CATALOG[targetDept].short_en;
        finalRemark = `Completed current department stage and transferred complaint to ${toLabel}.`;
      } else if (mode === 'escalate') {
        finalRemark = `Escalated to ${getTierLabel(targetTier, 'en')} for priority intervention.`;
      } else if (mode === 'resolve') {
        finalRemark = chosenWorker
          ? `Field repair completed by ${chosenWorker.name} and verified with uploaded proof photo.`
          : 'Field repair completed and verified with uploaded proof photo.';
      }
    }
    const badRemark = finalRemark.length < 3;

    setAssigneeError(needAssignee ? t('err.ASSIGNEE_REQUIRED') : null);
    setRemarkError(badRemark ? t('dept.detail.remarkHint') : null);
    if (missingProofPhoto) setPhotoError(t('dept.detail.photoRequiredErr'));

    if (needAssignee || badRemark || missingProofPhoto) {
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }

    setSaving(true);
    try {
      const parsedPh = ftkPh.trim() !== '' ? Number(ftkPh) : undefined;
      const parsedChl = ftkChlorine.trim() !== '' ? Number(ftkChlorine) : undefined;
      const cleanLab = ftkLabId.trim() || undefined;
      const cleanTurb = ftkTurbidity || undefined;

      if (mode === 'resolve' && afterPhoto) {
        const ext = afterPhoto.type === 'image/png' ? 'png' : afterPhoto.type === 'image/webp' ? 'webp' : 'jpg';
        const form = new FormData();
        form.set('action', 'resolve');
        form.set('remark', finalRemark);
        if (assigneeId) form.set('assignee_id', assigneeId);
        if (parsedPh !== undefined && !Number.isNaN(parsedPh)) form.set('ftk_ph', String(parsedPh));
        if (parsedChl !== undefined && !Number.isNaN(parsedChl)) form.set('ftk_chlorine_ppm', String(parsedChl));
        if (cleanTurb) form.set('ftk_turbidity', cleanTurb);
        if (cleanLab) form.set('ftk_lab_sample_id', cleanLab);
        form.set('resolution_photo', afterPhoto, `resolution.${ext}`);
        await api.admin.update(ticket, form);
      } else {
        await api.admin.update(ticket, {
          action: mode,
          ...(mode !== 'reject' && mode !== 'escalate' && assigneeId ? { assignee_id: assigneeId } : {}),
          ...(mode === 'handoff' ? { target_dept: targetDept } : {}),
          ...(mode === 'escalate' ? { target_tier: targetTier } : {}),
          remark: finalRemark,
          ...(mode !== 'reject' && parsedPh !== undefined && !Number.isNaN(parsedPh) ? { ftk_ph: parsedPh } : {}),
          ...(mode !== 'reject' && parsedChl !== undefined && !Number.isNaN(parsedChl)
            ? { ftk_chlorine_ppm: parsedChl }
            : {}),
          ...(mode !== 'reject' && cleanTurb ? { ftk_turbidity: cleanTurb } : {}),
          ...(mode !== 'reject' && cleanLab ? { ftk_lab_sample_id: cleanLab } : {}),
        });
      }

      setRemark('');
      removeAfterPhoto();
      setSavedBanner(true);
      detail.reload();
      onUpdated();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        onUnauthenticated();
        return;
      }
      const code = err instanceof ApiClientError ? err.code : 'INTERNAL';
      const key = `err.${code}` as TKey;
      setSaveError(t(key) === key ? t('err.INTERNAL') : t(key));
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setSaving(false);
    }
  }

  const loc = data ? formatLocationLabel(data, lang) : null;
  const activeLinemen = linemen.filter((l) => l.active);
  const { localWorkers, otherWorkers } = useMemo(() => {
    if (!data) return { localWorkers: activeLinemen, otherWorkers: [] as Lineman[] };
    const local = activeLinemen
      .filter((l) => l.taluk_id === data.taluk_id)
      .sort((a, b) => {
        const aExact = data.ulb_id && a.ulb_id === data.ulb_id ? 0 : 1;
        const bExact = data.ulb_id && b.ulb_id === data.ulb_id ? 0 : 1;
        return aExact - bExact || a.open_count - b.open_count;
      });
    const other = activeLinemen.filter((l) => l.taluk_id !== data.taluk_id);
    return { localWorkers: local, otherWorkers: other };
  }, [activeLinemen, data]);

  const selectedLineman =
    (assigneeId ? linemen.find((l) => l.id === assigneeId) : undefined) ??
    (data?.assigned_to ? linemen.find((l) => l.id === data.assigned_to) : undefined);

  const whatsappUrl =
    data && loc && selectedLineman?.phone
      ? `https://wa.me/${cleanPhoneDigits(selectedLineman.phone)}?text=${encodeURIComponent(
          [
            `Jal Mitra Dispatch: ${data.ticket_id}`,
            `Issue: ${category(data.category)} (${data.priority.toUpperCase()})`,
            `Location: ${loc.primary}, ${loc.secondary}`,
            data.landmark ? `Landmark: ${data.landmark}` : '',
            data.lat !== null && data.lng !== null
              ? `Map: https://www.openstreetmap.org/?mlat=${data.lat}&mlon=${data.lng}#map=17/${data.lat}/${data.lng}`
              : '',
          ]
            .filter(Boolean)
            .join('\n'),
        )}`
      : null;

  const availableModes: { id: AdminUpdateAction; label: string }[] =
    data?.status === 'reported'
      ? [
          { id: 'start', label: t('dept.detail.modeStart') },
          {
            id: 'handoff',
            label: data.next_dept
              ? t('dept.detail.handoffNextCta', {
                  dept: lang === 'kn' ? DEPARTMENT_CATALOG[data.next_dept].short_kn : DEPARTMENT_CATALOG[data.next_dept].short_en,
                })
              : t('dept.detail.modeHandoff'),
          },
          ...(data.authority_tier < 3 ? [{ id: 'escalate' as const, label: t('dept.detail.modeEscalate') }] : []),
          { id: 'resolve', label: t('dept.detail.modeResolve') },
          { id: 'reject', label: t('dept.detail.modeReject') },
        ]
      : data?.status === 'in_progress'
        ? [
            { id: 'resolve', label: t('dept.detail.modeResolve') },
            {
              id: 'handoff',
              label: data.next_dept
                ? t('dept.detail.handoffNextCta', {
                    dept: lang === 'kn' ? DEPARTMENT_CATALOG[data.next_dept].short_kn : DEPARTMENT_CATALOG[data.next_dept].short_en,
                  })
                : t('dept.detail.modeHandoff'),
            },
            { id: 'progress', label: t('dept.detail.modeProgress') },
            ...(data.authority_tier < 3 ? [{ id: 'escalate' as const, label: t('dept.detail.modeEscalate') }] : []),
            { id: 'reject', label: t('dept.detail.modeReject') },
          ]
        : [];
  const handlingOffice = data ? getHandlingOfficeLabel(data, data.current_dept, data.authority_tier, lang) : null;

  return (
    <Sheet title={t('dept.detail.title', { ticket })} onClose={onClose}>
      {detail.loading && !data && <Spinner label={t('common.loading')} />}

      {detail.error && !data && (
        <Notice tone="alert" role="alert" title={t(`err.${detail.error.code}` as TKey)}>
          <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={detail.reload}>
            {t('common.retry')}
          </button>
        </Notice>
      )}

      {data && loc && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={data.status} />
              <PriorityBadge priority={data.priority} />
              <SlaBadge slaDueAt={data.sla_due_at} status={data.status} />
            </div>
            <div className="flex items-center gap-3 text-xs">
              {context !== 'field' && data.status === 'in_progress' && (
                <Link
                  to={`/department/field-workers?ticket=${encodeURIComponent(data.ticket_id)}`}
                  onClick={onClose}
                  className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                >
                  <HardHat aria-hidden="true" className="size-3.5" />
                  {t('dept.detail.openFieldConsole')}
                </Link>
              )}
              <Link
                to={`/track/${data.ticket_id}`}
                onClick={onClose}
                className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
              >
                <span>{t('dept.detail.viewResidentTrack')}</span>
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </div>

          {savedBanner && <Notice tone="ok" role="status" title={t('dept.detail.saved')} />}

          {/* Department Routing & Authority Tier Card */}
          {handlingOffice && (
            <div className="rounded-lg border border-brand-100 bg-brand-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-700">
                  <Building2 aria-hidden="true" className="size-3.5" />
                  {t('dept.detail.deptSection')}
                </p>
                <TierBadge tier={data.authority_tier} />
              </div>
              <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-ink-faint">{t('dept.detail.currentDept')}</dt>
                  <dd className="mt-1">
                    <DepartmentBadge department={data.current_dept} />
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-ink-faint">{t('dept.detail.handlingOffice')}</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{handlingOffice.office}</dd>
                  <dd className="text-ink-soft">{handlingOffice.officerTitle}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-medium text-ink-faint">{t('dept.detail.nextDept')}</dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-2">
                    {data.next_dept ? (
                      <DepartmentBadge department={data.next_dept} compact />
                    ) : (
                      <span className="font-medium text-ink-soft">{t('dept.detail.noNextDept')}</span>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          {/* Complaint metadata card */}
          <dl className="grid gap-4 rounded-lg border border-line bg-canvas p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.issue')}</dt>
              <dd className="mt-0.5 flex items-center gap-2 font-semibold">
                <CategoryIcon category={data.category} className="size-4 text-brand-700" />
                {category(data.category)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.ward')}</dt>
              <dd className="mt-0.5 font-semibold">
                {loc.primary}
                <span className="block text-xs font-normal text-ink-soft">{loc.secondary}</span>
              </dd>
            </div>
            {data.landmark && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.landmark')}</dt>
                <dd className="mt-0.5 flex items-start gap-1.5 font-semibold">
                  <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-700" />
                  {data.landmark}
                </dd>
              </div>
            )}
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-ink-faint">GPS</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-2">
                {data.lat !== null && data.lng !== null ? (
                  <>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(data.lat)}&mlon=${encodeURIComponent(data.lng)}#map=17/${encodeURIComponent(data.lat)}/${encodeURIComponent(data.lng)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
                    >
                      <span className="font-mono text-xs tabular-nums">
                        {data.lat.toFixed(5)}, {data.lng.toFixed(5)}
                      </span>
                      <ExternalLink aria-hidden="true" className="size-3.5" />
                      <span className="sr-only">{t('dept.detail.gps')}</span>
                    </a>
                    <span className="rounded bg-surface px-1.5 py-0.5 text-[0.6875rem] font-medium text-ink-faint">
                      {data.gps_exact ? t('dept.detail.gpsExact') : t('dept.detail.gpsApprox')}
                    </span>
                  </>
                ) : (
                  <span className="text-ink-faint">{t('dept.detail.noGps')}</span>
                )}
              </dd>
            </div>
            {data.reporter_name && (
              <div>
                <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.reporter')}</dt>
                <dd className="mt-0.5 font-semibold text-ink">{data.reporter_name}</dd>
              </div>
            )}
            {data.description && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.description')}</dt>
                <dd className="mt-0.5 break-words whitespace-pre-wrap">{data.description}</dd>
              </div>
            )}
          </dl>

          {/* 1-Tap Lineman Dispatch Bar (Call + WhatsApp) */}
          {selectedLineman && (
            <div className="rounded-lg border border-brand-100 bg-brand-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                {t('dept.detail.dispatchTitle')}
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-ink">{selectedLineman.name}</p>
                  <p className="font-mono text-xs tabular-nums text-ink-soft">{selectedLineman.phone}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${selectedLineman.phone}`} className="btn btn-secondary btn-sm bg-surface">
                    <Phone aria-hidden="true" className="size-3.5" />
                    {t('dept.detail.callLineman')}
                  </a>
                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-primary btn-sm"
                    >
                      <MessageSquare aria-hidden="true" className="size-3.5" />
                      {t('dept.detail.whatsappDispatch')}
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Before & After Photos */}
          {(data.photo_urls.length > 0 || data.resolution_photo_url) && (
            <div className="space-y-4">
              {data.photo_urls.length > 0 && (
                <section>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                    {t('dept.detail.beforePhoto')} ({data.photo_urls.length})
                  </h3>
                  <div className={`grid gap-2.5 ${data.photo_urls.length > 1 ? 'grid-cols-2' : ''}`}>
                    {data.photo_urls.map((url, idx) => (
                      <a
                        key={url}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block overflow-hidden rounded-lg border border-line bg-canvas"
                      >
                        <img
                          src={url}
                          alt={`${t('dept.detail.beforePhoto')} ${idx + 1}`}
                          width={480}
                          height={224}
                          loading="lazy"
                          className="max-h-52 w-full object-contain"
                        />
                      </a>
                    ))}
                  </div>
                </section>
              )}
              {data.resolution_photo_url && (
                <section>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ok-700">
                    {t('dept.detail.afterPhoto')}
                  </h3>
                  <a
                    href={data.resolution_photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-lg border border-ok-200 bg-ok-50"
                  >
                    <img
                      src={data.resolution_photo_url}
                      alt={t('dept.detail.afterPhoto')}
                      width={480}
                      height={224}
                      loading="lazy"
                      className="max-h-56 w-full object-contain"
                    />
                  </a>
                </section>
              )}
            </div>
          )}

          {data.ftk && <FtkCard ftk={data.ftk} />}

          {/* Officer / Field Worker Action Form */}
          {canEdit ? (
            <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-4 rounded-lg border border-line p-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  {t('dept.detail.actionLabel')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {availableModes.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMode(m.id);
                        setAssigneeError(null);
                        setRemarkError(null);
                        setPhotoError(null);
                        setSaveError(null);
                      }}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        mode === m.id
                          ? m.id === 'reject'
                            ? 'border-alert-700 bg-alert-700 text-white'
                            : 'border-brand-700 bg-brand-700 text-white'
                          : 'border-line bg-canvas text-ink-soft hover:border-brand-600 hover:text-ink'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div ref={errorRef} tabIndex={-1} className="outline-none">
                {saveError && (
                  <Notice tone="alert" role="alert">
                    {saveError}
                  </Notice>
                )}
              </div>

              {mode === 'handoff' && (
                <Field label={t('dept.detail.handoffTarget')} required hint={t('dept.detail.handoffHint')}>
                  <select
                    name="target_dept"
                    className="input"
                    value={targetDept}
                    onChange={(e) => setTargetDept(e.target.value as DepartmentId)}
                  >
                    {DEPARTMENTS.filter((d) => d !== data.current_dept).map((d) => (
                      <option key={d} value={d}>
                        {lang === 'kn' ? DEPARTMENT_CATALOG[d].name_kn : DEPARTMENT_CATALOG[d].name_en}
                      </option>
                    ))}
                  </select>
                </Field>
              )}

              {mode === 'escalate' && (
                <Field label={t('dept.detail.escalateTarget')} required hint={t('dept.detail.escalateHint')}>
                  <select
                    name="target_tier"
                    className="input"
                    value={targetTier}
                    onChange={(e) => setTargetTier(Number(e.target.value) as AuthorityTier)}
                  >
                    {([2, 3] as const)
                      .filter((tier) => tier > data.authority_tier)
                      .map((tier) => (
                        <option key={tier} value={tier}>
                          {getTierLabel(tier, lang)}
                        </option>
                      ))}
                  </select>
                </Field>
              )}

              {mode !== 'reject' && mode !== 'escalate' && (
                <Field
                  label={t('dept.detail.assign')}
                  required={mode === 'start'}
                  optionalLabel={mode !== 'start' ? t('common.optional') : undefined}
                  error={assigneeError}
                >
                  <select
                    name="assignee_id"
                    className="input"
                    value={assigneeId}
                    onChange={(e) => {
                      setAssigneeId(e.target.value);
                      if (assigneeError) setAssigneeError(null);
                    }}
                  >
                    <option value="">{t('dept.detail.assignPlaceholder')}</option>
                    {localWorkers.length > 0 && (
                      <optgroup label={t('dept.detail.localWorkersGroup')}>
                        {localWorkers.map((l) => {
                          const tk = l.taluk_id ? getTaluk(l.taluk_id) : undefined;
                          const tkLabel = tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : '';
                          return (
                            <option key={l.id} value={l.id}>
                              {l.name}
                              {tkLabel ? ` (${tkLabel})` : ''} · {l.open_count} open
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                    {otherWorkers.length > 0 && (
                      <optgroup label={t('dept.detail.otherWorkersGroup')}>
                        {otherWorkers.map((l) => {
                          const tk = l.taluk_id ? getTaluk(l.taluk_id) : undefined;
                          const tkLabel = tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : '';
                          return (
                            <option key={l.id} value={l.id}>
                              {l.name}
                              {tkLabel ? ` (${tkLabel})` : ''} · {l.open_count} open
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                  </select>
                </Field>
              )}

              {/* Prominent Repair Proof Photo Upload Section */}
              {mode === 'resolve' && (
                <div className="space-y-2.5 rounded-lg border-2 border-dashed border-brand-600/50 bg-brand-50/40 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-ink">{t('dept.detail.afterPhotoLabel')}</span>
                    {afterPhoto && (
                      <span className="inline-flex items-center gap-1 rounded bg-ok-50 px-2 py-0.5 text-xs font-semibold text-ok-700">
                        <CheckCircle2 aria-hidden="true" className="size-3.5" />
                        {(afterPhoto.size / 1024).toFixed(0)} KB
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-ink-soft">{t('dept.detail.afterPhotoHint')}</p>

                  <input
                    ref={fileRef}
                    id={uploadInputId}
                    type="file"
                    accept={ACCEPTED_TYPES.join(',')}
                    onChange={onPickAfterPhoto}
                    className="visually-hidden"
                  />

                  {afterPreview ? (
                    <div className="space-y-3 rounded-lg border border-line bg-surface p-3">
                      <img
                        src={afterPreview}
                        alt={t('dept.detail.afterPhoto')}
                        width={480}
                        height={180}
                        className="max-h-48 w-full rounded-md object-contain"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate font-mono text-xs text-ink-soft">{afterPhotoName}</span>
                        <div className="flex gap-2">
                          <label htmlFor={uploadInputId} className="btn btn-secondary btn-sm cursor-pointer">
                            <Camera aria-hidden="true" className="size-3.5 text-brand-700" />
                            {t('report.photo.change')}
                          </label>
                          <button type="button" onClick={removeAfterPhoto} className="btn btn-secondary btn-sm">
                            <Trash2 aria-hidden="true" className="size-3.5 text-alert-700" />
                            {t('report.photo.remove')}
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <label
                      htmlFor={uploadInputId}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                      }}
                      onDragLeave={() => setDragging(false)}
                      onDrop={onDropAfterPhoto}
                      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 py-6 text-center transition-colors hover:border-brand-700 hover:bg-brand-50/40 ${
                        dragging ? 'border-brand-700 bg-brand-50' : ''
                      }`}
                    >
                      <span className="flex size-10 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                        <Upload aria-hidden="true" className="size-5" />
                      </span>
                      <span className="text-sm font-semibold text-brand-700">{t('dept.detail.uploadPrompt')}</span>
                    </label>
                  )}

                  {photoError && (
                    <p role="alert" className="text-xs font-semibold text-alert-700">
                      {photoError}
                    </p>
                  )}
                </div>
              )}

              <Field
                label={t('dept.detail.remark')}
                required={mode === 'progress' || mode === 'reject'}
                optionalLabel={
                  mode === 'start' || mode === 'resolve' || mode === 'handoff' || mode === 'escalate'
                    ? t('common.optional')
                    : undefined
                }
                hint={
                  mode === 'start' || mode === 'resolve' || mode === 'handoff' || mode === 'escalate'
                    ? t('dept.detail.remarkOptionalHint')
                    : `${t('dept.detail.remarkHint')} ${remark.length}/${LIMITS.remark}`
                }
                error={remarkError}
              >
                <textarea
                  name="remark"
                  maxLength={LIMITS.remark}
                  rows={2}
                  className="input"
                  value={remark}
                  onChange={(e) => {
                    setRemark(e.target.value);
                    if (remarkError && e.target.value.trim().length >= 3) setRemarkError(null);
                  }}
                />
              </Field>

              {/* Optional FTK Water Check section */}
              {(mode === 'resolve' || mode === 'progress' || mode === 'handoff') && (
                <div className="rounded-md border border-line bg-canvas p-3.5">
                  <button
                    type="button"
                    aria-expanded={showFtk}
                    onClick={() => setShowFtk((v) => !v)}
                    className="flex w-full items-center justify-between text-left text-xs font-semibold text-brand-700"
                  >
                    <span className="flex items-center gap-1.5">
                      <FlaskConical aria-hidden="true" className="size-3.5" />
                      {t('dept.detail.ftkToggle')}
                    </span>
                    <span>{showFtk ? '−' : '+'}</span>
                  </button>

                  {showFtk && (
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-ink" htmlFor="ftk-ph">
                          {t('dept.detail.ftkPh')}
                        </label>
                        <input
                          id="ftk-ph"
                          type="number"
                          inputMode="decimal"
                          step="0.1"
                          min="0"
                          max="14"
                          placeholder="7.2…"
                          className="input min-h-10 text-sm tabular-nums"
                          value={ftkPh}
                          onChange={(e) => setFtkPh(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-ink" htmlFor="ftk-chl">
                          {t('dept.detail.ftkChlorine')}
                        </label>
                        <input
                          id="ftk-chl"
                          type="number"
                          inputMode="decimal"
                          step="0.05"
                          min="0"
                          max="10"
                          placeholder="0.35…"
                          className="input min-h-10 text-sm tabular-nums"
                          value={ftkChlorine}
                          onChange={(e) => setFtkChlorine(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-ink" htmlFor="ftk-turb">
                          {t('dept.detail.ftkTurbidity')}
                        </label>
                        <select
                          id="ftk-turb"
                          className="input min-h-10 text-sm"
                          value={ftkTurbidity}
                          onChange={(e) => setFtkTurbidity(e.target.value as '' | TurbidityLevel)}
                        >
                          <option value="">{t('dept.detail.ftkTurbidityNone')}</option>
                          <option value="clear">{t('ftk.turbidity.clear')}</option>
                          <option value="mild">{t('ftk.turbidity.mild')}</option>
                          <option value="high">{t('ftk.turbidity.high')}</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-ink" htmlFor="ftk-lab">
                          {t('dept.detail.ftkLabId')}
                        </label>
                        <input
                          id="ftk-lab"
                          type="text"
                          maxLength={40}
                          placeholder="VJP-LAB-2026-014…"
                          className="input min-h-10 text-sm"
                          value={ftkLabId}
                          onChange={(e) => setFtkLabId(e.target.value)}
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                className={`btn w-full ${mode === 'reject' ? 'btn-danger' : 'btn-primary'}`}
                disabled={saving}
              >
                {saving && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
                {saving
                  ? t('dept.detail.saving')
                  : mode === 'start'
                    ? t('dept.detail.start')
                    : mode === 'progress'
                      ? t('dept.detail.saveProgress')
                      : mode === 'handoff'
                        ? t('dept.detail.handoffSubmit')
                        : mode === 'escalate'
                          ? t('dept.detail.escalateSubmit')
                          : mode === 'resolve'
                            ? t('dept.detail.resolve')
                            : t('dept.detail.saveReject')}
              </button>
            </form>
          ) : data.status === 'resolved' ? (
            <Notice tone="info" title={t('dept.detail.awaiting')} />
          ) : data.status === 'rejected' ? (
            <Notice tone="warn" title={t('dept.detail.rejectedClosed')} />
          ) : (
            <Notice tone="ok" title={t('dept.detail.closed')} />
          )}

          {/* Audit history */}
          <section>
            <h3 className="mb-3 text-sm font-bold">{t('dept.detail.history')}</h3>
            <ol className="space-y-3 border-s-2 border-line ps-4">
              {data.timeline.map((item, idx) => (
                <li key={`${item.event}-${item.created_at}-${idx}`} className="text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">
                      {item.event === 'handoff' && item.department && item.to_department
                        ? t('track.log.handoff', {
                            from: lang === 'kn' ? DEPARTMENT_CATALOG[item.department].short_kn : DEPARTMENT_CATALOG[item.department].short_en,
                            to: lang === 'kn' ? DEPARTMENT_CATALOG[item.to_department].short_kn : DEPARTMENT_CATALOG[item.to_department].short_en,
                          })
                        : item.event === 'escalated' && item.tier
                          ? t('track.log.escalated', { tier: getTierLabel(item.tier, lang) })
                          : t(`dept.event.${item.event}` as TKey)}
                    </span>
                    <span className="text-xs text-ink-faint">{formatDate(item.created_at, true)}</span>
                  </div>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
                    <span>
                      {item.actor === 'officer'
                        ? item.actor_name ?? t('dept.detail.officer')
                        : t('dept.detail.citizen')}
                    </span>
                    {item.department && (
                      <span className="inline-flex items-center gap-1 rounded bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-soft">
                        {lang === 'kn' ? DEPARTMENT_CATALOG[item.department].short_kn : DEPARTMENT_CATALOG[item.department].short_en}
                        {item.to_department && (
                          <>
                            <ArrowRight aria-hidden="true" className="size-3" />
                            {lang === 'kn' ? DEPARTMENT_CATALOG[item.to_department].short_kn : DEPARTMENT_CATALOG[item.to_department].short_en}
                          </>
                        )}
                      </span>
                    )}
                    {item.tier && (
                      <span className="inline-flex items-center gap-1 rounded bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-ink-soft">
                        <ShieldAlert aria-hidden="true" className="size-3" />
                        T{item.tier}
                      </span>
                    )}
                  </p>
                  {item.note && (
                    <p className="mt-1 rounded-md bg-canvas px-3 py-2 text-sm break-words">{item.note}</p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </Sheet>
  );
}
