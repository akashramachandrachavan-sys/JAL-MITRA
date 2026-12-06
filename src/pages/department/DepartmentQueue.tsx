import {
  ArrowRight,
  CheckCircle2,
  Download,
  HardHat,
  RotateCcw,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CATEGORIES, type Category, type Status } from '../../../shared/types';
import { DEPARTMENT_CATALOG, DEPARTMENTS, type DepartmentId } from '../../../shared/departments';
import {
  ALL_ULBS,
  formatLocationLabel,
  getTaluk,
  VIJAYAPURA_TALUKS,
  type AreaType,
} from '../../../shared/vijayapura';
import {
  CategoryIcon,
  DepartmentBadge,
  Notice,
  PriorityBadge,
  SlaBadge,
  Spinner,
  StatusBadge,
  TierBadge,
} from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, type AdminUpdateAction } from '../../lib/api';
import { usePageTitle } from '../../lib/meta';
import { useAsync } from '../../lib/use-async';
import { useDepartmentContext } from './DepartmentLayout';
import { ReportDetailSheet } from './ReportDetailSheet';

type StatusFilter = Status | 'open' | 'overdue' | 'all';
type AreaFilter = AreaType | 'all';
type SortFilter = 'urgent' | 'newest' | 'oldest';

const PAGE_SIZE = 25;

