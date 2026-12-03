import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  HardHat,
  Inbox,
  RotateCcw,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { CATEGORIES } from '../../../shared/types';
import { formatLocationLabel, getTaluk, VIJAYAPURA_TALUKS } from '../../../shared/vijayapura';
import { CategoryIcon, Notice, Spinner } from '../../components/ui';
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
  const overview = useAsync(() => api.admin.overview(selectedTaluk || undefined), [officer.email, selectedTaluk]);

  useEffect(() => {
    if (overview.error?.status === 401) onUnauthenticated();
  }, [overview.error, onUnauthenticated]);

  const data = overview.data;
  const maxCatCount = data ? Math.max(1, ...CATEGORIES.map((c) => data.by_category[c] ?? 0)) : 1;
  const talukQuery = selectedTaluk ? `&taluk=${encodeURIComponent(selectedTaluk)}` : '';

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

          {selectedTaluk && (
            <button
              type="button"
              onClick={() => setSelectedTaluk('')}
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

          {/* 5 Calm Operational KPI Cards */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Link
              to={`/department/queue?status=open${talukQuery}`}
              className="card p-5 transition-colors hover:border-brand-600"
            >
              <div className="flex items-center justify-between text-ink-soft">
                <span className="text-xs font-semibold uppercase tracking-wide">{t('dept.overview.kpi.open')}</span>
                <span className="flex size-8 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                  <Inbox aria-hidden="true" className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ink">{formatNumber(data.open_total)}</p>
            </Link>

            <Link
              to={`/department/queue?status=overdue${talukQuery}`}
              className={`card p-5 transition-colors ${
                data.overdue_total > 0 ? 'border-alert-200 hover:border-alert-700' : 'hover:border-brand-600'
              }`}
            >
              <div className="flex items-center justify-between text-ink-soft">
                <span className="text-xs font-semibold uppercase tracking-wide">{t('dept.overview.kpi.overdue')}</span>
                <span
                  className={`flex size-8 items-center justify-center rounded-md ${
                    data.overdue_total > 0 ? 'bg-alert-50 text-alert-700' : 'bg-canvas text-ink-soft'
                  }`}
                >
                  <Clock aria-hidden="true" className="size-4" />
                </span>
              </div>
              <p
                className={`mt-2 text-3xl font-bold tabular-nums ${
                  data.overdue_total > 0 ? 'text-alert-700' : 'text-ink'
                }`}
              >
                {formatNumber(data.overdue_total)}
              </p>
            </Link>

            <Link
              to={`/department/queue?status=open&sort=urgent${talukQuery}`}
              className={`card p-5 transition-colors ${
                data.critical_open > 0 ? 'border-warn-200 hover:border-warn-700' : 'hover:border-brand-600'
              }`}
            >
              <div className="flex items-center justify-between text-ink-soft">
                <span className="text-xs font-semibold uppercase tracking-wide">{t('dept.overview.kpi.critical')}</span>
                <span
                  className={`flex size-8 items-center justify-center rounded-md ${
                    data.critical_open > 0 ? 'bg-warn-50 text-warn-700' : 'bg-canvas text-ink-soft'
                  }`}
                >
                  <ShieldAlert aria-hidden="true" className="size-4" />
                </span>
              </div>
              <p
                className={`mt-2 text-3xl font-bold tabular-nums ${
                  data.critical_open > 0 ? 'text-warn-700' : 'text-ink'
                }`}
              >
                {formatNumber(data.critical_open)}
              </p>
            </Link>

            <Link
              to={`/department/queue?status=resolved${talukQuery}`}
              className="card p-5 transition-colors hover:border-brand-600"
            >
              <div className="flex items-center justify-between text-ink-soft">
                <span className="text-xs font-semibold uppercase tracking-wide">{t('dept.overview.kpi.resolved')}</span>
                <span className="flex size-8 items-center justify-center rounded-md bg-ok-50 text-ok-700">
                  <CheckCircle2 aria-hidden="true" className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ok-700">
                {formatNumber(data.resolved_month)}
              </p>
            </Link>

            <div className="card p-5">
              <div className="flex items-center justify-between text-ink-soft">
                <span className="text-xs font-semibold uppercase tracking-wide">{t('dept.overview.kpi.avgHours')}</span>
                <span className="flex size-8 items-center justify-center rounded-md bg-brand-50 text-brand-700">
                  <Timer aria-hidden="true" className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                {data.avg_resolution_hours !== null ? `${data.avg_resolution_hours}h` : '—'}
              </p>
            </div>
          </section>

          {/* Hotspots + Category Breakdown (Public Advisories section removed per requirement) */}
          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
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
                <ul className="mt-4 space-y-3">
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

            <section className="card p-5 sm:p-6">
              <h2 className="text-base font-bold text-ink">{t('dept.overview.categoryTitle')}</h2>
              <ul className="mt-4 space-y-3.5">
                {CATEGORIES.map((cat) => {
                  const count = data.by_category[cat] ?? 0;
                  const pct = Math.round((count / maxCatCount) * 100);
                  return (
                    <li key={cat}>
                      <Link
                        to={`/department/queue?category=${encodeURIComponent(cat)}&status=open${talukQuery}`}
                        className="group block -mx-1.5 rounded-md p-1.5 transition-colors hover:bg-canvas"
                      >
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span className="flex items-center gap-2 font-medium text-ink group-hover:text-brand-700">
                            <CategoryIcon category={cat} className="size-4 text-brand-700" />
                            {category(cat)}
                          </span>
                          <span className="font-mono text-xs font-bold tabular-nums text-ink">
                            {formatNumber(count)}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-brand-50">
                          <div
                            className="h-full rounded-full bg-brand-700 transition-[width] duration-200"
                            style={{ width: `${count > 0 ? Math.max(6, pct) : 0}%` }}
                          />
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          {/* Taluk-wise Workload & SLA Table */}
          <section className="card overflow-hidden">
            <div className="border-b border-line bg-canvas px-5 py-3.5">
              <h2 className="text-base font-bold text-ink">{t('dept.overview.talukTableTitle')}</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-surface text-xs font-semibold uppercase tracking-wide text-ink-soft">
                  <tr>
                    <th className="px-5 py-3">{t('dept.overview.colTaluk')}</th>
                    <th className="px-4 py-3 text-right">{t('dept.overview.colOpen')}</th>
                    <th className="px-4 py-3 text-right">{t('dept.overview.colOverdue')}</th>
                    <th className="px-4 py-3 text-right">{t('dept.overview.colResolved')}</th>
                    <th className="px-4 py-3 text-right">{t('dept.overview.colAlerts')}</th>
                    <th className="px-5 py-3 text-right">{t('dept.overview.colLinemen')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.by_taluk.map((row) => {
                    const tk = getTaluk(row.taluk_id);
                    const name = tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : row.taluk_id;
                    return (
                      <tr key={row.taluk_id} className="transition-colors hover:bg-canvas">
                        <td className="px-5 py-3 font-semibold text-ink">
                          <Link
                            to={`/department/queue?taluk=${encodeURIComponent(row.taluk_id)}&status=all`}
                            className="hover:text-brand-700 hover:underline"
                          >
                            {name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                          {formatNumber(row.open)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {row.overdue > 0 ? (
                            <span className="rounded bg-alert-50 px-1.5 py-0.5 font-bold text-alert-700">
                              {formatNumber(row.overdue)}
                            </span>
                          ) : (
                            <span className="text-ink-faint">0</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-ok-700">
                          {formatNumber(row.resolved_month)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {row.alerts > 0 ? (
                            <span className="rounded border border-alert-200 bg-alert-50 px-1.5 py-0.5 text-xs font-semibold text-alert-700">
                              {formatNumber(row.alerts)}
                            </span>
                          ) : (
                            <span className="text-ink-faint">0</span>
                          )}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-ink-soft">
                          <Link
                            to={`/department/field-workers?taluk=${encodeURIComponent(row.taluk_id)}`}
                            className="text-brand-700 hover:underline"
                          >
                            {formatNumber(row.linemen)}
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

void (null as unknown as TKey);
