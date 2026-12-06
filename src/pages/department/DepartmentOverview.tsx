import {
  AlertTriangle,
  ArrowRight,
  HardHat,
  RotateCcw,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { DEPARTMENT_CATALOG, DEPARTMENTS, type DepartmentId } from '../../../shared/departments';
import { formatLocationLabel, VIJAYAPURA_TALUKS } from '../../../shared/vijayapura';
import {
  DepartmentIcon,
  KpiCriticalPulseIcon,
  KpiOverdueAlertIcon,
  KpiPendingClockIcon,
  KpiResolvedCheckIcon,
} from '../../components/DepartmentIcons';
import { Notice, Spinner } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api } from '../../lib/api';
import { useMeta, usePageTitle } from '../../lib/meta';
import { useAsync } from '../../lib/use-async';
import { useDepartmentContext } from './DepartmentLayout';

export default function DepartmentOverview() {
  const { t, lang, category, formatNumber } = useI18n();
  const { meta } = useMeta();
  const { officer, onUnauthenticated } = useDepartmentContext();
  usePageTitle(t('dept.nav.overview'));

  const [selectedTaluk, setSelectedTaluk] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const overview = useAsync(
    () => api.admin.overview(selectedTaluk || undefined, selectedDept || undefined),
    [officer.email, selectedTaluk, selectedDept],
  );

  useEffect(() => {
    if (overview.error?.status === 401) onUnauthenticated();
  }, [overview.error, onUnauthenticated]);

  const data = overview.data;
  const talukQuery = selectedTaluk ? `&taluk=${encodeURIComponent(selectedTaluk)}` : '';
  const deptQuery = selectedDept ? `&department=${encodeURIComponent(selectedDept)}` : '';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('dept.overview.title')}</h1>
          <p className="mt-1 text-sm text-ink-soft">{t('dept.overview.sub')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={t('dept.filter.taluk')}
            value={selectedTaluk}
            onChange={(e) => setSelectedTaluk(e.target.value)}
            className="input min-h-10 w-auto min-w-44 text-sm"
          >
            <option value="">{t('dept.filter.allTaluks')}</option>
            {VIJAYAPURA_TALUKS.map((tk) => (
              <option key={tk.id} value={tk.id}>
                {lang === 'kn' ? tk.name_kn : tk.name_en}
              </option>
            ))}
          </select>

          {!officer.department && (
            <select
              aria-label={t('dept.filter.department')}
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="input min-h-10 w-auto min-w-44 text-sm"
            >
              <option value="">{t('dept.filter.allDepts')}</option>
              {DEPARTMENTS.map((deptId) => (
                <option key={deptId} value={deptId}>
                  {lang === 'kn' ? DEPARTMENT_CATALOG[deptId].short_kn : DEPARTMENT_CATALOG[deptId].short_en}
                </option>
              ))}
            </select>
          )}

          {(selectedTaluk || selectedDept) && (
            <button
              type="button"
              onClick={() => {
                setSelectedTaluk('');
                setSelectedDept('');
              }}
              className="btn btn-secondary btn-sm"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              {t('dept.filter.clearAll')}
            </button>
          )}

          <Link
            to={selectedTaluk ? `/department/field-workers?taluk=${encodeURIComponent(selectedTaluk)}` : '/department/field-workers'}
            className="btn btn-secondary btn-sm"
          >
            <HardHat aria-hidden="true" className="size-4 text-brand-700" />
            {t('dept.nav.staff')}
          </Link>

          <Link
            to={selectedTaluk ? `/department/queue?taluk=${encodeURIComponent(selectedTaluk)}` : '/department/queue'}
            className="btn btn-primary btn-sm"
          >
            {t('dept.nav.queue')}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>

      {overview.loading && !data && <Spinner label={t('common.loading')} />}

      {overview.error && !data && (
        <Notice tone="alert" role="alert" title={t('dept.loadError')}>
          <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={overview.reload}>
            {t('common.retry')}
          </button>
        </Notice>
      )}

      {data && (
        <>
          {/* Live 4-Stage End-to-End Resolution Pipeline */}
          <section className="card-tint p-5" aria-labelledby="pipeline-heading">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="pipeline-heading" className="text-xs font-bold uppercase tracking-wider text-brand-700">
                {t('dept.pipeline.title')}
              </h2>
              <span className="text-xs font-medium text-ink-soft">
                {t('dept.overview.kpi.avgHours')}:{' '}
                <strong className="font-mono font-bold tabular-nums text-ink">
                  {data.avg_resolution_hours !== null ? `${data.avg_resolution_hours}h` : '—'}
                </strong>
              </span>
            </div>

            <ol className="mt-3.5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <li>
                <Link
                  to={`/department/queue?status=reported${talukQuery}`}
                  className="card group flex h-full items-center justify-between gap-3 p-4 transition-colors hover:border-brand-600"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-alert-700">{t('dept.pipeline.s1')}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">{t('dept.pipeline.s1Sub')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold tabular-nums text-ink">
                      {formatNumber(data.by_status.reported ?? 0)}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700"
                    />
                  </div>
                </Link>
              </li>

              <li>
                <Link
                  to={selectedTaluk ? `/department/field-workers?taluk=${encodeURIComponent(selectedTaluk)}` : '/department/field-workers'}
                  className="card group flex h-full items-center justify-between gap-3 p-4 transition-colors hover:border-brand-600"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-warn-700">{t('dept.pipeline.s2')}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">{t('dept.pipeline.s2Sub')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold tabular-nums text-ink">
                      {formatNumber(data.by_status.in_progress ?? 0)}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700"
                    />
                  </div>
                </Link>
              </li>

              <li>
                <Link
                  to={`/department/queue?status=resolved${talukQuery}`}
                  className="card group flex h-full items-center justify-between gap-3 p-4 transition-colors hover:border-brand-600"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-brand-700">{t('dept.pipeline.s3')}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">{t('dept.pipeline.s3Sub')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold tabular-nums text-ink">
                      {formatNumber(data.by_status.resolved ?? 0)}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700"
                    />
                  </div>
                </Link>
              </li>

              <li>
                <Link
                  to={`/department/queue?status=confirmed${talukQuery}`}
                  className="card group flex h-full items-center justify-between gap-3 p-4 transition-colors hover:border-brand-600"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ok-700">{t('dept.pipeline.s4')}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">{t('dept.pipeline.s4Sub')}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-bold tabular-nums text-ok-700">
                      {formatNumber(data.by_status.confirmed ?? 0)}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700"
                    />
                  </div>
                </Link>
              </li>
            </ol>
          </section>

          {/* 4 Soft-Washed Operational KPI Cards */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              to={`/department/queue?status=open${talukQuery}${deptQuery}`}
              className="group rounded-xl border border-[#fde68a]/80 bg-gradient-to-br from-[#fffbeb] via-[#fffdf6] to-white p-5 shadow-2xs transition-all hover:border-[#f59e0b] hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#475569]">{t('dept.overview.kpi.open')}</p>
                  <p className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#0f172a]">
                    {formatNumber(data.open_total)}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-[#d97706]">
                    {formatNumber(data.by_status.reported ?? 0)} {t('status.reported').toLowerCase()} ·{' '}
                    {formatNumber(data.by_status.in_progress ?? 0)} {t('status.in_progress').toLowerCase()}
                  </p>
                </div>
                <KpiPendingClockIcon className="size-8 shrink-0 transition-transform duration-150 group-hover:scale-105" />
              </div>
            </Link>

            <Link
              to={`/department/queue?status=resolved${talukQuery}${deptQuery}`}
              className="group rounded-xl border border-[#a7f3d0]/80 bg-gradient-to-br from-[#ecfdf5] via-[#f6fef9] to-white p-5 shadow-2xs transition-all hover:border-[#10b981] hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#475569]">{t('dept.overview.kpi.resolved')}</p>
                  <p className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#0f172a]">
                    {formatNumber(data.resolved_month)}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-[#059669]">
                    {formatNumber(data.by_status.confirmed ?? 0)} {t('status.confirmed').toLowerCase()}
                  </p>
                </div>
                <KpiResolvedCheckIcon className="size-8 shrink-0 transition-transform duration-150 group-hover:scale-105" />
              </div>
            </Link>

            <Link
              to={`/department/queue?status=overdue${talukQuery}${deptQuery}`}
              className="group rounded-xl border border-[#fecaca]/80 bg-gradient-to-br from-[#fef2f2] via-[#fff8f8] to-white p-5 shadow-2xs transition-all hover:border-[#ef4444] hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#475569]">{t('dept.overview.kpi.overdue')}</p>
                  <p className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#0f172a]">
                    {formatNumber(data.overdue_total)}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-[#dc2626]">
                    {data.overdue_total > 0
                      ? lang === 'kn'
                        ? 'SLA ಗಡುವು ಮೀರಿದೆ'
                        : 'Past target SLA window'
                      : lang === 'kn'
                        ? 'ಎಲ್ಲವೂ SLA ಒಳಗಿದೆ'
                        : 'All tickets within SLA'}
                  </p>
                </div>
                <KpiOverdueAlertIcon className="size-8 shrink-0 transition-transform duration-150 group-hover:scale-105" />
              </div>
            </Link>

            <Link
              to={`/department/queue?status=open&sort=urgent${talukQuery}${deptQuery}`}
              className="group rounded-xl border border-[#fed7aa]/80 bg-gradient-to-br from-[#fff7ed] via-[#fffbf6] to-white p-5 shadow-2xs transition-all hover:border-[#ea580c] hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#475569]">{t('dept.overview.kpi.critical')}</p>
                  <p className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#0f172a]">
                    {formatNumber(data.critical_open)}
                  </p>
                  <p className="mt-1.5 text-xs font-medium text-[#c2410c]">
                    {data.critical_open > 0
                      ? lang === 'kn'
                        ? '12 ಗಂ. ತುರ್ತು SLA ಸಕ್ರಿಯ'
                        : '12h priority SLA active'
                      : lang === 'kn'
                        ? 'ತುರ್ತು ಬಾಕಿ ಇಲ್ಲ'
                        : 'No critical backlog'}
                  </p>
                </div>
                <KpiCriticalPulseIcon className="size-8 shrink-0 transition-transform duration-150 group-hover:scale-105" />
              </div>
            </Link>
          </section>

          {/* Department-Wise Workload Across Vijayapura's 4 Wings */}
          {data.by_department && (
            <section className="space-y-3" aria-labelledby="by-dept-heading">
              <div>
                <h2 id="by-dept-heading" className="text-base font-bold text-ink">
                  {t('dept.overview.byDeptTitle')}
                </h2>
                <p className="text-xs text-ink-soft">{t('dept.overview.byDeptSub')}</p>
              </div>
              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                {data.by_department.map((row) => {
                  const deptId = row.department as DepartmentId;
                  const info = DEPARTMENT_CATALOG[deptId];
                  const theme =
                    deptId === 'ulb_water'
                      ? {
                        card: 'border-[#bfdbfe]/80 bg-gradient-to-br from-[#eff6ff] via-[#f7faff] to-white hover:border-[#2563eb]',
                        icon: 'text-[#2563eb]',
                        meta: 'text-[#1d4ed8]',
                      }
                      : deptId === 'rdwsd_gp'
                        ? {
                          card: 'border-[#a7f3d0]/80 bg-gradient-to-br from-[#ecfdf5] via-[#f6fef9] to-white hover:border-[#059669]',
                          icon: 'text-[#059669]',
                          meta: 'text-[#047857]',
                        }
                        : deptId === 'water_lab'
                          ? {
                            card: 'border-[#fde68a]/80 bg-gradient-to-br from-[#fffbeb] via-[#fffdf6] to-white hover:border-[#d97706]',
                            icon: 'text-[#d97706]',
                            meta: 'text-[#b45309]',
                          }
                          : {
                            card: 'border-[#fecaca]/80 bg-gradient-to-br from-[#fef2f2] via-[#fff8f8] to-white hover:border-[#dc2626]',
                            icon: 'text-[#dc2626]',
                            meta: 'text-[#b91c1c]',
                          };
                  return (
                    <Link
                      key={row.department}
                      to={`/department/queue?department=${encodeURIComponent(row.department)}&status=open${talukQuery}`}
                      className={`group flex flex-col justify-between gap-3.5 rounded-xl border p-5 shadow-2xs transition-all hover:shadow-sm ${theme.card}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#0f172a]">
                            {lang === 'kn' ? info.short_kn : info.short_en}
                          </p>
                          <p className="mt-0.5 text-xs text-[#64748b]">
                            {lang === 'kn' ? info.agency_kn : info.agency_en}
                          </p>
                        </div>
                        <DepartmentIcon
                          department={deptId}
                          className={`size-7 shrink-0 transition-transform duration-150 group-hover:scale-105 ${theme.icon}`}
                        />
                      </div>

                      <div className="flex items-baseline justify-between gap-2 pt-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-[26px] leading-none font-bold tracking-tight tabular-nums text-[#0f172a]">
                            {formatNumber(row.open)}
                          </span>
                          <span className="text-xs font-medium text-[#64748b]">
                            {t('dept.overview.colOpen').toLowerCase()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs font-medium">
                          {row.overdue > 0 && (
                            <span className="text-[#dc2626]">
                              {formatNumber(row.overdue)} {t('dept.filter.overdue').toLowerCase()}
                            </span>
                          )}
                          {row.handoffs_waiting > 0 && (
                            <span className={theme.meta}>
                              {t('dept.overview.handoffsWaiting', { n: formatNumber(row.handoffs_waiting) })}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* Active Contamination Hotspots */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                <AlertTriangle aria-hidden="true" className="size-4 text-alert-700" />
                {t('dept.overview.hotspotsTitle')}
              </h2>
              <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-brand-700">
                {formatNumber(data.alerts.length)}
              </span>
            </div>

            {data.alerts.length === 0 ? (
              <p className="mt-3 text-sm text-ink-soft">{t('dept.overview.noHotspots')}</p>
            ) : (
              <ul className="mt-4 grid gap-3 lg:grid-cols-2">
                {data.alerts.map((alert) => {
                  const loc = formatLocationLabel(alert, lang);
                  return (
                    <li
                      key={alert.location_key}
                      className="rounded-lg border border-alert-200 bg-alert-50 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-alert-700">
                            {loc.primary} · {loc.secondary}
                          </p>
                          <p className="mt-0.5 text-xs text-ink-soft">
                            {t('dept.alerts.row', {
                              location: loc.primary,
                              count: alert.recent,
                              days: meta?.hotspot.days ?? 7,
                            })}
                            {alert.top_category ? ` · ${category(alert.top_category)}` : ''}
                          </p>
                        </div>
                        <Link
                          to={`/department/queue?location=${encodeURIComponent(alert.location_key)}&status=open`}
                          className="btn btn-secondary btn-sm bg-surface"
                        >
                          {t('dept.overview.inspectQueue')}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}

void (null as unknown as TKey);
