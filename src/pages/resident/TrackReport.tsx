import {
  ArrowRight,
  Building2,
  Check,
  Image as ImageIcon,
  LoaderCircle,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  ShieldAlert,
  TriangleAlert,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  DEPARTMENT_CATALOG,
  getHandlingOfficeLabel,
  getTierLabel,
} from '../../../shared/departments';
import {
  CITIZEN_STEPS,
  LIMITS,
  TICKET_PATTERN,
  type CitizenTicketSummary,
  type TrackedReport,
} from '../../../shared/types';
import { formatLocationLabel, VIJAYAPURA_TALUKS } from '../../../shared/vijayapura';
import { Field } from '../../components/Field';
import {
  CategoryIcon,
  DepartmentBadge,
  FtkCard,
  Notice,
  Spinner,
  StatusBadge,
  TierBadge,
} from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError } from '../../lib/api';
import { telHref, usePageTitle } from '../../lib/meta';
import { useAsync } from '../../lib/use-async';

type CitizenStep = (typeof CITIZEN_STEPS)[number];

const STEP_EVENT: Record<CitizenStep, string> = {
  reported: 'created',
  in_progress: 'in_progress',
  resolved: 'resolved',
  confirmed: 'confirmed',
};

const normalisePhone = (value: string) => value.replace(/[\s-]/g, '').replace(/^(\+91|91|0)(?=\d{10}$)/, '');

