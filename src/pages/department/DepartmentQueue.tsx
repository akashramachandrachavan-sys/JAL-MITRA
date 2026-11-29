import {
  Download,
  Printer,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { CATEGORIES, type Category, type Status } from '../../../shared/types';
import {
  ALL_ULBS,
  formatLocationLabel,
  getTaluk,
  VIJAYAPURA_TALUKS,
  type AreaType,
} from '../../../shared/vijayapura';
import {
  CategoryIcon,
  Notice,
  PriorityBadge,
  SlaBadge,
  Spinner,
  StatusBadge,
} from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api } from '../../lib/api';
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
  const { officer, linemen, onUnauthenticated } = useDepartmentContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  usePageTitle(t('dept.title'));

  const qParam = searchParams.get('q') ?? '';
  const talukFilter = officer.taluk_id ?? searchParams.get('taluk') ?? '';
  const ulbFilter = officer.ulb_id ?? searchParams.get('ulb') ?? '';
  const areaParam = searchParams.get('area');
  const areaFilter: AreaFilter = areaParam === 'urban' || areaParam === 'rural' ? areaParam : 'all';
  const catParam = searchParams.get('category') ?? '';
  const categoryFilter: Category | '' = (CATEGORIES as readonly string[]).includes(catParam)
    ? (catParam as Category)
    : '';
  const assigneeFilter = searchParams.get('assignee') ?? '';
  const locationFilter = searchParams.get('location') ?? '';
  const statusParam = searchParams.get('status') ?? 'open';
  const statusFilter: StatusFilter =
    statusParam === 'open' ||
    statusParam === 'overdue' ||
    statusParam === 'all' ||
    statusParam === 'reported' ||
    statusParam === 'in_progress' ||
    statusParam === 'resolved' ||
    statusParam === 'confirmed' ||
    statusParam === 'rejected'
      ? statusParam
      : 'open';
  const sortParam = searchParams.get('sort') ?? 'urgent';
  const sortFilter: SortFilter =
    sortParam === 'newest' || sortParam === 'oldest' ? sortParam : 'urgent';
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);
  const selectedTicket = searchParams.get('ticket');

  const [searchInput, setSearchInput] = useState(qParam);

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  // Debounced sync of text search to URL without spamming browser Back history
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === qParam) return;
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set('q', trimmed);
      else next.delete('q');
      next.delete('page');
      setSearchParams(next, { replace: true });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput, qParam, searchParams, setSearchParams]);

  const queryParams = useMemo(() => {
    const p = new URLSearchParams();
    p.set('status', statusFilter);
    p.set('sort', sortFilter);
    p.set('page', String(page));
    p.set('page_size', String(PAGE_SIZE));
    if (qParam) p.set('q', qParam);
    if (talukFilter) p.set('taluk', talukFilter);
    if (ulbFilter) p.set('ulb', ulbFilter);
    if (areaFilter !== 'all') p.set('area', areaFilter);
    if (categoryFilter) p.set('category', categoryFilter);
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
    assigneeFilter,
    locationFilter,
  ]);

  const queryKey = queryParams.toString();
  const reports = useAsync(() => api.admin.reports(new URLSearchParams(queryKey)), [queryKey]);

  useEffect(() => {
    if (reports.error?.status === 401) onUnauthenticated();
  }, [reports.error, onUnauthenticated]);

  function updateParams(patch: Record<string, string | null>, resetPage = true) {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (resetPage) next.delete('page');
    setSearchParams(next);
  }

  function resetAllFilters() {
    setSearchInput('');
    setSearchParams(new URLSearchParams({ status: 'open', sort: 'urgent' }));
  }

  function openTicket(ticket: string) {
    const next = new URLSearchParams(searchParams);
    next.set('ticket', ticket);
    setSearchParams(next, { state: { jmDrawer: true } });
  }

  function closeTicket() {
    const state = location.state as { jmDrawer?: boolean } | null;
    if (state?.jmDrawer) {
      void navigate(-1);
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.delete('ticket');
    setSearchParams(next, { replace: true });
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
    { id: 'open', label: t('dept.filter.open'), count: counts ? openCount : undefined },
    {
      id: 'overdue',
      label: t('dept.filter.overdue'),
      count: counts ? counts.overdue : undefined,
      alert: Boolean(counts && counts.overdue > 0),
    },
    { id: 'reported', label: t('status.reported'), count: counts?.reported },
    { id: 'in_progress', label: t('status.in_progress'), count: counts?.in_progress },
    { id: 'resolved', label: t('status.resolved'), count: counts?.resolved },
    { id: 'confirmed', label: t('status.confirmed'), count: counts?.confirmed },
    { id: 'rejected', label: t('status.rejected'), count: counts?.rejected },
    { id: 'all', label: t('dept.filter.all'), count: counts ? allCount : undefined },
  ];

  const hasCustomFilter = Boolean(
    qParam ||
      (!officer.taluk_id && talukFilter) ||
      (!officer.ulb_id && ulbFilter) ||
      areaFilter !== 'all' ||
      categoryFilter ||
      assigneeFilter ||
      locationFilter ||
      statusFilter !== 'open' ||
      sortFilter !== 'urgent',
  );

  const tableLabelVars = {
    '--label-2': JSON.stringify(t('dept.table.issue')),
    '--label-3': JSON.stringify(t('dept.table.ward')),
    '--label-4': JSON.stringify(t('dept.table.location')),
    '--label-5': JSON.stringify(t('dept.table.assignee')),
    '--label-6': JSON.stringify(t('dept.table.status')),
    '--label-7': JSON.stringify(t('dept.table.reported')),
  } as CSSProperties;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('dept.title')}</h1>
          {reports.data && (
            <p className="mt-1 text-sm text-ink-soft">
              {formatNumber(reports.data.total)} {t('dept.table.caption').toLowerCase()}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 print-hide">
          <a href={api.admin.exportUrl(queryParams)} download className="btn btn-secondary btn-sm">
            <Download aria-hidden="true" className="size-4" />
            {t('dept.actions.exportCsv')}
          </a>
          <button type="button" onClick={() => window.print()} className="btn btn-secondary btn-sm">
            <Printer aria-hidden="true" className="size-4" />
            {t('dept.actions.print')}
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <search className="card-tint space-y-4 p-4 sm:p-5 print-hide">
        {/* Status Pill Bar */}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('dept.filter.status')}>
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => updateParams({ status: tab.id })}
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

        {/* Search + Cascading Filters */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <div className="relative sm:col-span-2">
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

          <select
            aria-label={t('dept.filter.taluk')}
            className="input min-h-10 text-sm"
            disabled={Boolean(officer.taluk_id)}
            value={talukFilter}
            onChange={(e) => updateParams({ taluk: e.target.value || null, ulb: null })}
          >
            {!officer.taluk_id && <option value="">{t('dept.filter.allTaluks')}</option>}
            {VIJAYAPURA_TALUKS.filter((tk) => !officer.taluk_id || tk.id === officer.taluk_id).map((tk) => (
              <option key={tk.id} value={tk.id}>
                {lang === 'kn' ? tk.name_kn : tk.name_en}
              </option>
            ))}
          </select>

          <select
            aria-label={t('dept.filter.ulb')}
            className="input min-h-10 text-sm"
            disabled={Boolean(officer.ulb_id)}
            value={ulbFilter}
            onChange={(e) =>
              updateParams({
                ulb: e.target.value || null,
                ...(e.target.value ? { area: 'urban' } : {}),
              })
            }
          >
            {!officer.ulb_id && <option value="">{t('dept.filter.allUlbs')}</option>}
            {availableUlbs
              .filter((u) => !officer.ulb_id || u.id === officer.ulb_id)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {lang === 'kn' ? u.name_kn : u.name_en}
                </option>
              ))}
          </select>

          <select
            aria-label={t('dept.filter.area')}
            className="input min-h-10 text-sm"
            value={areaFilter}
            onChange={(e) =>
              updateParams({
                area: e.target.value === 'all' ? null : e.target.value,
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
            aria-label={t('dept.filter.sort')}
            className="input min-h-10 text-sm"
            value={sortFilter}
            onChange={(e) => updateParams({ sort: e.target.value })}
          >
            <option value="urgent">{t('dept.filter.sortUrgent')}</option>
            <option value="newest">{t('dept.filter.sortNewest')}</option>
            <option value="oldest">{t('dept.filter.sortOldest')}</option>
          </select>
        </div>

        {/* Lineman filter + active chips + reset */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t('dept.filter.lineman')}
              className="input min-h-9 w-auto min-w-44 text-xs"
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

          {hasCustomFilter && (
            <button type="button" onClick={resetAllFilters} className="btn btn-secondary btn-sm">
              <RotateCcw aria-hidden="true" className="size-3.5" />
              {t('dept.filter.clearAll')}
            </button>
          )}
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
        <Notice tone="info" title={t('dept.empty')} />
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
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {reports.data.items.map((r) => {
                const loc = formatLocationLabel(r, lang);
                return (
                  <tr
                    key={r.ticket_id}
                    className={`transition-colors hover:bg-canvas ${r.overdue ? 'bg-alert-50/40' : ''}`}
                  >
                    <th scope="row" className="bg-inherit px-4 py-3.5 font-mono text-sm font-bold whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openTicket(r.ticket_id)}
                        className="text-brand-700 underline-offset-2 hover:text-brand-800 hover:underline"
                      >
                        {r.ticket_id}
                      </button>
                    </th>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-1">
                        <span className="flex items-center gap-1.5 font-medium text-ink">
                          <CategoryIcon category={r.category} className="size-4 shrink-0 text-brand-700" />
                          <span>{category(r.category)}</span>
                        </span>
                        <div>
                          <PriorityBadge priority={r.priority} />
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
                        <span className="font-medium text-ink">{r.assigned_name}</span>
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

      {selectedTicket && (
        <ReportDetailSheet
          key={selectedTicket}
          ticket={selectedTicket}
          linemen={linemen}
          onClose={closeTicket}
          onUpdated={reports.reload}
          onUnauthenticated={onUnauthenticated}
        />
      )}
    </div>
  );
}

void (null as unknown as TKey);
