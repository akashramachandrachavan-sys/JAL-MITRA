import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  HardHat,
  Inbox,
  LoaderCircle,
  MapPin,
  MessageSquare,
  Phone,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import type { Lineman } from '../../../shared/types';
import { DEPARTMENT_CATALOG, DEPARTMENTS, type DepartmentId } from '../../../shared/departments';
import { formatLocationLabel, getTaluk, getUlb, VIJAYAPURA_TALUKS } from '../../../shared/vijayapura';
import { Field } from '../../components/Field';
import { Sheet } from '../../components/Sheet';
import { CategoryIcon, DepartmentBadge, Notice, PriorityBadge, SlaBadge, Spinner } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError } from '../../lib/api';
import { telHref, usePageTitle } from '../../lib/meta';
import { useAsync } from '../../lib/use-async';
import { useDepartmentContext } from './DepartmentLayout';
import { ReportDetailSheet } from './ReportDetailSheet';

function cleanWhatsappDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

export default function DepartmentStaff() {
  const { t, lang, category, formatNumber, formatDate } = useI18n();
  const { officer, reloadLinemen, onUnauthenticated } = useDepartmentContext();
  const [searchParams, setSearchParams] = useSearchParams();
  usePageTitle(t('dept.staff.title'));

  const talukParam = searchParams.get('taluk') ?? '';
  const [query, setQuery] = useState('');
  const [activeTicket, setActiveTicket] = useState<string | null>(() => searchParams.get('ticket'));

  const staff = useAsync(() => api.admin.linemen(true), [officer.email]);

  const jobsQueryKey = useMemo(() => {
    const p = new URLSearchParams();
    p.set('status', 'in_progress');
    p.set('sort', 'urgent');
    p.set('page', '1');
    p.set('page_size', '100');
    if (talukParam) p.set('taluk', talukParam);
    return p.toString();
  }, [talukParam]);

  const activeJobs = useAsync(() => api.admin.reports(new URLSearchParams(jobsQueryKey)), [jobsQueryKey]);

  // Action banners & busy flags
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  // Add Field Worker Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [talukId, setTalukId] = useState(talukParam || VIJAYAPURA_TALUKS[0]!.id);
  const [ulbId, setUlbId] = useState('');
  const [workerDept, setWorkerDept] = useState<'' | DepartmentId>(officer.department ?? '');
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    const urlTicket = searchParams.get('ticket');
    if (urlTicket && urlTicket !== activeTicket) {
      setActiveTicket(urlTicket);
    }
  }, [searchParams, activeTicket]);

  useEffect(() => {
    if (staff.error?.status === 401 || activeJobs.error?.status === 401) {
      onUnauthenticated();
    }
  }, [staff.error, activeJobs.error, onUnauthenticated]);

  const allWorkers = staff.data ?? [];
  const workerMap = useMemo(() => new Map(allWorkers.map((w) => [w.id, w])), [allWorkers]);

  const filteredWorkers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allWorkers.filter((w) => {
      if (talukParam && w.taluk_id !== talukParam) return false;
      if (!q) return true;
      const tk = getTaluk(w.taluk_id);
      const foundUlb = w.ulb_id ? getUlb(w.ulb_id) : undefined;
      const hay = [
        w.name,
        w.phone,
        tk?.name_en ?? '',
        tk?.name_kn ?? '',
        foundUlb?.ulb.name_en ?? '',
        foundUlb?.ulb.name_kn ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allWorkers, query, talukParam]);

  const selectedTaluk = getTaluk(talukId);
  const talukUlbs = selectedTaluk?.urban_bodies ?? [];
  const unassignedCount = activeJobs.data?.counts.reported ?? 0;

  function setTalukFilter(nextTaluk: string) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (nextTaluk) next.set('taluk', nextTaluk);
        else next.delete('taluk');
        return next;
      },
      { replace: true },
    );
  }

  function resetFilters() {
    setQuery('');
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  function openJobTicket(ticket: string) {
    setActiveTicket(ticket);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('ticket', ticket);
        return next;
      },
      { replace: true },
    );
  }

  function closeJobTicket() {
    setActiveTicket(null);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('ticket');
        return next;
      },
      { replace: true },
    );
  }

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    if (adding) return;
    setFormError(null);

    const digits = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (name.trim().length < 2 || !/^[6-9]\d{9}$/.test(digits)) {
      setFormError(t('err.VALIDATION'));
      return;
    }

    setAdding(true);
    try {
      await api.admin.createLineman({
        name: name.trim(),
        phone: digits,
        taluk_id: talukId,
        ulb_id: ulbId || null,
        department: workerDept || null,
      });
      setName('');
      setPhone('');
      setUlbId('');
      setWorkerDept(officer.department ?? '');
      setDrawerOpen(false);
      setFeedbackBanner(t('dept.staff.added'));
      staff.reload();
      reloadLinemen();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        onUnauthenticated();
        return;
      }
      const code = err instanceof ApiClientError ? err.code : 'INTERNAL';
      const key = `err.${code}` as TKey;
      setFormError(t(key) === key ? t('err.INTERNAL') : t(key));
    } finally {
      setAdding(false);
    }
  }

  async function onToggleActive(lineman: Lineman) {
    if (togglingId) return;
    setTogglingId(lineman.id);
    try {
      await api.admin.patchLineman(lineman.id, { active: !lineman.active });
      staff.reload();
      reloadLinemen();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) onUnauthenticated();
    } finally {
      setTogglingId(null);
    }
  }

  async function onDeleteWorker(lineman: Lineman) {
    if (deletingId) return;
    setDeletingId(lineman.id);
    try {
      await api.admin.deleteLineman(lineman.id);
      setFeedbackBanner(t('dept.staff.removed'));
      staff.reload();
      activeJobs.reload();
      reloadLinemen();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) onUnauthenticated();
    } finally {
      setDeletingId(null);
    }
  }

  const hasFilters = Boolean(talukParam || query.trim());

  return (
    <div className="space-y-8">
      {/* Header + Dynamic Taluk Filter + Add Worker Button */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{t('dept.staff.title')}</h1>
          <p className="mt-1 text-sm text-ink-soft">{t('dept.staff.sub')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t('dept.filter.taluk')}
            value={talukParam}
            onChange={(e) => setTalukFilter(e.target.value)}
            className="input min-h-10 w-auto min-w-44 text-sm"
          >
            <option value="">{t('dept.filter.allTaluks')}</option>
            {VIJAYAPURA_TALUKS.map((tk) => (
              <option key={tk.id} value={tk.id}>
                {lang === 'kn' ? tk.name_kn : tk.name_en}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button type="button" onClick={resetFilters} className="btn btn-secondary btn-sm">
              <RotateCcw aria-hidden="true" className="size-3.5" />
              {t('dept.filter.clearAll')}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setFeedbackBanner(null);
              if (talukParam) setTalukId(talukParam);
              setDrawerOpen(true);
            }}
            className="btn btn-primary btn-sm"
          >
            <UserPlus aria-hidden="true" className="size-4" />
            <span>{t('dept.staff.addBtn')}</span>
          </button>
        </div>
      </div>

      {feedbackBanner && <Notice tone="ok" role="status" title={feedbackBanner} />}

      {/* Unassigned New Complaints Prompt */}
      {unassignedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm">
          <span className="flex items-center gap-2 font-medium text-ink">
            <Inbox aria-hidden="true" className="size-4 shrink-0 text-brand-700" />
            <span>{t('dept.staff.unassignedBanner', { n: formatNumber(unassignedCount) })}</span>
          </span>
          <Link
            to={`/department/queue?status=reported${talukParam ? `&taluk=${encodeURIComponent(talukParam)}` : ''}`}
            className="btn btn-primary btn-sm"
          >
            <span>{t('dept.staff.goTriage')}</span>
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
      )}

      {/* =====================================================================
          UNIFIED SECTION 1: ACTIVE FIELD JOBS (Single Simple Section)
         ===================================================================== */}
      <section className="space-y-4" aria-labelledby="active-jobs-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="active-jobs-heading" className="flex items-center gap-2 text-lg font-bold text-ink">
            <HardHat aria-hidden="true" className="size-5 text-brand-700" />
            <span>{t('dept.staff.tabJobs')}</span>
            {activeJobs.data && (
              <span className="rounded-md bg-brand-50 px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-brand-700">
                {formatNumber(activeJobs.data.total)}
              </span>
            )}
          </h2>
        </div>

        {activeJobs.loading && !activeJobs.data && <Spinner label={t('common.loading')} />}

        {activeJobs.error && !activeJobs.data && (
          <Notice tone="alert" role="alert" title={t('dept.loadError')}>
            <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={activeJobs.reload}>
              {t('common.retry')}
            </button>
          </Notice>
        )}

        {activeJobs.data && activeJobs.data.items.length === 0 && (
          <div className="card-tint p-6 text-center">
            <CheckCircle2 aria-hidden="true" className="mx-auto size-7 text-ok-700" />
            <p className="mt-2 text-sm font-bold text-ink">{t('dept.staff.noActiveJobs')}</p>
            <p className="mx-auto mt-1 max-w-md text-xs text-ink-soft">{t('dept.staff.noActiveJobsSub')}</p>
          </div>
        )}

        {activeJobs.data && activeJobs.data.items.length > 0 && (
          <ul className="grid gap-4 lg:grid-cols-2">
            {activeJobs.data.items.map((job) => {
              const loc = formatLocationLabel(job, lang);
              const worker = job.assigned_to ? workerMap.get(job.assigned_to) : undefined;
              const waUrl = worker?.phone
                ? `https://wa.me/${cleanWhatsappDigits(worker.phone)}?text=${encodeURIComponent(
                    `Jal Mitra Field Job ${job.ticket_id}: ${category(job.category)} at ${loc.primary} (${loc.secondary})`,
                  )}`
                : null;

              return (
                <li
                  key={job.ticket_id}
                  className={`card flex flex-col justify-between gap-4 p-5 ${
                    job.overdue ? 'border-alert-200 bg-alert-50/20' : ''
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openJobTicket(job.ticket_id)}
                        className="font-mono text-base font-bold text-brand-700 hover:underline"
                      >
                        {job.ticket_id}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <PriorityBadge priority={job.priority} />
                        <SlaBadge slaDueAt={job.sla_due_at} status={job.status} />
                      </div>
                    </div>

                    <div>
                      <p className="flex items-center gap-2 text-base font-bold text-ink">
                        <CategoryIcon category={job.category} className="size-4 shrink-0 text-brand-700" />
                        <span>{category(job.category)}</span>
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-ink">
                        {loc.primary} <span className="font-normal text-ink-soft">· {loc.secondary}</span>
                      </p>
                      {job.landmark && (
                        <p className="mt-1 flex items-start gap-1.5 text-xs text-ink-soft">
                          <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-brand-700" />
                          <span>{job.landmark}</span>
                        </p>
                      )}
                    </div>

                    {job.officer_remark && (
                      <p className="rounded-md border border-line bg-canvas px-3 py-2 text-xs text-ink-soft">
                        {job.officer_remark}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 border-t border-line pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                        <HardHat aria-hidden="true" className="size-3.5 text-brand-700" />
                        <span>{job.assigned_name ?? t('dept.table.unassigned')}</span>
                      </span>

                      <div className="flex items-center gap-1.5">
                        {job.lat !== null && job.lng !== null && (
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${job.lat}&mlon=${job.lng}#map=17/${job.lat}/${job.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t('dept.detail.gps')}
                            className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-2 py-1 font-medium text-ink-soft hover:border-brand-600 hover:text-brand-700"
                          >
                            <ExternalLink aria-hidden="true" className="size-3" />
                            <span>GPS</span>
                          </a>
                        )}
                        {worker?.phone && (
                          <a
                            href={telHref(worker.phone)}
                            aria-label={`${t('common.call')}: ${worker.name}`}
                            className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-2 py-1 font-mono tabular-nums text-ink hover:border-brand-600"
                          >
                            <Phone aria-hidden="true" className="size-3 text-brand-700" />
                            <span>{t('common.call')}</span>
                          </a>
                        )}
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${t('dept.staff.whatsapp')}: ${worker?.name ?? ''}`}
                            className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-2 py-1 font-medium text-ok-700 hover:border-ok-700 hover:bg-ok-50"
                          >
                            <MessageSquare aria-hidden="true" className="size-3" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-ink-faint">{formatDate(job.updated_at, true)}</span>
                      <button
                        type="button"
                        onClick={() => openJobTicket(job.ticket_id)}
                        className="btn btn-primary btn-sm"
                      >
                        <CheckCircle2 aria-hidden="true" className="size-4" />
                        <span>{t('dept.staff.completeJobBtn')}</span>
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* =====================================================================
          UNIFIED SECTION 2: FIELD WORKERS DIRECTORY (Add, Toggle, Remove)
         ===================================================================== */}
      <section className="space-y-4" aria-labelledby="roster-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="roster-heading" className="text-lg font-bold text-ink">
            {t('dept.staff.tabRoster')}{' '}
            {staff.data && (
              <span className="font-mono text-sm font-semibold tabular-nums text-ink-soft">
                ({formatNumber(filteredWorkers.length)})
              </span>
            )}
          </h2>

          <div className="relative">
            <label htmlFor="worker-search" className="sr-only">
              {t('dept.staff.searchPlaceholder')}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
            />
            <input
              id="worker-search"
              type="search"
              placeholder={t('dept.staff.searchPlaceholder')}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="input min-h-9 w-60 ps-9 text-sm sm:w-72"
            />
          </div>
        </div>

        {staff.loading && !staff.data && <Spinner label={t('common.loading')} />}

        {staff.data && filteredWorkers.length === 0 && (
          <Notice tone="info" title={t('dept.staff.empty')} />
        )}

        {staff.data && filteredWorkers.length > 0 && (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  <tr>
                    <th scope="col" className="px-5 py-3">{t('dept.staff.colName')}</th>
                    <th scope="col" className="px-4 py-3">{t('dept.staff.colArea')}</th>
                    <th scope="col" className="px-4 py-3">{t('dept.staff.colPhone')}</th>
                    <th scope="col" className="px-4 py-3">{t('dept.staff.colWorkload')}</th>
                    <th scope="col" className="px-4 py-3">{t('dept.staff.colStatus')}</th>
                    <th scope="col" className="px-5 py-3 text-right">{t('dept.staff.colAction')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredWorkers.map((l) => {
                    const tk = getTaluk(l.taluk_id);
                    const foundUlb = l.ulb_id ? getUlb(l.ulb_id) : undefined;
                    const waHref = `https://wa.me/${cleanWhatsappDigits(l.phone)}`;

                    return (
                      <tr
                        key={l.id}
                        className={`transition-colors hover:bg-canvas/70 ${!l.active ? 'bg-canvas/40 opacity-75' : ''}`}
                      >
                        <td className="px-5 py-3.5 font-semibold text-ink">{l.name}</td>

                        <td className="px-4 py-3.5">
                          <p className="font-medium text-ink">
                            {tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : l.taluk_id}
                          </p>
                          <p className="text-xs text-ink-faint">
                            {foundUlb
                              ? lang === 'kn'
                                ? foundUlb.ulb.name_kn
                                : foundUlb.ulb.name_en
                              : t('dept.staff.allTalukOption')}
                          </p>
                          {l.department && (
                            <div className="mt-1">
                              <DepartmentBadge department={l.department} compact />
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <a
                              href={telHref(l.phone)}
                              aria-label={`${t('common.call')}: ${l.name}`}
                              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-ink hover:border-brand-600 hover:text-brand-700"
                            >
                              <Phone aria-hidden="true" className="size-3.5 text-brand-700" />
                              {l.phone}
                            </a>
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${t('dept.staff.whatsapp')}: ${l.name}`}
                              className="inline-flex size-7 items-center justify-center rounded-md border border-line bg-surface text-ok-700 hover:border-ok-700 hover:bg-ok-50"
                            >
                              <MessageSquare aria-hidden="true" className="size-3.5" />
                            </a>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <Link
                            to={`/department/queue?assignee=${encodeURIComponent(l.id)}&status=open`}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                              l.open_count > 0
                                ? 'border-brand-100 bg-brand-50 text-brand-700 hover:border-brand-600'
                                : 'border-line bg-canvas text-ink-faint'
                            }`}
                          >
                            <span>{t('dept.staff.openCount', { n: formatNumber(l.open_count) })}</span>
                          </Link>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${
                              l.active
                                ? 'border-ok-200 bg-ok-50 text-ok-700'
                                : 'border-line bg-canvas text-ink-faint'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`size-1.5 rounded-full ${l.active ? 'bg-ok-700' : 'bg-ink-faint'}`}
                            />
                            {l.active ? t('dept.staff.active') : t('dept.staff.inactive')}
                          </span>
                        </td>

                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={togglingId === l.id}
                              onClick={() => void onToggleActive(l)}
                              className="btn btn-secondary btn-sm px-2.5 text-xs"
                            >
                              {l.active ? t('dept.staff.deactivate') : t('dept.staff.activate')}
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === l.id}
                              onClick={() => void onDeleteWorker(l)}
                              aria-label={`${t('dept.staff.remove')}: ${l.name}`}
                              title={t('dept.staff.remove')}
                              className="btn btn-secondary btn-sm px-2.5 text-alert-700 hover:border-alert-700 hover:bg-alert-50"
                            >
                              <Trash2 aria-hidden="true" className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Complete Repair & Upload Proof Drawer */}
      {activeTicket && (
        <ReportDetailSheet
          key={activeTicket}
          ticket={activeTicket}
          linemen={allWorkers}
          context="field"
          initialMode="resolve"
          onClose={closeJobTicket}
          onUpdated={() => {
            activeJobs.reload();
            staff.reload();
            reloadLinemen();
          }}
          onUnauthenticated={onUnauthenticated}
        />
      )}

      {/* Add Field Worker Drawer (Dynamic 13-Taluk Selection) */}
      {drawerOpen && (
        <Sheet title={t('dept.staff.addTitle')} onClose={() => setDrawerOpen(false)}>
          <form onSubmit={(e) => void onAdd(e)} noValidate className="space-y-4">
            {formError && <Notice tone="alert" role="alert">{formError}</Notice>}

            <Field label={t('dept.staff.name')} required>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                autoComplete="name"
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>

            <Field label={t('dept.staff.phone')} required>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                required
                maxLength={14}
                placeholder="9845012345…"
                className="input tabular-nums"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>

            <Field label={t('dept.staff.taluk')} required>
              <select
                className="input"
                value={talukId}
                onChange={(e) => {
                  setTalukId(e.target.value);
                  setUlbId('');
                }}
              >
                {VIJAYAPURA_TALUKS.map((tk) => (
                  <option key={tk.id} value={tk.id}>
                    {lang === 'kn' ? tk.name_kn : tk.name_en}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('dept.staff.ulbOptional')} optionalLabel={t('common.optional')}>
              <select className="input" value={ulbId} onChange={(e) => setUlbId(e.target.value)}>
                <option value="">{t('dept.staff.allTalukOption')}</option>
                {talukUlbs.map((u) => (
                  <option key={u.id} value={u.id}>
                    {lang === 'kn' ? u.name_kn : u.name_en}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('dept.staff.department')} optionalLabel={t('common.optional')}>
              <select
                className="input"
                value={workerDept}
                onChange={(e) => setWorkerDept(e.target.value as '' | DepartmentId)}
              >
                <option value="">{t('dept.staff.allDeptWorkers')}</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {lang === 'kn' ? DEPARTMENT_CATALOG[d].name_kn : DEPARTMENT_CATALOG[d].name_en}
                  </option>
                ))}
              </select>
            </Field>

            <div className="flex items-center justify-end gap-2 pt-3">
              <button type="button" onClick={() => setDrawerOpen(false)} className="btn btn-secondary btn-sm">
                {t('common.cancel')}
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={adding}>
                {adding && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
                {adding ? t('dept.staff.adding') : t('dept.staff.addBtn')}
              </button>
            </div>
          </form>
        </Sheet>
      )}
    </div>
  );
}
