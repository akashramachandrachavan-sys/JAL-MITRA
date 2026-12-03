import {
  ArrowRight,
  CircleCheck,
  Phone,
  RotateCcw,
  Search,
  TriangleAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { Category } from '../../../shared/types';
import {
  DISTRICT_TOTALS,
  formatLocationLabel,
  VIJAYAPURA_TALUKS,
} from '../../../shared/vijayapura';
import { CategoryIcon, Notice, Spinner } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api } from '../../lib/api';
import { telHref, useMeta, usePageTitle } from '../../lib/meta';
import { useAsync } from '../../lib/use-async';

export default function DistrictStatus() {
  const { t, lang, formatNumber } = useI18n();
  const { meta } = useMeta();
  const status = useAsync(() => api.status(), []);
  usePageTitle(t('statusPage.title'));

  const [query, setQuery] = useState('');
  const [onlyAlerts, setOnlyAlerts] = useState(false);

  const days = meta?.hotspot.days ?? 7;
  const alerts = status.data?.alerts ?? [];
  const talukStats = useMemo(
    () => new Map((status.data?.taluks ?? []).map((ts) => [ts.taluk_id, ts])),
    [status.data],
  );

  const filteredTaluks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return VIJAYAPURA_TALUKS.filter((tk) => {
      const st = talukStats.get(tk.id);
      if (onlyAlerts && (st?.alerts ?? 0) === 0) return false;
      if (!q) return true;
      const hay = [
        tk.name_en,
        tk.name_kn,
        ...tk.urban_bodies.flatMap((u) => [u.name_en, u.name_kn]),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, onlyAlerts, talukStats]);

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{t('statusPage.title')}</h1>
          <p className="mt-1.5 text-sm text-ink-soft sm:text-base">{t('statusPage.sub')}</p>
        </div>
        {status.data && (
          <dl className="flex items-center gap-6 text-sm">
            <div>
              <dt className="text-xs text-ink-faint">{t('home.stats.open')}</dt>
              <dd className="text-xl font-bold tabular-nums text-ink">{formatNumber(status.data.open_total)}</dd>
            </div>
            <div className="h-8 w-px bg-line" aria-hidden="true" />
            <div>
              <dt className="text-xs text-ink-faint">{t('home.stats.resolved')}</dt>
              <dd className="text-xl font-bold tabular-nums text-ok-700">
                {formatNumber(status.data.resolved_month)}
              </dd>
            </div>
          </dl>
        )}
      </div>

      {status.loading && !status.data && <Spinner label={t('common.loading')} />}

      {status.error && !status.data && (
        <Notice tone="warn" role="alert" title={t('home.loadError')}>
          <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={status.reload}>
            {t('common.retry')}
          </button>
        </Notice>
      )}

      {/* Active Contamination Hotspots */}
      {alerts.length > 0 && (
        <section className="space-y-4" aria-label={t('statusPage.title')}>
          <div className="grid gap-3 lg:grid-cols-2">
            {alerts.map((a) => {
              const loc = formatLocationLabel(a, lang);
              return (
                <Notice
                  key={a.location_key}
                  tone="alert"
                  role="alert"
                  title={t('home.alert.title', { location: `${loc.primary} (${loc.secondary})` })}
                >
                  <p>{t('home.alert.body', { count: a.recent, days })}</p>
                  {a.top_category && (
                    <p className="mt-2 flex items-center gap-2 font-medium text-alert-700">
                      <CategoryIcon category={a.top_category as Category} className="size-4" />
                      {t(`cat.${a.top_category}` as TKey)}
                    </p>
                  )}
                </Notice>
              );
            })}
          </div>
        </section>
      )}

      {status.data && alerts.length === 0 && (
        <Notice tone="ok" title={t('home.alert.none')}>
          {t('home.alert.noneBody', { days })}
        </Notice>
      )}

      {/* Taluk Directory + Emergency Contacts */}
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_20rem]">
        <section className="space-y-4" aria-labelledby="taluks-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="taluks-heading" className="text-lg font-bold text-ink">
              {t('home.taluks.title')}
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <label htmlFor="taluk-filter-input" className="sr-only">
                  {t('statusPage.searchPlaceholder')}
                </label>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-faint"
                />
                <input
                  id="taluk-filter-input"
                  type="search"
                  placeholder={t('statusPage.searchPlaceholder')}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="input min-h-9 w-52 ps-9 text-sm sm:w-60"
                />
              </div>

              <div className="inline-flex rounded-md border border-line bg-canvas p-0.5">
                <button
                  type="button"
                  aria-pressed={!onlyAlerts}
                  onClick={() => setOnlyAlerts(false)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                    !onlyAlerts ? 'bg-surface text-ink shadow-2xs' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {t('statusPage.filterAll')}
                </button>
                <button
                  type="button"
                  aria-pressed={onlyAlerts}
                  onClick={() => setOnlyAlerts(true)}
                  className={`rounded px-2.5 py-1 text-xs font-semibold transition-colors ${
                    onlyAlerts ? 'bg-surface text-alert-700 shadow-2xs' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {t('statusPage.filterAlerts')}
                </button>
              </div>

              {(query.trim() !== '' || onlyAlerts) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setOnlyAlerts(false);
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  <RotateCcw aria-hidden="true" className="size-3.5" />
                  {t('dept.filter.clearAll')}
                </button>
              )}
            </div>
          </div>

          {filteredTaluks.length === 0 ? (
            <Notice tone="info" title={t('statusPage.noMatch')} />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2" aria-live="polite">
              {filteredTaluks.map((tk) => {
                const st = talukStats.get(tk.id);
                const open = st?.open ?? 0;
                const hasAlert = (st?.alerts ?? 0) > 0;
                const ulbsSummary = tk.urban_bodies
                  .map((u) => `${lang === 'kn' ? u.name_kn : u.name_en} (${u.wards})`)
                  .join(' · ');

                return (
                  <li key={tk.id}>
                    <Link
                      to={`/report?taluk=${tk.id}`}
                      className="card group flex h-full flex-col justify-between gap-3 p-4 transition-colors duration-150 hover:border-brand-600"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-ink group-hover:text-brand-700">
                            {lang === 'kn' ? tk.name_kn : tk.name_en}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-ink-soft">{ulbsSummary}</p>
                        </div>
                        {hasAlert ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded border border-alert-200 bg-alert-50 px-2 py-0.5 text-xs font-semibold text-alert-700">
                            <TriangleAlert aria-hidden="true" className="size-3.5" />
                            {t('home.wards.alert')}
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded border border-ok-200 bg-ok-50 px-2 py-0.5 text-xs font-semibold text-ok-700">
                            <CircleCheck aria-hidden="true" className="size-3.5" />
                            {t('home.wards.normal')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between border-t border-line pt-2.5 text-xs text-ink-faint">
                        <span className="tabular-nums">
                          {formatNumber(tk.villages.length)} {lang === 'kn' ? 'ಗ್ರಾಮಗಳು' : 'villages'} ·{' '}
                          <strong className="font-semibold text-ink">{t('home.wards.open', { n: formatNumber(open) })}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                          {t('nav.report')}
                          <ArrowRight aria-hidden="true" className="size-3.5" />
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Quiet Helpline Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24">
          {meta && (
            <section className="card-tint p-5">
              <h2 className="text-sm font-bold text-ink">{t('home.contacts.title')}</h2>
              <ul className="mt-3 divide-y divide-line text-sm">
                {(
                  [
                    ['home.contacts.lineman', meta.contacts.lineman],
                    ['home.contacts.pdo', meta.contacts.pdo],
                  ] as const
                ).map(([label, phone]) => (
                  <li key={label} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-xs text-ink-soft">{t(label)}</p>
                      <p className="font-semibold tabular-nums text-ink">{phone}</p>
                    </div>
                    <a
                      href={telHref(phone)}
                      className="btn btn-secondary btn-sm bg-surface"
                      aria-label={`${t('common.call')}: ${t(label)}`}
                    >
                      <Phone aria-hidden="true" className="size-4 text-brand-700" />
                      {t('common.call')}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="card p-5 text-xs leading-relaxed text-ink-soft">
            <p className="font-semibold text-ink">{t('home.stats.coverage')}</p>
            <p className="mt-1">
              {t('home.stats.coverageSub', {
                wards: DISTRICT_TOTALS.urbanWards,
                villages: DISTRICT_TOTALS.villages,
              })}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