export default function TrackReport() {
  const { t, lang, category, formatDate } = useI18n();
  const { ticket: param } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  usePageTitle(t('track.title'));

  const ticket = param?.trim().toUpperCase() ?? null;
  const [lookupMode, setLookupMode] = useState<'ticket' | 'phone'>(() =>
    searchParams.get('mode') === 'phone' && !ticket ? 'phone' : 'ticket',
  );
  const [input, setInput] = useState(ticket ?? '');
  const [inputError, setInputError] = useState<string | null>(null);

  // Mobile-number ticket recovery state (defaults to All 13 Taluks)
  const [lookupTaluk, setLookupTaluk] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [phoneSearching, setPhoneSearching] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [phoneResults, setPhoneResults] = useState<CitizenTicketSummary[] | null>(null);

  useEffect(() => {
    setInput(ticket ?? '');
    if (ticket) setLookupMode('ticket');
    else if (searchParams.get('mode') === 'phone') setLookupMode('phone');
  }, [ticket, searchParams]);

  const report = useAsync(
    () => (ticket && TICKET_PATTERN.test(ticket) ? api.track(ticket) : Promise.resolve(null)),
    [ticket],
  );

  function onSubmitTicket(event: FormEvent) {
    event.preventDefault();
    const value = input.trim().toUpperCase();
    if (!TICKET_PATTERN.test(value)) return setInputError(t('track.lookup.invalid'));
    setInputError(null);
    void navigate(`/track/${value}`);
  }

  async function onSubmitPhone(event: FormEvent) {
    event.preventDefault();
    if (phoneSearching) return;
    const digits = normalisePhone(lookupPhone);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setPhoneError(t('report.errors.phone'));
      return;
    }
    setPhoneError(null);
    setPhoneSearching(true);
    try {
      const res = await api.trackByPhone(digits, lookupTaluk || undefined);
      setPhoneResults(res.tickets);
    } catch (err) {
      const code = err instanceof ApiClientError ? err.code : 'INTERNAL';
      const key = `err.${code}` as TKey;
      setPhoneError(t(key) === key ? t('err.INTERNAL') : t(key));
    } finally {
      setPhoneSearching(false);
    }
  }

  const invalidParam = ticket !== null && !TICKET_PATTERN.test(ticket);
  const notFound =
    invalidParam || (report.error && (report.error.code === 'NOT_FOUND' || report.error.status === 404));

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('track.title')}</h1>

      <div className="mt-4">
        <search className="card-tint space-y-6 p-6 sm:p-7">
          {/* Mode Switcher: By Ticket ID vs Find by Mobile Number */}
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-line bg-surface p-1.5">
            <button
              type="button"
              aria-pressed={lookupMode === 'ticket'}
              onClick={() => setLookupMode('ticket')}
              className={`min-h-11 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${lookupMode === 'ticket'
                ? 'bg-brand-700 text-white shadow-2xs'
                : 'text-ink-soft hover:bg-canvas hover:text-ink'
                }`}
            >
              {t('track.mode.ticket')}
            </button>
            <button
              type="button"
              aria-pressed={lookupMode === 'phone'}
              onClick={() => setLookupMode('phone')}
              className={`min-h-11 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${lookupMode === 'phone'
                ? 'bg-brand-700 text-white shadow-2xs'
                : 'text-ink-soft hover:bg-canvas hover:text-ink'
                }`}
            >
              {t('track.mode.phone')}
            </button>
          </div>

          {lookupMode === 'ticket' ? (
            <form
              onSubmit={onSubmitTicket}
              method="get"
              action="/track"
              noValidate
              className="flex flex-col gap-3 sm:flex-row sm:items-start"
            >
              <div className="flex-1">
                <Field label={t('track.lookup.label')} required hint={t('track.lookup.hint')} error={inputError}>
                  <input
                    name="ticket"
                    type="text"
                    placeholder="JM-7K4Q2X"
                    className="input min-h-13 px-4 font-mono text-base tracking-widest uppercase"
                    value={input}
                    maxLength={12}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="search"
                    onChange={(e) => {
                      setInput(e.target.value);
                      if (inputError) setInputError(null);
                    }}
                  />
                </Field>
              </div>
              <div className="flex gap-2 sm:mt-[1.875rem]">
                <button type="submit" className="btn btn-primary min-h-13 flex-1 px-7 text-base sm:flex-initial">
                  <Search aria-hidden="true" className="size-4.5" />
                  <span>{t('track.lookup.submit')}</span>
                </button>
                {(input.trim() !== '' || ticket !== null || inputError) && (
                  <button
                    type="button"
                    onClick={() => {
                      setInput('');
                      setInputError(null);
                      if (ticket) void navigate('/track', { replace: true });
                    }}
                    className="btn btn-secondary min-h-13 bg-surface px-4"
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    <span className="sr-only sm:not-sr-only">{t('track.phoneLookup.reset')}</span>
                  </button>
                )}
              </div>
            </form>
          ) : (
            <form onSubmit={(e) => void onSubmitPhone(e)} noValidate className="space-y-5">
              <p className="text-sm text-ink-soft">{t('track.phoneLookup.hint')}</p>
              {phoneError && <Notice tone="alert" role="alert">{phoneError}</Notice>}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('track.phoneLookup.phone')} required>
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={16}
                    placeholder="9876543210"
                    className="input min-h-12 tabular-nums"
                    value={lookupPhone}
                    onChange={(e) => {
                      setLookupPhone(e.target.value);
                      if (phoneError) setPhoneError(null);
                    }}
                  />
                </Field>
                <Field label={t('track.phoneLookup.taluk')} optionalLabel={t('common.optional')}>
                  <select
                    className="input min-h-12"
                    value={lookupTaluk}
                    onChange={(e) => {
                      setLookupTaluk(e.target.value);
                      setPhoneResults(null);
                    }}
                  >
                    <option value="">{t('track.phoneLookup.allTaluks')}</option>
                    {VIJAYAPURA_TALUKS.map((tk) => (
                      <option key={tk.id} value={tk.id}>
                        {lang === 'kn' ? tk.name_kn : tk.name_en}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button type="submit" className="btn btn-primary min-h-12 px-7 text-base" disabled={phoneSearching}>
                  {phoneSearching ? (
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                  ) : (
                    <Search aria-hidden="true" className="size-4.5" />
                  )}
                  <span>{t('track.phoneLookup.submit')}</span>
                </button>
                {(lookupPhone.trim() !== '' || lookupTaluk !== '' || phoneResults !== null || phoneError) && (
                  <button
                    type="button"
                    onClick={() => {
                      setLookupPhone('');
                      setLookupTaluk('');
                      setPhoneResults(null);
                      setPhoneError(null);
                    }}
                    className="btn btn-secondary min-h-12 bg-surface px-4"
                  >
                    <RotateCcw aria-hidden="true" className="size-4" />
                    <span>{t('track.phoneLookup.reset')}</span>
                  </button>
                )}
              </div>

              {phoneResults && (
                <div className="pt-2">
                  {phoneResults.length === 0 ? (
                    <Notice tone="info" title={t('track.phoneLookup.empty')} />
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-brand-700">
                        {t('track.phoneLookup.results', { n: phoneResults.length })}
                      </p>
                      <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                        {phoneResults.map((item) => {
                          const loc = formatLocationLabel(item, lang);
                          return (
                            <li key={item.ticket_id}>
                              <Link
                                to={`/track/${item.ticket_id}`}
                                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-canvas"
                              >
                                <div className="min-w-0">
                                  <p className="font-mono text-sm font-bold text-brand-700">{item.ticket_id}</p>
                                  <p className="text-xs font-semibold text-ink">
                                    {category(item.category)} · {loc.primary}
                                  </p>
                                  <p className="text-xs text-ink-faint">{formatDate(item.created_at, true)}</p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  {item.current_dept && <DepartmentBadge department={item.current_dept} compact />}
                                  <StatusBadge status={item.status} />
                                  <ArrowRight aria-hidden="true" className="size-4 text-brand-700" />
                                </div>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </form>
          )}
        </search>

        <div className="mt-6" aria-live="polite">
          {report.loading && ticket && !invalidParam && <Spinner label={t('common.loading')} />}

          {notFound && <Notice tone="warn" role="alert" title={t('track.notFound')} />}

          {report.error && !notFound && (
            <Notice tone="alert" role="alert" title={t(`err.${report.error.code}` as TKey)}>
              <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={report.reload}>
                {t('common.retry')}
              </button>
            </Notice>
          )}

          {report.data && !notFound && (
            <ReportView key={report.data.ticket_id} report={report.data} onChanged={report.reload} />
          )}
        </div>
      </div>
    </div>
  );
}

function ReportView({ report, onChanged }: { report: TrackedReport; onChanged: () => void }) {
  const { t, lang, category, formatDate } = useI18n();
  const [actionBanner, setActionBanner] = useState<'confirm' | 'reopen' | null>(null);
  const loc = formatLocationLabel(report, lang);

  const handlingOffice = getHandlingOfficeLabel(report, report.current_dept, report.authority_tier, lang);
  const currentDeptIdx = report.dept_pipeline.indexOf(report.current_dept);
  const reachedIdx = CITIZEN_STEPS.indexOf(report.status as CitizenStep);
  const stageOwners: { step: CitizenStep; role: string }[] = [
    { step: 'reported', role: t('track.owner.resident') },
    { step: 'in_progress', role: handlingOffice.officerTitle },
    { step: 'resolved', role: report.assigned_lineman_name ?? t('track.owner.field') },
    { step: 'confirmed', role: t('track.owner.resident') },
  ];

  return (
    <div className="space-y-6">
      {actionBanner === 'reopen' && (
        <Notice tone="warn" role="status" title={t('track.reopen.done')} />
      )}
      {actionBanner === 'confirm' && (
        <Notice tone="ok" role="status" title={t('track.confirm.done')} />
      )}

      <section className="card p-6" aria-labelledby="report-details">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="report-details" className="sr-only">
              {t('track.details')}
            </h2>
            <p className="font-mono text-2xl font-bold tracking-wider text-brand-700">{report.ticket_id}</p>
            <p className="mt-1 text-sm text-ink-soft">{formatDate(report.created_at, true)}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={report.status} />
          </div>
        </div>

        {/* Connected 4-Stage Responsibility Bar */}
        {report.status !== 'rejected' && (
          <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {stageOwners.map((item, idx) => {
              const done = idx <= reachedIdx;
              const active =
                (report.status === 'reported' && idx === 1) ||
                (report.status === 'in_progress' && idx === 2) ||
                (report.status === 'resolved' && idx === 3);
              return (
                <li
                  key={item.step}
                  className={`rounded-md border px-3 py-2 text-xs ${active
                    ? 'border-brand-600 bg-brand-50 text-brand-800'
                    : done
                      ? 'border-ok-200 bg-ok-50/60 text-ok-700'
                      : 'border-line bg-canvas/50 text-ink-faint'
                    }`}
                >
                  <p className="flex items-center gap-1.5 font-bold">
                    <span className="font-mono tabular-nums">{idx + 1}.</span>
                    <span className="truncate">{t(`track.step.${item.step}` as TKey)}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[11px] opacity-85">{item.role}</p>
                </li>
              );
            })}
          </ol>
        )}

        <dl className="mt-5 grid gap-4 rounded-lg border border-line bg-canvas p-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.issue')}</dt>
            <dd className="mt-0.5 flex items-center gap-2 font-semibold">
              <CategoryIcon category={report.category} className="size-4 text-brand-700" />
              {category(report.category)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.ward')}</dt>
            <dd className="mt-0.5 font-semibold">
              {loc.primary}
              <span className="block text-xs font-normal text-ink-soft">{loc.secondary}</span>
            </dd>
          </div>
          {(report.reporter_name || report.phone_masked) && (
            <>
              {report.reporter_name && (
                <div>
                  <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.reporter')}</dt>
                  <dd className="mt-0.5 font-semibold text-ink">{report.reporter_name}</dd>
                </div>
              )}
              {report.phone_masked && (
                <div>
                  <dt className="text-xs font-medium text-ink-faint">{t('track.mobileNumber')}</dt>
                  <dd className="mt-0.5 font-mono font-semibold tracking-wide text-ink">{report.phone_masked}</dd>
                </div>
              )}
            </>
          )}
          {report.landmark && (
            <div>
              <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.landmark')}</dt>
              <dd className="mt-0.5 flex items-start gap-1.5 font-semibold">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-700" />
                {report.landmark}
              </dd>
            </div>
          )}
          {report.description && (
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.description')}</dt>
              <dd className="mt-0.5 break-words whitespace-pre-wrap text-ink">{report.description}</dd>
            </div>
          )}
          {report.photo_urls.length > 0 ? (
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-ink-faint">{t('track.attachedPhotos')}</dt>
              <dd className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {report.photo_urls.map((url, idx) => (
                  <a
                    key={url}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block overflow-hidden rounded-lg border border-line bg-surface transition-colors hover:border-brand-600"
                  >
                    <img
                      src={url}
                      alt={`${t('track.attachedPhotos')} ${idx + 1}`}
                      width={240}
                      height={160}
                      loading="lazy"
                      className="h-28 w-full object-cover transition-transform duration-150 group-hover:scale-[1.02]"
                    />
                  </a>
                ))}
              </dd>
            </div>
          ) : (
            report.has_photo && (
              <div>
                <dt className="sr-only">{t('report.photo.label')}</dt>
                <dd className="flex items-center gap-1.5 font-semibold text-ink-soft">
                  <ImageIcon aria-hidden="true" className="size-4 text-brand-700" />
                  {t('track.photoAttached')}
                </dd>
              </div>
            )
          )}
        </dl>

        {/* Department Handling, Hierarchy & Handoff Pipeline */}
        <div className="mt-5 rounded-lg border border-brand-100 bg-brand-50/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-brand-700">
              <Building2 aria-hidden="true" className="size-3.5" />
              {t('track.deptCard.title')}
            </p>
            <TierBadge tier={report.authority_tier} />
          </div>

          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-ink-faint">{t('track.deptCard.currentDept')}</dt>
              <dd className="mt-1">
                <DepartmentBadge department={report.current_dept} />
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-faint">{t('track.deptCard.handlingOffice')}</dt>
              <dd className="mt-0.5 font-semibold text-ink">{handlingOffice.office}</dd>
              <dd className="text-xs text-ink-soft">{handlingOffice.officerTitle}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-faint">{t('track.deptCard.assignedTo')}</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold text-ink">
                {report.assigned_lineman_name ? (
                  <>
                    <span>{report.assigned_lineman_name}</span>
                    {report.assigned_lineman_phone && (
                      <a href={telHref(report.assigned_lineman_phone)} className="btn btn-secondary btn-sm min-h-7 bg-surface px-2.5 text-xs">
                        <Phone aria-hidden="true" className="size-3.5 text-brand-700" />
                        {report.assigned_lineman_phone}
                      </a>
                    )}
                  </>
                ) : (
                  <span className="font-normal text-ink-soft">{t('track.deptCard.awaitingWorker')}</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-ink-faint">{t('track.deptCard.nextDept')}</dt>
              <dd className="mt-1">
                {report.next_dept ? (
                  <DepartmentBadge department={report.next_dept} compact />
                ) : (
                  <span className="text-xs font-medium text-ink-soft">{t('track.deptCard.finalStage')}</span>
                )}
              </dd>
            </div>
          </dl>

          {report.dept_pipeline.length > 1 && (
            <div className="mt-4 border-t border-brand-100 pt-3">
              <p className="mb-2 text-xs font-semibold text-ink-soft">{t('track.deptCard.pipelineTitle')}</p>
              <ol className="flex flex-wrap items-center gap-2">
                {report.dept_pipeline.map((deptId, idx) => {
                  const isClosed = report.status === 'resolved' || report.status === 'confirmed';
                  const done = isClosed || (currentDeptIdx !== -1 && idx < currentDeptIdx);
                  const active = !isClosed && deptId === report.current_dept;
                  const info = DEPARTMENT_CATALOG[deptId];
                  const label = lang === 'kn' ? info.short_kn : info.short_en;
                  const stateLabel = done
                    ? t('track.deptCard.done')
                    : active
                      ? t('track.deptCard.active')
                      : t('track.deptCard.upcoming');
                  return (
                    <li key={`${deptId}-${idx}`} className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${
                          done
                            ? 'border-ok-200 bg-ok-50 text-ok-700'
                            : active
                              ? 'border-brand-600 bg-surface text-brand-800 shadow-2xs'
                              : 'border-line bg-surface/60 text-ink-faint'
                        }`}
                      >
                        <span className="font-mono tabular-nums">{idx + 1}.</span>
                        <span>{label}</span>
                        <span className="rounded bg-canvas px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                          {stateLabel}
                        </span>
                      </span>
                      {idx < report.dept_pipeline.length - 1 && (
                        <ArrowRight aria-hidden="true" className="size-3.5 text-ink-faint" />
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>

        {/* Assigned Field Lineman Contact Strip */}
        {report.assigned_lineman_name && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5">
              <Wrench aria-hidden="true" className="size-4 shrink-0 text-brand-700" />
              <div>
                <p className="text-xs font-medium text-ink-soft">{t('track.linemanAssigned')}</p>
                <p className="font-bold text-ink">
                  {report.assigned_lineman_name}
                  {report.assigned_lineman_phone && (
                    <span className="ms-2 font-mono text-xs font-medium text-ink-soft">
                      {report.assigned_lineman_phone}
                    </span>
                  )}
                </p>
              </div>
            </div>
            {report.assigned_lineman_phone && (
              <a href={telHref(report.assigned_lineman_phone)} className="btn btn-secondary btn-sm bg-surface">
                <Phone aria-hidden="true" className="size-4 text-brand-700" />
                {t('common.call')}
              </a>
            )}
          </div>
        )}
      </section>

      {/* Department "After" Resolution Photo + FTK Readings */}
      {report.resolution_photo_url && (
        <section className="card p-6">
          <h2 className="mb-3 text-sm font-bold text-ok-700">{t('track.resolutionPhoto')}</h2>
          <a
            href={report.resolution_photo_url}
            target="_blank"
            rel="noopener noreferrer"
            className="block overflow-hidden rounded-lg border border-ok-200 bg-ok-50"
          >
            <img
              src={report.resolution_photo_url}
              alt={t('track.resolutionPhoto')}
              width={640}
              height={320}
              loading="lazy"
              className="max-h-80 w-full object-contain"
            />
          </a>
        </section>
      )}

      {report.ftk && <FtkCard ftk={report.ftk} />}

      {/* Rejected exception state OR 4-step Progress Timeline */}
      {report.status === 'rejected' ? (
        <Notice tone="warn" title={t('track.rejectedTitle')}>
          <p>{t('track.rejectedBody')}</p>
          {report.officer_remark && (
            <p className="mt-2 rounded-md border-s-4 border-warn-700 bg-surface px-3 py-2 font-medium text-ink">
              {report.officer_remark}
            </p>
          )}
        </Notice>
      ) : (
        <section className="card p-6" aria-labelledby="progress">
          <h2 id="progress" className="mb-5 text-lg font-bold">
            {t('track.timeline')}
          </h2>
          <Timeline report={report} />
        </section>
      )}

      {report.status === 'resolved' && (
        <ConfirmPanel
          ticket={report.ticket_id}
          onCompleted={(action) => {
            setActionBanner(action);
            onChanged();
          }}
        />
      )}
      {report.status === 'confirmed' && actionBanner !== 'confirm' && (
        <Notice tone="ok" title={t('track.confirm.done')} />
      )}
    </div>
  );
}

function Timeline({ report }: { report: TrackedReport }) {
  const { t, lang, formatDate } = useI18n();
  const reached = CITIZEN_STEPS.indexOf(report.status as CitizenStep);

  return (
    <ol>
      {CITIZEN_STEPS.map((step, i) => {
        const state = i <= reached ? 'done' : i === reached + 1 ? 'next' : 'later';
        const entries = report.timeline.filter(
          (log) =>
            log.event === STEP_EVENT[step] ||
            (step === 'in_progress' &&
              (log.event === 'reopened' ||
                log.event === 'progress_note' ||
                log.event === 'handoff' ||
                log.event === 'escalated')),
        );
        const last = i === CITIZEN_STEPS.length - 1;

        return (
          <li
            key={step}
            className="relative flex gap-4 pb-7 last:pb-0"
            aria-current={state === 'next' ? 'step' : undefined}
          >
            {!last && (
              <span
                aria-hidden="true"
                className={`absolute start-[0.9375rem] top-8 -bottom-0 w-0.5 ${state === 'done' && i < reached ? 'bg-brand-700' : 'bg-line'
                  }`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${state === 'done'
                ? 'border-brand-700 bg-brand-700 text-white'
                : state === 'next'
                  ? 'border-brand-700 bg-brand-50'
                  : 'border-line bg-surface'
                }`}
            >
              {state === 'done' ? (
                <Check className="size-4" strokeWidth={3} />
              ) : state === 'next' ? (
                <span className="size-2.5 rounded-full bg-brand-700" />
              ) : null}
            </span>

            <div className="min-w-0 flex-1 pt-1">
              <p className={`font-semibold ${state === 'later' ? 'text-ink-faint' : ''}`}>
                {t(`track.step.${step}` as TKey)}
                {state !== 'done' && (
                  <span className="ms-2 text-xs font-medium text-ink-faint">
                    {state === 'next' ? t('track.step.current') : t('track.step.waiting')}
                  </span>
                )}
              </p>

              {entries.map((log, n) => (
                <div key={`${log.event}-${log.created_at}-${n}`} className="mt-1.5">
                  <p className="text-sm text-ink-faint">{formatDate(log.created_at, true)}</p>
                  {log.event === 'reopened' && (
                    <p className="mt-1 flex items-start gap-1.5 text-sm font-medium text-warn-700">
                      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      {t('track.reopened')}
                    </p>
                  )}
                  {log.event === 'handoff' && log.department && log.to_department && (
                    <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold text-brand-700">
                      <ArrowRight aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      {t('track.log.handoff', {
                        from: lang === 'kn' ? DEPARTMENT_CATALOG[log.department].short_kn : DEPARTMENT_CATALOG[log.department].short_en,
                        to: lang === 'kn' ? DEPARTMENT_CATALOG[log.to_department].short_kn : DEPARTMENT_CATALOG[log.to_department].short_en,
                      })}
                    </p>
                  )}
                  {log.event === 'escalated' && log.tier && (
                    <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold text-alert-700">
                      <ShieldAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      {t('track.log.escalated', { tier: getTierLabel(log.tier, lang) })}
                    </p>
                  )}
                  {log.note && (
                    <p className="mt-1 rounded-md border-s-4 border-brand-600 bg-canvas px-3.5 py-2.5 text-sm break-words">
                      {log.actor === 'officer' && (
                        <span className="block text-xs font-semibold text-brand-700">{t('track.remark')}</span>
                      )}
                      {log.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ConfirmPanel({
  ticket,
  onCompleted,
}: {
  ticket: string;
  onCompleted: (action: 'confirm' | 'reopen') => void;
}) {
  const { t } = useI18n();
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [pending, setPending] = useState<'confirm' | 'reopen' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  async function submit(action: 'confirm' | 'reopen') {
    const digits = normalisePhone(phone);
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setError(t('report.errors.phone'));
      requestAnimationFrame(() => errorRef.current?.focus());
      return;
    }
    setError(null);
    setPending(action);
    try {
      await api.respond(ticket, { phone: digits, action, ...(note.trim() ? { note: note.trim() } : {}) });
      onCompleted(action);
    } catch (e) {
      const code = e instanceof ApiClientError ? e.code : 'INTERNAL';
      const key = `err.${code}` as TKey;
      setError(t(key) === key ? t('err.INTERNAL') : t(key));
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="card-tint border-brand-600 p-6" aria-labelledby="confirm-title">
      <h2 id="confirm-title" className="text-lg font-bold">
        {t('track.confirm.title')}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">{t('track.confirm.body')}</p>

      <div ref={errorRef} tabIndex={-1} className="mt-4 outline-none">
        {error && (
          <Notice tone="alert" role="alert">
            {error}
          </Notice>
        )}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label={t('track.confirm.phone')} required>
          <input
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={16}
            className="input"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Field>
        <Field label={t('track.confirm.note')} optionalLabel={t('common.optional')}>
          <input
            name="note"
            type="text"
            className="input"
            maxLength={LIMITS.note}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending !== null}
          onClick={() => void submit('confirm')}
        >
          {pending === 'confirm' && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          {t('track.confirm.yes')}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={pending !== null}
          onClick={() => void submit('reopen')}
        >
          {pending === 'reopen' && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
          {t('track.confirm.no')}
        </button>
      </div>
    </section>
  );
}
