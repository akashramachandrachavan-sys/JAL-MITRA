import {
  ArrowRight,
  Building2,
  Check,
  HardHat,
  Image as ImageIcon,
  LoaderCircle,
  MapPin,
  Phone,
  RotateCcw,
  Search,
  TriangleAlert,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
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
  FtkCard,
  Notice,
  PriorityBadge,
  SlaBadge,
  Spinner,
  StatusBadge,
} from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError } from '../../lib/api';
import { telHref, useMeta, usePageTitle } from '../../lib/meta';
import { loadRecent } from '../../lib/recent';
import { useSession } from '../../lib/session';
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
  const { meta } = useMeta();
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

  const recent = loadRecent();
  const invalidParam = ticket !== null && !TICKET_PATTERN.test(ticket);
  const notFound =
    invalidParam || (report.error && (report.error.code === 'NOT_FOUND' || report.error.status === 404));

  return (
    <div>
      <h1 className="text-2xl font-bold sm:text-3xl">{t('track.title')}</h1>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[1fr_23rem] xl:grid-cols-[1fr_25rem] xl:gap-12">
        <div>
          <search className="card-tint space-y-4 p-5">
            {/* Mode Switcher: By Ticket ID vs Find by Mobile Number */}
            <div className="flex flex-wrap gap-1.5 border-b border-line pb-3">
              <button
                type="button"
                aria-pressed={lookupMode === 'ticket'}
                onClick={() => setLookupMode('ticket')}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  lookupMode === 'ticket'
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-line bg-surface text-ink-soft hover:border-brand-600 hover:text-ink'
                }`}
              >
                {t('track.mode.ticket')}
              </button>
              <button
                type="button"
                aria-pressed={lookupMode === 'phone'}
                onClick={() => setLookupMode('phone')}
                className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  lookupMode === 'phone'
                    ? 'border-brand-700 bg-brand-700 text-white'
                    : 'border-line bg-surface text-ink-soft hover:border-brand-600 hover:text-ink'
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
                      className="input font-mono tracking-wider uppercase"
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
                  <button type="submit" className="btn btn-primary">
                    <Search aria-hidden="true" className="size-4" />
                    {t('track.lookup.submit')}
                  </button>
                  {(input.trim() !== '' || ticket !== null || inputError) && (
                    <button
                      type="button"
                      onClick={() => {
                        setInput('');
                        setInputError(null);
                        if (ticket) void navigate('/track', { replace: true });
                      }}
                      className="btn btn-secondary bg-surface"
                    >
                      <RotateCcw aria-hidden="true" className="size-4" />
                      {t('track.phoneLookup.reset')}
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <form onSubmit={(e) => void onSubmitPhone(e)} noValidate className="space-y-4">
                <p className="text-xs text-ink-soft">{t('track.phoneLookup.hint')}</p>
                {phoneError && <Notice tone="alert" role="alert">{phoneError}</Notice>}
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t('track.phoneLookup.phone')} required>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      maxLength={16}
                      placeholder="9876543210…"
                      className="input tabular-nums"
                      value={lookupPhone}
                      onChange={(e) => {
                        setLookupPhone(e.target.value);
                        if (phoneError) setPhoneError(null);
                      }}
                    />
                  </Field>
                  <Field label={t('track.phoneLookup.taluk')} optionalLabel={t('common.optional')}>
                    <select
                      className="input"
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
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn btn-primary btn-sm" disabled={phoneSearching}>
                    {phoneSearching ? (
                      <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                    ) : (
                      <Search aria-hidden="true" className="size-4" />
                    )}
                    {t('track.phoneLookup.submit')}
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
                      className="btn btn-secondary btn-sm bg-surface"
                    >
                      <RotateCcw aria-hidden="true" className="size-3.5" />
                      {t('track.phoneLookup.reset')}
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
                                  <div className="flex items-center gap-2">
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

        {/* Right sidebar: Saved device tickets + Helpline */}
        <aside className="space-y-5 lg:sticky lg:top-24">
          {recent.length > 0 && (
            <section>
              <h2 className="mb-3 text-base font-bold">{t('track.recent')}</h2>
              <ul className="card divide-y divide-line">
                {recent.map((r) => (
                  <li key={r.ticket}>
                    <Link
                      to={`/track/${r.ticket}`}
                      className={`flex items-center gap-3 px-4 py-3.5 hover:bg-canvas ${
                        ticket === r.ticket ? 'bg-brand-50' : ''
                      }`}
                    >
                      <CategoryIcon category={r.category as never} className="size-5 shrink-0 text-brand-700" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-sm font-semibold tracking-wide">{r.ticket}</span>
                        <span className="block truncate text-xs text-ink-faint">{t(`cat.${r.category}` as TKey)}</span>
                      </span>
                      <ArrowRight aria-hidden="true" className="size-4 text-brand-700" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {meta && (
            <section className="card-tint p-5">
              <h2 className="text-sm font-bold">{t('home.contacts.title')}</h2>
              <ul className="mt-3 divide-y divide-line text-sm">
                {(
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
                    <a href={telHref(ph)} className="btn btn-secondary btn-sm bg-surface">
                      <Phone aria-hidden="true" className="size-4 text-brand-700" />
                      {t('common.call')}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function ReportView({ report, onChanged }: { report: TrackedReport; onChanged: () => void }) {
  const { t, lang, category, formatDate } = useI18n();
  const { officer } = useSession();
  const [actionBanner, setActionBanner] = useState<'confirm' | 'reopen' | null>(null);
  const loc = formatLocationLabel(report, lang);

  const showStaffShortcut =
    Boolean(officer) ||
    (typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'));

  const reachedIdx = CITIZEN_STEPS.indexOf(report.status as CitizenStep);
  const stageOwners: { step: CitizenStep; role: string }[] = [
    { step: 'reported', role: t('track.owner.resident') },
    { step: 'in_progress', role: t('track.owner.officer') },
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
            <PriorityBadge priority={report.priority} />
            <SlaBadge slaDueAt={report.sla_due_at} status={report.status} />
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
                  className={`rounded-md border px-3 py-2 text-xs ${
                    active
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

        {/* Direct Staff Console Handoff (for signed-in officers or localhost walkthroughs) */}
        {showStaffShortcut && (report.status === 'reported' || report.status === 'in_progress') && (
          <div className="mt-4 flex justify-end">
            {report.status === 'reported' ? (
              <Link
                to={`/department/queue?ticket=${encodeURIComponent(report.ticket_id)}`}
                className="btn btn-secondary btn-sm"
              >
                <Building2 aria-hidden="true" className="size-3.5 text-brand-700" />
                <span>{t('track.openInDept')}</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : (
              <Link
                to={`/department/field-workers?ticket=${encodeURIComponent(report.ticket_id)}`}
                className="btn btn-secondary btn-sm"
              >
                <HardHat aria-hidden="true" className="size-3.5 text-brand-700" />
                <span>{t('track.openInField')}</span>
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            )}
          </div>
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
          {report.landmark && (
            <div>
              <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.landmark')}</dt>
              <dd className="mt-0.5 flex items-start gap-1.5 font-semibold">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-700" />
                {report.landmark}
              </dd>
            </div>
          )}
          {report.has_photo && (
            <div>
              <dt className="sr-only">{t('report.photo.label')}</dt>
              <dd className="flex items-center gap-1.5 font-semibold text-ink-soft">
                <ImageIcon aria-hidden="true" className="size-4 text-brand-700" />
                {t('track.photoAttached')}
              </dd>
            </div>
          )}
          {report.description && (
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-ink-faint">{t('dept.detail.description')}</dt>
              <dd className="mt-0.5 break-words whitespace-pre-wrap">{report.description}</dd>
            </div>
          )}
        </dl>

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
  const { t, formatDate } = useI18n();
  const reached = CITIZEN_STEPS.indexOf(report.status as CitizenStep);

  return (
    <ol>
      {CITIZEN_STEPS.map((step, i) => {
        const state = i <= reached ? 'done' : i === reached + 1 ? 'next' : 'later';
        const entries = report.timeline.filter(
          (log) =>
            log.event === STEP_EVENT[step] ||
            (step === 'in_progress' && (log.event === 'reopened' || log.event === 'progress_note')),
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
                className={`absolute start-[0.9375rem] top-8 -bottom-0 w-0.5 ${
                  state === 'done' && i < reached ? 'bg-brand-700' : 'bg-line'
                }`}
              />
            )}
            <span
              aria-hidden="true"
              className={`relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border-2 ${
                state === 'done'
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
