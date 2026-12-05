import { RotateCcw } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { CATEGORIES, type Category, type Status } from '../../../shared/types';
import { DEPARTMENT_CATALOG, DEPARTMENTS, type DepartmentId } from '../../../shared/departments';
import { VIJAYAPURA_TALUKS } from '../../../shared/vijayapura';
import { Notice, Spinner } from '../../components/ui';
import { useI18n } from '../../i18n';
import { api } from '../../lib/api';
import { usePageTitle } from '../../lib/meta';
import { useAsync } from '../../lib/use-async';
import { useDepartmentContext } from './DepartmentLayout';
import { ReportDetailSheet } from './ReportDetailSheet';
import { ReportMap } from './ReportMap';

type MapStatus = Status | 'open' | 'overdue' | 'all';

export default function DepartmentMapView() {
  const { t, lang, category, formatNumber } = useI18n();
  const { officer, linemen, reloadLinemen, onUnauthenticated } = useDepartmentContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  usePageTitle(t('dept.map.title'));

  const talukFilter = searchParams.get('taluk') ?? '';
  const catParam = searchParams.get('category') ?? '';
  const categoryFilter: Category | '' = (CATEGORIES as readonly string[]).includes(catParam)
    ? (catParam as Category)
    : '';
  const deptParam = searchParams.get('department') ?? '';
  const deptFilter: DepartmentId | '' = (DEPARTMENTS as readonly string[]).includes(deptParam)
    ? (deptParam as DepartmentId)
    : '';
  const statusParam = searchParams.get('status') ?? 'open';
  const statusFilter: MapStatus =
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
  const selectedTicket = searchParams.get('ticket');

  const queryKey = useMemo(() => {
    const p = new URLSearchParams();
    p.set('status', statusFilter);
    p.set('page', '1');
    p.set('page_size', '250');
    if (talukFilter) p.set('taluk', talukFilter);
    if (categoryFilter) p.set('category', categoryFilter);
    if (deptFilter) p.set('department', deptFilter);
    return p.toString();
  }, [statusFilter, talukFilter, categoryFilter, deptFilter]);

  const reports = useAsync(() => api.admin.reports(new URLSearchParams(queryKey)), [queryKey]);

  useEffect(() => {
    if (reports.error?.status === 401) onUnauthenticated();
  }, [reports.error, onUnauthenticated]);

  function updateParam(key: string, val: string) {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    setSearchParams(next);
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t('dept.map.title')}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t('dept.map.sub')}</p>
      </div>

      {/* Filter & Legend Strip */}
      <div className="card-tint flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap gap-2.5">
          <select
            aria-label={t('dept.filter.taluk')}
            className="input min-h-10 w-auto min-w-44 text-sm"
            value={talukFilter}
            onChange={(e) => updateParam('taluk', e.target.value)}
          >
            <option value="">{t('dept.filter.allTaluks')}</option>
            {VIJAYAPURA_TALUKS.map((tk) => (
              <option key={tk.id} value={tk.id}>
                {lang === 'kn' ? tk.name_kn : tk.name_en}
              </option>
            ))}
          </select>

          <select
            aria-label={t('dept.filter.category')}
            className="input min-h-10 w-auto min-w-44 text-sm"
            value={categoryFilter}
            onChange={(e) => updateParam('category', e.target.value)}
          >
            <option value="">{t('dept.filter.allCategories')}</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {category(c)}
              </option>
            ))}
          </select>

          {!officer.department && (
            <select
              aria-label={t('dept.filter.department')}
              className="input min-h-10 w-auto min-w-44 text-sm"
              value={deptFilter}
              onChange={(e) => updateParam('department', e.target.value)}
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
            aria-label={t('dept.filter.status')}
            className="input min-h-10 w-auto min-w-40 text-sm"
            value={statusFilter}
            onChange={(e) => updateParam('status', e.target.value)}
          >
            <option value="open">{t('dept.filter.open')}</option>
            <option value="overdue">{t('dept.filter.overdue')}</option>
            <option value="reported">{t('status.reported')}</option>
            <option value="in_progress">{t('status.in_progress')}</option>
            <option value="resolved">{t('status.resolved')}</option>
            <option value="all">{t('dept.filter.all')}</option>
          </select>

          {(talukFilter || categoryFilter || deptFilter || statusFilter !== 'open') && (
            <button
              type="button"
              onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
              className="btn btn-secondary btn-sm bg-surface"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              {t('dept.filter.clearAll')}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <span className="jm-marker scale-75" data-status="reported" data-approx="false" />
            {t('dept.map.legendExact')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="jm-marker scale-75" data-status="in_progress" data-approx="true" />
            {t('dept.map.legendApprox')}
          </span>
        </div>
      </div>

      {reports.loading && !reports.data && <Spinner label={t('common.loading')} />}

      {reports.error && !reports.data && (
        <Notice tone="alert" role="alert" title={t('dept.loadError')}>
          <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={reports.reload}>
            {t('common.retry')}
          </button>
        </Notice>
      )}

      {reports.data && (
        <>
          <p className="text-xs font-medium text-ink-faint">
            {t('dept.map.showing', {
              shown: formatNumber(reports.data.items.length),
              total: formatNumber(reports.data.total),
            })}
          </p>
          <ReportMap
            reports={reports.data.items}
            selectedTalukId={talukFilter || undefined}
            heightClass="h-[36rem]"
            onSelectTicket={openTicket}
          />
        </>
      )}

      {selectedTicket && (
        <ReportDetailSheet
          key={selectedTicket}
          ticket={selectedTicket}
          linemen={linemen}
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
