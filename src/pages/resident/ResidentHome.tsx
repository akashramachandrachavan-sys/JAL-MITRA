import { ArrowRight, CircleCheck, ClipboardList, Phone, PlusCircle, ShieldCheck, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import type { Category } from '../../../shared/types';
import {
  DISTRICT_TOTALS,
  formatLocationLabel,
  VIJAYAPURA_TALUKS,
} from '../../../shared/vijayapura';
import { AdvisoryBanner, CategoryIcon, Notice, Spinner } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api } from '../../lib/api';
import { telHref, useMeta, usePageTitle } from '../../lib/meta';
import { loadRecent } from '../../lib/recent';
import { useAsync } from '../../lib/use-async';

export default function ResidentHome() {
  const { t, lang, formatNumber } = useI18n();
  const { meta } = useMeta();
  const status = useAsync(() => api.status(), []);
  const recent = loadRecent();
  usePageTitle(t('nav.home'));

  const days = meta?.hotspot.days ?? 7;
  const alerts = status.data?.alerts ?? [];
  const advisories = status.data?.advisories ?? [];
  const talukStats = new Map((status.data?.taluks ?? []).map((ts) => [ts.taluk_id, ts]));

  return (
    <div className="space-y-8">
      {/* 1. Official Department Advisories & District Hotspot Water Alerts */}
      <section aria-label={t('home.taluks.title')} className="space-y-3">
        {status.loading && !status.data && <Spinner label={t('common.loading')} />}

        {status.error && !status.data && (
          <Notice tone="warn" role="alert" title={t('home.loadError')}>
            <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={status.reload}>
              {t('common.retry')}
            </button>
          </Notice>
        )}

        {advisories.length > 0 && (
          <div className="space-y-2.5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-brand-700">
              {t('advisory.sectionTitle')}
            </h2>
            <div className={`grid gap-3 ${advisories.length > 1 ? 'lg:grid-cols-2' : ''}`}>
              {advisories.map((adv) => (
                <AdvisoryBanner key={adv.id} advisory={adv} />
              ))}
            </div>
          </div>
        )}

        {status.data && alerts.length === 0 && advisories.length === 0 && (
          <Notice tone="ok" title={t('home.alert.none')}>
            {t('home.alert.noneBody', { days })}
          </Notice>
        )}

        {alerts.length > 0 && (
          <div className={`grid gap-3 ${alerts.length > 1 ? 'lg:grid-cols-2' : ''}`}>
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
        )}
      </section>

      {/* 2. Primary actions */}
      <section className="grid gap-5 sm:grid-cols-2">
        <Link
          to="/resident/report"
          className="group flex items-center gap-4 rounded-lg bg-brand-700 p-6 text-white transition-colors duration-150 hover:bg-brand-800"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-white/15">
            <PlusCircle aria-hidden="true" className="size-6" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold">{t('home.cta.report')}</span>
            <span className="block text-sm text-white/85">{t('home.cta.reportDesc')}</span>
          </span>
          <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
        </Link>

        <Link
          to="/resident/track"
          className="card-tint flex items-center gap-4 p-6 transition-colors duration-150 hover:border-brand-600 hover:bg-brand-50"
        >
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-brand-100 bg-surface text-brand-700">
            <ClipboardList aria-hidden="true" className="size-6" strokeWidth={1.75} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-bold">{t('home.cta.track')}</span>
            <span className="block text-sm text-ink-soft">{t('home.cta.trackDesc')}</span>
          </span>
          <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-brand-700" />
        </Link>
      </section>

      {/* 3. District KPIs */}
      {status.data && (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3" aria-label={t('home.taluks.title')}>
          <div className="card-tint p-5">
            <p className="text-sm font-medium text-ink-soft">{t('home.stats.open')}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{formatNumber(status.data.open_total)}</p>
          </div>
          <div className="card-tint p-5">
            <p className="text-sm font-medium text-ink-soft">{t('home.stats.resolved')}</p>
            <p className="mt-1 text-3xl font-bold tabular-nums">{formatNumber(status.data.resolved_month)}</p>
          </div>
          <div className="card-tint col-span-2 p-5 sm:col-span-1">
            <p className="text-sm font-medium text-ink-soft">{t('home.stats.coverage')}</p>
            <p className="mt-1.5 text-sm font-bold text-brand-700">
              {t('home.stats.coverageSub', {
                wards: DISTRICT_TOTALS.urbanWards,
                villages: DISTRICT_TOTALS.villages,
              })}
            </p>
          </div>
        </section>
      )}

      {/* 4. Full-width 13-Taluk Status Grid + Contacts / Recent Sidebar */}
      <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <h2 className="mb-3 text-lg font-bold">{t('home.taluks.title')}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {VIJAYAPURA_TALUKS.map((tk, idx) => {
              const st = talukStats.get(tk.id);
              const open = st?.open ?? 0;
              const hasAlert = (st?.alerts ?? 0) > 0;
              const ulbsSummary = tk.urban_bodies
                .map((u) => `${lang === 'kn' ? u.name_kn : u.name_en} (${u.wards})`)
                .join(' · ');

              return (
                <li key={tk.id}>
                  <Link
                    to={`/resident/report?taluk=${tk.id}`}
                    className="card flex h-full items-start gap-3.5 p-4 transition-colors duration-150 hover:border-brand-600 hover:bg-canvas/50"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand-50 font-mono text-xs font-bold text-brand-700">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold">
                        {lang === 'kn' ? tk.name_kn : tk.name_en}
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-soft">{ulbsSummary}</span>
                      <span className="mt-1 block text-xs text-ink-faint">
                        {tk.villages.length} {lang === 'kn' ? 'ಗ್ರಾಮಗಳು' : 'villages'} · {t('home.wards.open', { n: open })}
                      </span>
                    </span>
                    {hasAlert ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-alert-200 bg-alert-50 px-2 py-1 text-xs font-semibold text-alert-700">
                        <TriangleAlert aria-hidden="true" className="size-3.5" />
                        {t('home.wards.alert')}
                      </span>
                    ) : (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-ok-200 bg-ok-50 px-2 py-1 text-xs font-semibold text-ok-700">
                        <CircleCheck aria-hidden="true" className="size-3.5" />
                        {t('home.wards.normal')}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="space-y-6">
          {meta && (
            <section>
              <h2 className="mb-3 text-lg font-bold">{t('home.contacts.title')}</h2>
              <ul className="card-tint divide-y divide-line">
                {(
                  [
                    ['home.contacts.lineman', meta.contacts.lineman],
                    ['home.contacts.pdo', meta.contacts.pdo],
                  ] as const
                ).map(([label, phone]) => (
                  <li key={label} className="flex items-center gap-3 px-5 py-4">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-ink-soft">{t(label)}</span>
                      <span className="block font-semibold tabular-nums">{phone}</span>
                    </span>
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

          {recent.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-bold">{t('home.recent.title')}</h2>
              <ul className="card divide-y divide-line">
                {recent.slice(0, 4).map((r) => (
                  <li key={r.ticket}>
                    <Link
                      to={`/resident/track/${r.ticket}`}
                      className="flex items-center gap-3 px-4 py-3.5 hover:bg-canvas"
                    >
                      <ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-brand-700" strokeWidth={1.75} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-sm font-semibold tracking-wide">{r.ticket}</span>
                        <span className="block truncate text-xs text-ink-faint">
                          {t(`cat.${r.category}` as TKey)}
                        </span>
                      </span>
                      <ArrowRight aria-hidden="true" className="size-4 text-brand-700" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
