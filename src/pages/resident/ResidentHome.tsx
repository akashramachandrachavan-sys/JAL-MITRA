import {
  Activity,
  ArrowRight,
  Droplets,
  PlusCircle,
  Search,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { CATEGORIES, TICKET_PATTERN } from '../../../shared/types';
import { DISTRICT_TOTALS, formatLocationLabel } from '../../../shared/vijayapura';
import { CategoryIcon } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api } from '../../lib/api';
import { useMeta, usePageTitle } from '../../lib/meta';
import { loadRecent } from '../../lib/recent';
import { useAsync } from '../../lib/use-async';

export default function ResidentHome() {
  const { t, lang, category: categoryLabel, formatNumber } = useI18n();
  const { meta } = useMeta();
  const status = useAsync(() => api.status(), []);
  const navigate = useNavigate();
  usePageTitle(t('app.tagline'));

  const [ticketInput, setTicketInput] = useState('');
  const [ticketError, setTicketError] = useState<string | null>(null);

  const recent = loadRecent();
  const days = meta?.hotspot.days ?? 7;
  const alerts = status.data?.alerts ?? [];
  const topAlert = alerts[0];

  function onQuickTrack(event: FormEvent) {
    event.preventDefault();
    const cleaned = ticketInput.trim().toUpperCase();
    if (!TICKET_PATTERN.test(cleaned)) {
      setTicketError(t('track.lookup.invalid'));
      return;
    }
    setTicketError(null);
    void navigate(`/track/${cleaned}`);
  }

  return (
    <div className="space-y-10">
      {/* 1. Hotspot Alert Strip (only when an active contamination hotspot exists) */}
      {topAlert && (
        <section aria-label={t('statusPage.title')}>
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-alert-200 bg-alert-50 px-4 py-3 text-sm text-alert-700"
          >
            <span className="flex items-center gap-2 font-semibold">
              <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />
              {t('home.alert.title', {
                location: formatLocationLabel(topAlert, lang).primary,
              })}
              {' — '}
              <span className="font-normal text-ink-soft">
                {t('home.alert.body', { count: topAlert.recent, days })}
              </span>
            </span>
            <Link to="/status" className="shrink-0 text-xs font-bold text-alert-700 hover:underline">
              {t('home.viewDistrictStatus')} →
            </Link>
          </div>
        </section>
      )}

      {/* 2. Primary Focal Area: Report Issue (Primary) + Quick Track (Secondary) */}
      <section className="grid items-stretch gap-6 lg:grid-cols-[1.25fr_0.85fr]">
        {/* Primary Focal Card: Report Issue */}
        <div className="card-tint flex flex-col justify-between p-6 sm:p-8">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-md border border-brand-100 bg-surface px-2.5 py-1 text-xs font-semibold text-brand-700">
              <Droplets aria-hidden="true" className="size-3.5" />
              {t('home.hero.eyebrow')}
            </p>

            <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink sm:text-3xl lg:text-4xl">
              {t('home.hero.title')}
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base">
              {t('home.hero.sub')}
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/report" className="btn btn-primary min-h-12 px-6 text-base">
              <PlusCircle aria-hidden="true" className="size-5" />
              <span>{t('home.cta.report')}</span>
            </Link>

            <Link to="/status" className="btn btn-secondary bg-surface">
              <Activity aria-hidden="true" className="size-4 text-brand-700" />
              <span>{t('nav.status')}</span>
            </Link>
          </div>
        </div>

        {/* Secondary Card: Track Existing Ticket + Recent Device Tickets */}
        <div className="card flex flex-col justify-between p-6 sm:p-7">
          <search>
            <h2 className="text-base font-bold text-ink">{t('home.cta.track')}</h2>
            <p className="mt-1 text-xs text-ink-soft">{t('home.cta.trackDesc')}</p>

            <form onSubmit={onQuickTrack} noValidate className="mt-4">
              <label htmlFor="home-ticket-input" className="sr-only">
                {t('track.lookup.label')}
              </label>
              <div className="flex gap-2">
                <input
                  id="home-ticket-input"
                  name="ticket"
                  type="text"
                  placeholder={t('landing.hero.quickTrackPlaceholder')}
                  maxLength={12}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-invalid={Boolean(ticketError)}
                  aria-describedby={ticketError ? 'home-ticket-err' : undefined}
                  value={ticketInput}
                  onChange={(e) => {
                    setTicketInput(e.target.value);
                    if (ticketError) setTicketError(null);
                  }}
                  className="input min-h-11 min-w-0 flex-1 font-mono text-sm tracking-wider uppercase"
                />
                <button type="submit" className="btn btn-secondary min-h-11 shrink-0 px-4">
                  <Search aria-hidden="true" className="size-4 text-brand-700" />
                  <span>{t('landing.hero.quickTrackBtn')}</span>
                </button>
              </div>
              {ticketError && (
                <p id="home-ticket-err" className="field-error">
                  <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  <span>{ticketError}</span>
                </p>
              )}
            </form>

            <div className="mt-3">
              <Link
                to="/track?mode=phone"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
              >
                {t('track.mode.phone')}
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </div>
          </search>

          {recent.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs font-semibold text-ink-faint">{t('home.recent.title')}</p>
              <ul className="mt-2 space-y-1.5">
                {recent.slice(0, 2).map((r) => (
                  <li key={r.ticket}>
                    <Link
                      to={`/track/${r.ticket}`}
                      className="flex items-center justify-between gap-2 rounded-md border border-line bg-canvas/60 px-3 py-2 text-xs transition-colors hover:border-brand-600"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-brand-700" />
                        <span className="font-mono font-bold text-ink">{r.ticket}</span>
                        <span className="truncate text-ink-soft">{t(`cat.${r.category}` as TKey)}</span>
                      </span>
                      <ArrowRight aria-hidden="true" className="size-3.5 shrink-0 text-brand-700" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* 3. Quick-Start by Issue Category */}
      <section aria-labelledby="quick-cat-heading">
        <div className="flex items-center justify-between gap-4">
          <h2 id="quick-cat-heading" className="text-base font-bold text-ink">
            {t('home.quickCategories')}
          </h2>
          <Link to="/help" className="text-xs font-semibold text-brand-700 hover:underline">
            {t('nav.help')} →
          </Link>
        </div>

        <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat}
              to={`/report?category=${cat}`}
              className="card group flex items-start gap-3.5 p-4 transition-colors duration-150 hover:border-brand-600 hover:bg-canvas/50"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <CategoryIcon category={cat} className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink group-hover:text-brand-700">{categoryLabel(cat)}</p>
                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                  {t(`landing.categories.${cat}.desc` as TKey)}
                </p>
              </div>
              <ArrowRight
                aria-hidden="true"
                className="mt-1 size-4 shrink-0 text-ink-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-700"
              />
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Quiet District Summary Strip */}
      <section
        aria-label={t('statusPage.title')}
        className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-canvas px-5 py-4"
      >
        <dl className="flex flex-wrap items-center gap-6 sm:gap-10">
          <div>
            <dt className="text-xs text-ink-faint">{t('home.stats.open')}</dt>
            <dd className="mt-0.5 text-xl font-bold tabular-nums text-ink">
              {status.data ? formatNumber(status.data.open_total) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-faint">{t('home.stats.resolved')}</dt>
            <dd className="mt-0.5 text-xl font-bold tabular-nums text-ok-700">
              {status.data ? formatNumber(status.data.resolved_month) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-ink-faint">{t('home.stats.coverage')}</dt>
            <dd className="mt-0.5 text-sm font-semibold text-ink">
              {t('home.stats.coverageSub', {
                wards: DISTRICT_TOTALS.urbanWards,
                villages: DISTRICT_TOTALS.villages,
              })}
            </dd>
          </div>
        </dl>

        <Link
          to="/status"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:underline"
        >
          {t('home.viewDistrictStatus')}
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </section>
    </div>
  );
}