export default function DepartmentQueue() {
  const { t, lang, category, formatDate, formatNumber } = useI18n();
  const { officer, linemen, reloadLinemen, onUnauthenticated } = useDepartmentContext();
  const [searchParams, setSearchParams] = useSearchParams();
  usePageTitle(t('dept.title'));

  const qParam = searchParams.get('q') ?? '';
  const talukFilter = searchParams.get('taluk') ?? '';
  const ulbFilter = searchParams.get('ulb') ?? '';
  const areaParam = searchParams.get('area_type') ?? searchParams.get('area');
  const areaFilter: AreaFilter = areaParam === 'urban' || areaParam === 'rural' ? areaParam : 'all';
  const catParam = searchParams.get('category') ?? '';
  const categoryFilter: Category | '' = (CATEGORIES as readonly string[]).includes(catParam)
    ? (catParam as Category)
    : '';
  const deptParam = searchParams.get('department') ?? '';
  const deptFilter: DepartmentId | '' = (DEPARTMENTS as readonly string[]).includes(deptParam)
    ? (deptParam as DepartmentId)
    : '';
  const assigneeFilter = searchParams.get('assignee') ?? '';
  const locationFilter = searchParams.get('location') ?? '';
  const statusParam = searchParams.get('status') ?? 'all';
  const statusFilter: StatusFilter =
    statusParam === 'all' ||
    statusParam === 'open' ||
    statusParam === 'overdue' ||
    statusParam === 'reported' ||
    statusParam === 'in_progress' ||
    statusParam === 'resolved' ||
    statusParam === 'confirmed' ||
    statusParam === 'rejected'
      ? statusParam
      : 'all';
  const sortParam = searchParams.get('sort') ?? 'newest';
  const sortFilter: SortFilter =
    sortParam === 'urgent' || sortParam === 'oldest' ? sortParam : 'newest';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [searchInput, setSearchInput] = useState(qParam);
  const [activeSheet, setActiveSheet] = useState<{ ticket: string; mode?: AdminUpdateAction } | null>(() => {
    const initialTicket = searchParams.get('ticket');
    return initialTicket ? { ticket: initialTicket } : null;
  });
  const debounceTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  useEffect(() => {
    const urlTicket = searchParams.get('ticket');
    if (urlTicket && activeSheet?.ticket !== urlTicket) {
      setActiveSheet({ ticket: urlTicket });
    }
  }, [searchParams, activeSheet?.ticket]);

  // Debounced sync of text search to URL
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === qParam) return;
    debounceTimerRef.current = window.setTimeout(() => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (trimmed) next.set('q', trimmed);
          else next.delete('q');
          next.delete('page');
          return next;
        },
        { replace: true },
      );
    }, 250);
    return () => window.clearTimeout(debounceTimerRef.current);
  }, [searchInput, qParam, setSearchParams]);

  const queryParams = useMemo(() => {
    const p = new URLSearchParams();
    p.set('status', statusFilter);
    p.set('sort', sortFilter);
    p.set('page', String(page));
    p.set('page_size', String(PAGE_SIZE));
    if (qParam) p.set('q', qParam);
    if (talukFilter) p.set('taluk', talukFilter);
    if (ulbFilter) p.set('ulb', ulbFilter);
    if (areaFilter !== 'all') p.set('area_type', areaFilter);
    if (categoryFilter) p.set('category', categoryFilter);
    if (deptFilter) p.set('department', deptFilter);
    if (assigneeFilter) p.set('assignee', assigneeFilter);
    if (locationFilter) p.set('location', locationFilter);
    return p;
  }, [
    statusFilter,
    sortFilter,
    page,
    qParam,
    talukFilter,
    ulbFilter,
    areaFilter,
    categoryFilter,
    deptFilter,
    assigneeFilter,
    locationFilter,
  ]);

  const queryKey = queryParams.toString();
  const reports = useAsync(() => api.admin.reports(new URLSearchParams(queryKey)), [queryKey]);

  useEffect(() => {
    if (reports.error?.status === 401) onUnauthenticated();
  }, [reports.error, onUnauthenticated]);

  function updateParams(patch: Record<string, string | null>, resetPage = true) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('area');
        for (const [k, v] of Object.entries(patch)) {
          if (v === null || v === '') next.delete(k);
          else next.set(k, v);
        }
        if (resetPage) next.delete('page');
        return next;
      },
      { replace: true },
    );
  }

  function resetAllFilters() {
    window.clearTimeout(debounceTimerRef.current);
    setSearchInput('');
    setActiveSheet(null);
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  function openTicket(ticket: string, mode?: AdminUpdateAction) {
    setActiveSheet({ ticket, mode });
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set('ticket', ticket);
        return next;
      },
      { replace: true },
    );
  }

  function closeTicket() {
    setActiveSheet(null);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('ticket');
        return next;
      },
      { replace: true },
    );
  }

  const availableUlbs = useMemo(() => {
    if (talukFilter) return getTaluk(talukFilter)?.urban_bodies ?? [];
    return ALL_ULBS;
  }, [talukFilter]);

  const counts = reports.data?.counts;
  const openCount = counts ? counts.reported + counts.in_progress : 0;
  const allCount = counts
    ? counts.reported + counts.in_progress + counts.resolved + counts.confirmed + counts.rejected
    : 0;
  const totalPages = Math.max(1, Math.ceil((reports.data?.total ?? 0) / PAGE_SIZE));

  const statusTabs: { id: StatusFilter; label: string; count?: number; alert?: boolean }[] = [
    { id: 'all', label: t('dept.filter.all'), count: counts ? allCount : undefined },
    { id: 'open', label: t('dept.filter.open'), count: counts ? openCount : undefined },
    { id: 'reported', label: t('status.reported'), count: counts?.reported },
    { id: 'in_progress', label: t('status.in_progress'), count: counts?.in_progress },
    { id: 'resolved', label: t('status.resolved'), count: counts?.resolved },
    { id: 'confirmed', label: t('status.confirmed'), count: counts?.confirmed },
    {
      id: 'overdue',
      label: t('dept.filter.overdue'),
      count: counts ? counts.overdue : undefined,
      alert: Boolean(counts && counts.overdue > 0),
    },
  ];

  const hasCustomFilter = Boolean(
    searchInput.trim() ||
      qParam ||
      talukFilter ||
      ulbFilter ||
      areaFilter !== 'all' ||
      categoryFilter ||
      deptFilter ||
      assigneeFilter ||
      locationFilter ||
      statusFilter !== 'all' ||
      sortFilter !== 'newest' ||
      page > 1,
  );

  const tableLabelVars = {
    '--label-2': JSON.stringify(t('dept.table.issue')),
    '--label-3': JSON.stringify(t('dept.table.ward')),
    '--label-4': JSON.stringify(t('dept.table.location')),
    '--label-5': JSON.stringify(t('dept.table.assignee')),
    '--label-6': JSON.stringify(t('dept.table.status')),
    '--label-7': JSON.stringify(t('dept.table.reported')),
    '--label-8': JSON.stringify(t('dept.table.workflow')),
  } as CSSProperties;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('dept.title')}</h1>
          {reports.data && (
            <p className="mt-1 text-sm text-ink-soft" aria-live="polite">
              {formatNumber(reports.data.total)} {t('dept.table.caption').toLowerCase()}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 print-hide">
          <a href={api.admin.exportUrl(queryParams)} download className="btn btn-secondary btn-sm">
            <Download aria-hidden="true" className="size-4" />
            {t('dept.actions.exportCsv')}
          </a>
        </div>
      </div>

      {/* Dynamic Filter & Search Bar */}
      <search className="card-tint space-y-3.5 p-4 sm:p-5 print-hide">
        {/* Status Pill Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('dept.filter.status')}>
            {statusTabs.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => updateParams({ status: tab.id === 'all' ? null : tab.id })}
                  className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? tab.alert
                        ? 'border-alert-700 bg-alert-700 text-white'
                        : 'border-brand-700 bg-brand-700 text-white'
                      : tab.alert
                        ? 'border-alert-200 bg-alert-50 text-alert-700 hover:border-alert-700'
                        : 'border-line bg-surface text-ink-soft hover:border-brand-600 hover:text-ink'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[0.6875rem] tabular-nums ${
                        active ? 'bg-white/20 text-white' : 'bg-canvas text-ink'
                      }`}
                    >
                      {formatNumber(tab.count)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={resetAllFilters}
            disabled={!hasCustomFilter}
            className="btn btn-secondary btn-sm bg-surface"
          >
            <RotateCcw aria-hidden="true" className="size-3.5" />
            {t('dept.filter.clearAll')}
          </button>
        </div>

        {/* Dynamic Taluk + ULB + Area + Category + Worker + Sort Filters */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <div className="relative sm:col-span-2 xl:col-span-2">
            <label htmlFor="queue-search" className="sr-only">
              {t('dept.filter.search')}
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
            />
            <input
              id="queue-search"
              type="search"
              placeholder={t('dept.filter.searchPlaceholder')}
              className="input min-h-10 ps-9 text-sm"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </div>

          {/* Dynamic Taluk Selector (All 13 Taluks — never static/disabled) */}
          <select
            aria-label={t('dept.filter.taluk')}
            className="input min-h-10 text-sm"
            value={talukFilter}
            onChange={(e) => updateParams({ taluk: e.target.value || null, ulb: null })}
          >
            <option value="">{t('dept.filter.allTaluks')}</option>
            {VIJAYAPURA_TALUKS.map((tk) => (
              <option key={tk.id} value={tk.id}>
                {lang === 'kn' ? tk.name_kn : tk.name_en}
              </option>
            ))}
          </select>

          <select
            aria-label={t('dept.filter.area')}
            className="input min-h-10 text-sm"
            value={areaFilter}
            onChange={(e) =>
              updateParams({
                area_type: e.target.value === 'all' ? null : e.target.value,
                ...(e.target.value === 'rural' ? { ulb: null } : {}),
              })
            }
          >
            <option value="all">{t('dept.filter.areaAll')}</option>
            <option value="urban">{t('dept.filter.areaUrban')}</option>
            <option value="rural">{t('dept.filter.areaRural')}</option>
          </select>

          <select
            aria-label={t('dept.filter.category')}
            className="input min-h-10 text-sm"
            value={categoryFilter}
            onChange={(e) => updateParams({ category: e.target.value || null })}
          >
            <option value="">{t('dept.filter.allCategories')}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {category(c)}
              </option>
            ))}
          </select>

          <select
            aria-label={t('dept.filter.lineman')}
            className="input min-h-10 text-sm"
            value={assigneeFilter}
            onChange={(e) => updateParams({ assignee: e.target.value || null })}
          >
            <option value="">{t('dept.filter.allLinemen')}</option>
            {linemen.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.open_count})
              </option>
            ))}
          </select>
        </div>

        {/* Optional ULB filter when Urban or Taluk selected + Sort + Location chip */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {areaFilter !== 'rural' && (
              <select
                aria-label={t('dept.filter.ulb')}
                className="input min-h-9 w-auto min-w-44 text-xs"
                value={ulbFilter}
                onChange={(e) =>
                  updateParams({
                    ulb: e.target.value || null,
                    ...(e.target.value ? { area_type: 'urban' } : {}),
                  })
                }
              >
                <option value="">{t('dept.filter.allUlbs')}</option>
                {availableUlbs.map((u) => (
                  <option key={u.id} value={u.id}>
                    {lang === 'kn' ? u.name_kn : u.name_en}
                  </option>
                ))}
              </select>
            )}

            {!officer.department && (
              <select
                aria-label={t('dept.filter.department')}
                className="input min-h-9 w-auto min-w-44 text-xs"
                value={deptFilter}
                onChange={(e) => updateParams({ department: e.target.value || null })}
              >
                <option value="">{t('dept.filter.allDepts')}</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {lang === 'kn' ? DEPARTMENT_CATALOG[d].short_kn : DEPARTMENT_CATALOG[d].short_en}
                  </option>
                ))}
              </select>
            )}

            <select
              aria-label={t('dept.filter.sort')}
              className="input min-h-9 w-auto min-w-40 text-xs"
              value={sortFilter}
              onChange={(e) => updateParams({ sort: e.target.value === 'newest' ? null : e.target.value })}
            >
              <option value="newest">{t('dept.filter.sortNewest')}</option>
              <option value="urgent">{t('dept.filter.sortUrgent')}</option>
              <option value="oldest">{t('dept.filter.sortOldest')}</option>
            </select>

            {locationFilter && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
                {t('dept.filter.locationChip', { location: locationFilter })}
                <button
                  type="button"
                  onClick={() => updateParams({ location: null })}
                  className="rounded hover:bg-brand-100"
                  aria-label={t('common.close')}
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </span>
            )}
          </div>
        </div>
      </search>

      {/* Results Table */}
      {reports.loading && !reports.data && <Spinner label={t('common.loading')} />}

      {reports.error && !reports.data && (
        <Notice tone="alert" role="alert" title={t('dept.loadError')}>
          <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={reports.reload}>
            {t('common.retry')}
          </button>
        </Notice>
      )}

      {reports.data && reports.data.items.length === 0 && (
        <div className="card-tint flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm font-medium text-ink">{t('dept.empty')}</p>
          {hasCustomFilter && (
            <button type="button" onClick={resetAllFilters} className="btn btn-secondary btn-sm bg-surface">
              <RotateCcw aria-hidden="true" className="size-3.5" />
              {t('dept.filter.clearAll')}
            </button>
          )}
        </div>
      )}

      {reports.data && reports.data.items.length > 0 && (
        <div className="card jm-table-wrap">
          <table className="jm-table w-full text-left text-sm" style={tableLabelVars}>
            <caption className="sr-only">{t('dept.table.caption')}</caption>
            <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase tracking-wide text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3">
                  {t('dept.table.ticket')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('dept.table.issue')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('dept.table.ward')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('dept.table.location')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('dept.table.assignee')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('dept.table.status')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('dept.table.reported')}
                </th>
                <th scope="col" className="px-4 py-3 text-right">
                  {t('dept.table.workflow')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {reports.data.items.map((r) => {
                const loc = formatLocationLabel(r, lang);
                return (
                  <tr
                    key={r.ticket_id}
                    className={`group transition-colors ${
                      r.overdue ? 'bg-[#fff8f8] hover:bg-[#fff1f0]' : 'bg-surface hover:bg-canvas'
                    }`}
                  >
                    <th
                      scope="row"
                      className={`border-e border-line/60 px-4 py-3.5 font-mono text-sm font-bold whitespace-nowrap transition-colors ${
                        r.overdue ? 'bg-[#fff8f8] group-hover:bg-[#fff1f0]' : 'bg-surface group-hover:bg-canvas'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openTicket(r.ticket_id)}
                        className="text-brand-700 underline-offset-2 hover:text-brand-800 hover:underline"
                      >
                        {r.ticket_id}
                      </button>
                    </th>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <span className="flex items-center gap-1.5 font-medium text-ink">
                          <CategoryIcon category={r.category} className="size-4 shrink-0 text-brand-700" />
                          <span>{category(r.category)}</span>
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          <PriorityBadge priority={r.priority} />
                          <DepartmentBadge department={r.current_dept} compact />
                          <TierBadge tier={r.authority_tier} />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-ink">{loc.primary}</p>
                      <p className="text-xs text-ink-soft">{loc.secondary}</p>
                    </td>
                    <td className="max-w-xs px-4 py-3.5 text-ink-soft">
                      <p className="truncate">{r.landmark ?? '—'}</p>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {r.assigned_name ? (
                        <Link
                          to={`/department/field-workers?taluk=${encodeURIComponent(r.taluk_id)}`}
                          className="inline-flex items-center gap-1 font-medium text-ink hover:text-brand-700 hover:underline"
                        >
                          <HardHat aria-hidden="true" className="size-3.5 text-brand-700" />
                          <span>{r.assigned_name}</span>
                        </Link>
                      ) : (
                        <span className="text-xs text-ink-faint">{t('dept.table.unassigned')}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={r.status} />
                        <SlaBadge slaDueAt={r.sla_due_at} status={r.status} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-faint whitespace-nowrap">
                      {formatDate(r.created_at, true)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      {r.status === 'reported' ? (
                        <button
                          type="button"
                          onClick={() => openTicket(r.ticket_id, 'start')}
                          className="btn btn-primary btn-sm px-3 text-xs"
                        >
                          <UserCheck aria-hidden="true" className="size-3.5" />
                          <span>{t('dept.queue.dispatchBtn')}</span>
                        </button>
                      ) : r.status === 'in_progress' ? (
                        <button
                          type="button"
                          onClick={() => openTicket(r.ticket_id, 'resolve')}
                          className="btn btn-primary btn-sm px-3 text-xs"
                        >
                          <CheckCircle2 aria-hidden="true" className="size-3.5" />
                          <span>{t('dept.detail.modeResolve')}</span>
                        </button>
                      ) : r.status === 'resolved' ? (
                        <Link
                          to={`/track/${r.ticket_id}`}
                          className="btn btn-secondary btn-sm px-3 text-xs"
                        >
                          <span>{t('dept.queue.awaitingResident')}</span>
                          <ArrowRight aria-hidden="true" className="size-3" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openTicket(r.ticket_id)}
                          className="btn btn-secondary btn-sm px-3 text-xs"
                        >
                          {t('dept.queue.inspectBtn')}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {reports.data && totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 print-hide">
          <p className="text-sm text-ink-soft">
            {t('common.page', { page, pages: totalPages })}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page <= 1}
              onClick={() => updateParams({ page: String(page - 1) }, false)}
            >
              {t('common.prev')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={page >= totalPages}
              onClick={() => updateParams({ page: String(page + 1) }, false)}
            >
              {t('common.next')}
            </button>
          </div>
        </div>
      )}

      {activeSheet && (
        <ReportDetailSheet
          key={`${activeSheet.ticket}-${activeSheet.mode ?? 'auto'}`}
          ticket={activeSheet.ticket}
          linemen={linemen}
          initialMode={activeSheet.mode}
          onClose={closeTicket}
          onUpdated={() => {
            reports.reload();
            reloadLinemen();
          }}
          onUnauthenticated={onUnauthenticated}
        />
      )}
    </div>
  );
}

void (null as unknown as TKey);
