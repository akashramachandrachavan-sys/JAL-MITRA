import {
  Camera,
  ExternalLink,
  FlaskConical,
  LoaderCircle,
  MapPin,
  MessageSquare,
  Phone,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { LIMITS, type Lineman, type TurbidityLevel } from '../../../shared/types';
import { formatLocationLabel, getTaluk } from '../../../shared/vijayapura';
import { Field } from '../../components/Field';
import { Sheet } from '../../components/Sheet';
import {
  CategoryIcon,
  FtkCard,
  Notice,
  PriorityBadge,
  SlaBadge,
  Spinner,
  StatusBadge,
} from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError, type AdminUpdateAction } from '../../lib/api';
import { ACCEPTED_TYPES, prepareImage } from '../../lib/image';
import { useAsync } from '../../lib/use-async';

interface ReportDetailSheetProps {
  ticket: string;
  linemen: Lineman[];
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
  onClose,
  onUpdated,
  onUnauthenticated,
}: ReportDetailSheetProps) {
  const { t, lang, category, formatDate } = useI18n();

  const detail = useAsync(() => api.admin.report(ticket), [ticket]);
  const [mode, setMode] = useState<AdminUpdateAction>('start');
  const [assigneeId, setAssigneeId] = useState('');
  const [remark, setRemark] = useState('');

  // Optional resolution proof photo ("After" photo)
  const [afterPhoto, setAfterPhoto] = useState<Blob | null>(null);
  const [afterPreview, setAfterPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  // Optional FTK water quality readings
  const [showFtk, setShowFtk] = useState(false);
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
    if (detail.data.status === 'reported') {
      setMode('start');
    } else if (detail.data.status === 'in_progress') {
      setMode('resolve');
    }

    if (detail.data.assigned_to) {
      setAssigneeId(detail.data.assigned_to);
    } else {
      const matching = linemen.find((l) => l.active && l.taluk_id === detail.data!.taluk_id);
      setAssigneeId(matching?.id ?? '');
    }

    if (detail.data.ftk) {
      setFtkPh(detail.data.ftk.ph !== null ? String(detail.data.ftk.ph) : '');
      setFtkChlorine(detail.data.ftk.chlorine_ppm !== null ? String(detail.data.ftk.chlorine_ppm) : '');
      setFtkTurbidity(detail.data.ftk.turbidity ?? '');
      setFtkLabId(detail.data.ftk.lab_sample_id ?? '');
    }
  }, [detail.data, linemen]);

  useEffect(() => {
    return () => {
      if (afterPreview) URL.revokeObjectURL(afterPreview);
    };
  }, [afterPreview]);

  const data = detail.data;
  const canEdit = data?.status === 'reported' || data?.status === 'in_progress';

  async function onPickAfterPhoto(e: ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const blob = await prepareImage(file);
      if (afterPreview) URL.revokeObjectURL(afterPreview);
      setAfterPhoto(blob);
      setAfterPreview(URL.createObjectURL(blob));
    } catch (err) {
      const code = err instanceof Error ? err.message : 'failed';
      setPhotoError(code === 'type' ? t('report.photo.invalid') : t('report.photo.failed'));
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function removeAfterPhoto() {
    if (afterPreview) URL.revokeObjectURL(afterPreview);
    setAfterPhoto(null);
    setAfterPreview(null);
    setPhotoError(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!data || !canEdit || saving) return;
    setSaveError(null);
    setSavedBanner(false);

    const needAssignee = mode === 'start' && !assigneeId && !data.assigned_to;
    const trimmedRemark = remark.trim();
    const badRemark = trimmedRemark.length < 5;

    setAssigneeError(needAssignee ? t('err.ASSIGNEE_REQUIRED') : null);
    setRemarkError(badRemark ? t('dept.detail.remarkHint') : null);
    if (needAssignee || badRemark) {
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
        const form = new FormData();
        form.set('action', 'resolve');
        form.set('remark', trimmedRemark);
        if (assigneeId) form.set('assignee_id', assigneeId);
        if (parsedPh !== undefined && !Number.isNaN(parsedPh)) form.set('ftk_ph', String(parsedPh));
        if (parsedChl !== undefined && !Number.isNaN(parsedChl)) form.set('ftk_chlorine_ppm', String(parsedChl));
        if (cleanTurb) form.set('ftk_turbidity', cleanTurb);
        if (cleanLab) form.set('ftk_lab_sample_id', cleanLab);
        form.set('resolution_photo', afterPhoto, 'resolution.jpg');
        await api.admin.update(ticket, form);
      } else {
        await api.admin.update(ticket, {
          action: mode,
          ...(mode !== 'reject' && assigneeId ? { assignee_id: assigneeId } : {}),
          remark: trimmedRemark,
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
          { id: 'reject', label: t('dept.detail.modeReject') },
        ]
      : data?.status === 'in_progress'
        ? [
            { id: 'resolve', label: t('dept.detail.modeResolve') },
            { id: 'progress', label: t('dept.detail.modeProgress') },
            { id: 'reject', label: t('dept.detail.modeReject') },
          ]
        : [];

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
            <span className="text-xs text-ink-faint">{formatDate(data.created_at, true)}</span>
          </div>

          {savedBanner && <Notice tone="ok" role="status" title={t('dept.detail.saved')} />}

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
                  <p className="font-mono text-xs text-ink-soft">{selectedLineman.phone}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${selectedLineman.phone}`} className="btn btn-secondary btn-sm">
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
          {(data.photo_url || data.resolution_photo_url) && (
            <div className={`grid gap-4 ${data.photo_url && data.resolution_photo_url ? 'sm:grid-cols-2' : ''}`}>
              {data.photo_url && (
                <section>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-soft">
                    {t('dept.detail.beforePhoto')}
                  </h2>
                  <a
                    href={data.photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-lg border border-line bg-canvas"
                  >
                    <img
                      src={data.photo_url}
                      alt={t('dept.detail.beforePhoto')}
                      loading="lazy"
                      className="max-h-56 w-full object-contain"
                    />
                  </a>
                </section>
              )}
              {data.resolution_photo_url && (
                <section>
                  <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ok-700">
                    {t('dept.detail.afterPhoto')}
                  </h2>
                  <a
                    href={data.resolution_photo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block overflow-hidden rounded-lg border border-ok-200 bg-ok-50"
                  >
                    <img
                      src={data.resolution_photo_url}
                      alt={t('dept.detail.afterPhoto')}
                      loading="lazy"
                      className="max-h-56 w-full object-contain"
                    />
                  </a>
                </section>
              )}
            </div>
          )}

          {/* Recorded FTK Water Quality Readings */}
          {data.ftk && <FtkCard ftk={data.ftk} />}

          {/* Officer Action Form */}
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

              {mode !== 'reject' && (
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
                    {activeLinemen.map((l) => {
                      const tk = l.taluk_id ? getTaluk(l.taluk_id) : undefined;
                      const tkLabel = tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : '';
                      return (
                        <option key={l.id} value={l.id}>
                          {l.name}
                          {tkLabel ? ` (${tkLabel})` : ''} · {l.open_count} open
                        </option>
                      );
                    })}
                  </select>
                </Field>
              )}

              <Field
                label={t('dept.detail.remark')}
                required
                hint={`${t('dept.detail.remarkHint')} ${remark.length}/${LIMITS.remark}`}
                error={remarkError}
              >
                <textarea
                  name="remark"
                  required
                  minLength={5}
                  maxLength={LIMITS.remark}
                  rows={3}
                  className="input"
                  value={remark}
                  onChange={(e) => {
                    setRemark(e.target.value);
                    if (remarkError && e.target.value.trim().length >= 5) setRemarkError(null);
                  }}
                />
              </Field>

              {/* Resolution "After" Photo Upload */}
              {mode === 'resolve' && (
                <div className="space-y-2 rounded-md border border-line bg-canvas p-3.5">
                  <p className="text-xs font-semibold text-ink">
                    {t('dept.detail.afterPhotoLabel')}{' '}
                    <span className="font-normal text-ink-faint">({t('common.optional')})</span>
                  </p>
                  <p className="text-xs text-ink-faint">{t('dept.detail.afterPhotoHint')}</p>
                  <input
                    ref={fileRef}
                    type="file"
                    accept={ACCEPTED_TYPES.join(',')}
                    onChange={(e) => void onPickAfterPhoto(e)}
                    className="sr-only"
                  />
                  {afterPreview ? (
                    <div className="space-y-2">
                      <img
                        src={afterPreview}
                        alt={t('dept.detail.afterPhoto')}
                        className="max-h-40 w-full rounded-md border border-line bg-surface object-contain"
                      />
                      <button type="button" onClick={removeAfterPhoto} className="btn btn-secondary btn-sm">
                        <Trash2 aria-hidden="true" className="size-3.5" />
                        {t('report.photo.remove')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="btn btn-secondary btn-sm"
                    >
                      <Camera aria-hidden="true" className="size-4" />
                      {t('report.photo.add')}
                    </button>
                  )}
                  {photoError && <p className="text-xs font-medium text-alert-700">{photoError}</p>}
                </div>
              )}

              {/* Optional FTK Water Check section */}
              {(mode === 'resolve' || mode === 'progress') && (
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
                          step="0.1"
                          min="0"
                          max="14"
                          placeholder="7.2"
                          className="input min-h-10 text-sm"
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
                          step="0.05"
                          min="0"
                          max="10"
                          placeholder="0.35"
                          className="input min-h-10 text-sm"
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
                          placeholder="VJP-LAB-2026-014"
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
            <h2 className="mb-3 text-sm font-bold">{t('dept.detail.history')}</h2>
            <ol className="space-y-3 border-s-2 border-line ps-4">
              {data.timeline.map((item, idx) => (
                <li key={`${item.event}-${item.created_at}-${idx}`} className="text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold">{t(`dept.event.${item.event}` as TKey)}</span>
                    <span className="text-xs text-ink-faint">{formatDate(item.created_at, true)}</span>
                  </div>
                  <p className="text-xs text-ink-faint">
                    {item.actor === 'officer'
                      ? item.actor_name ?? t('dept.detail.officer')
                      : t('dept.detail.citizen')}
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
