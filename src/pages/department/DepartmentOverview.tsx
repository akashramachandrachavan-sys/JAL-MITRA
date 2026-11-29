import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Inbox,
  Megaphone,
  ShieldAlert,
  Timer,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { CATEGORIES } from '../../../shared/types';
import { formatLocationLabel, getTaluk } from '../../../shared/vijayapura';
import { AdvisoryBanner, CategoryIcon, Notice, Spinner } from '../../components/ui';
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

  const overview = useAsync(() => api.admin.overview(), [officer.email]);

  useEffect(() => {
    if (overview.error?.status === 401) onUnauthenticated();
  }, [overview.error, onUnauthenticated]);

  const data = overview.data;
  const maxCatCount = data
    ? Math.max(1, ...CATEGORIES.map((c) => data.by_category[c] ?? 0))
    : 1;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">{t('dept.overview.title')}</h1>
          <p className="mt-1 text-sm text-ink-soft">{t('dept.overview.sub')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/department/queue?status=overdue" className="btn btn-secondary btn-sm">
            {t('dept.filter.overdue')}
          </Link>
          <Link to="/department/queue" className="btn btn-primary btn-sm">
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
          {/* 5 Operational KPI Cards */}
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Link
              to="/department/queue?status=open"
              className="card-tint p-5 transition-colors hover:border-brand-600"
            >
              <div className="flex items-center justify-between text-ink-soft">
                <span className="text-xs font-semibold uppercase tracking-wide">{t('dept.overview.kpi.open')}</span>
                <Inbox aria-hidden="true" className="size-4 text-brand-700" />
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ink">{formatNumber(data.open_total)}</p>
            </Link>

            <Link
              to="/department/queue?status=overdue"
              className={`rounded-lg border p-5 transition-colors ${
                data.overdue_total > 0
                  ? 'border-alert-200 bg-alert-50 hover:border-alert-700'
                  : 'border-line bg-canvas hover:border-brand-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-semibold uppercase tracking-wide ${
                    data.overdue_total > 0 ? 'text-alert-700' : 'text-ink-soft'
                  }`}
                >
                  {t('dept.overview.kpi.overdue')}
                </span>
                <Clock
                  aria-hidden="true"
                  className={`size-4 ${data.overdue_total > 0 ? 'text-alert-700' : 'text-brand-700'}`}
                />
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
              to="/department/queue?status=open&sort=urgent"
              className={`rounded-lg border p-5 transition-colors ${
                data.critical_open > 0
                  ? 'border-warn-200 bg-warn-50 hover:border-warn-700'
                  : 'border-line bg-canvas hover:border-brand-600'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-semibold uppercase tracking-wide ${
                    data.critical_open > 0 ? 'text-warn-700' : 'text-ink-soft'
                  }`}
                >
                  {t('dept.overview.kpi.critical')}
                </span>
                <ShieldAlert
                  aria-hidden="true"
                  className={`size-4 ${data.critical_open > 0 ? 'text-warn-700' : 'text-brand-700'}`}
                />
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
              to="/department/queue?status=resolved"
              className="rounded-lg border border-ok-200 bg-ok-50 p-5 transition-colors hover:border-ok-700"
            >
              <div className="flex items-center justify-between text-ok-700">
                <span className="text-xs font-semibold uppercase tracking-wide">{t('dept.overview.kpi.resolved')}</span>
                <CheckCircle2 aria-hidden="true" className="size-4" />
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ok-700">
                {formatNumber(data.resolved_month)}
              </p>
            </Link>

            <div className="card-tint p-5">
              <div className="flex items-center justify-between text-ink-soft">
                <span className="text-xs font-semibold uppercase tracking-wide">{t('dept.overview.kpi.avgHours')}</span>
                <Timer aria-hidden="true" className="size-4 text-brand-700" />
              </div>
              <p className="mt-2 text-3xl font-bold tabular-nums text-ink">
                {data.avg_resolution_hours !== null ? `${data.avg_resolution_hours}h` : '—'}
              </p>
            </div>
          </section>

          {/* Hotspots + Advisories + Category Mix */}
          <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-6">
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
                            <div className="flex flex-wrap gap-2">
                              <Link
                                to={`/department/queue?location=${encodeURIComponent(alert.location_key)}&status=open`}
                                className="btn btn-secondary btn-sm"
                              >
                                {t('dept.overview.inspectQueue')}
                              </Link>
                              <Link
                                to={`/department/advisories?taluk=${encodeURIComponent(alert.taluk_id)}&location=${encodeURIComponent(alert.location_key)}`}
                                className="btn btn-primary btn-sm"
                              >
                                {t('dept.overview.publishAdvisory')}
                              </Link>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Active Official Advisories */}
              <section className="card p-5 sm:p-6">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                    <Megaphone aria-hidden="true" className="size-4 text-brand-700" />
                    {t('dept.overview.advisoriesTitle')}
                  </h2>
                  <Link
                    to="/department/advisories"
                    className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                  >
                    {t('dept.overview.manageAdvisories')} →
                  </Link>
                </div>

                {data.active_advisories.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-soft">{t('dept.overview.noAdvisories')}</p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {data.active_advisories.map((adv) => (
                      <AdvisoryBanner key={adv.id} advisory={adv} compact />
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Category Breakdown */}
            <section className="card p-5 sm:p-6">
              <h2 className="text-base font-bold text-ink">{t('dept.overview.categoryTitle')}</h2>
              <ul className="mt-4 space-y-3.5">
                {CATEGORIES.map((cat) => {
                  const count = data.by_category[cat] ?? 0;
                  const pct = Math.round((count / maxCatCount) * 100);
                  return (
                    <li key={cat}>
                      <Link
                        to={`/department/queue?category=${encodeURIComponent(cat)}&status=open`}
                        className="group block rounded-md p-1.5 -mx-1.5 transition-colors hover:bg-canvas"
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
                            className="h-full rounded-full bg-brand-700 transition-all"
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
                            to={`/department/queue?taluk=${encodeURIComponent(row.taluk_id)}&status=open`}
                            className="hover:text-brand-700 hover:underline"
                          >
                            {name}
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">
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
                          {formatNumber(row.linemen)}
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

// Keep unused TKey import avoided if needed
void (null as unknown as TKey);
