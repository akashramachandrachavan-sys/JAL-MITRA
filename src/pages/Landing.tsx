import {
  ArrowRight,
  Building2,
  ChevronDown,
  CircleCheck,
  Droplets,
  LogOut,
  Phone,
  PlusCircle,
  Search,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { CATEGORIES, CONTAMINATION_CATEGORIES, TICKET_PATTERN } from '../../shared/types';
import {
  DISTRICT_TOTALS,
  formatLocationLabel,
  VIJAYAPURA_TALUKS,
} from '../../shared/vijayapura';
import { Brand, LanguageToggle } from '../components/Brand';
import { AdvisoryBanner, CategoryIcon, Notice } from '../components/ui';
import { useI18n, type TKey } from '../i18n';
import { api } from '../lib/api';
import { telHref, useMeta, usePageTitle } from '../lib/meta';
import { useSession } from '../lib/session';
import { useAsync } from '../lib/use-async';

export default function Landing() {
  const { t, lang, category: categoryLabel, formatNumber } = useI18n();
  const { meta } = useMeta();
  const { officer, logout, setActiveRole } = useSession();
  const status = useAsync(() => api.status(), []);
  const navigate = useNavigate();
  usePageTitle(t('app.tagline'));

  const [ticketInput, setTicketInput] = useState('');
  const [ticketError, setTicketError] = useState<string | null>(null);

  const districtTitle = meta ? (lang === 'kn' ? meta.district.kn : meta.district.en) : undefined;
  const hotspotThreshold = meta?.hotspot.threshold ?? 3;
  const hotspotDays = meta?.hotspot.days ?? 7;
  const alerts = status.data?.alerts ?? [];
  const advisories = status.data?.advisories ?? [];
  const talukStats = new Map((status.data?.taluks ?? []).map((ts) => [ts.taluk_id, ts]));

  function onQuickTrack(event: FormEvent) {
    event.preventDefault();
    const cleaned = ticketInput.trim().toUpperCase();
    if (!TICKET_PATTERN.test(cleaned)) {
      setTicketError(t('track.lookup.invalid'));
      return;
    }
    setTicketError(null);
    setActiveRole('resident');
    void navigate(`/resident/track/${cleaned}`);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-surface px-4 py-2 font-semibold focus:not-sr-only focus:absolute focus:start-4 focus:top-3"
      >
        {t('common.skip')}
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-xs">
        <div className="page-shell flex h-16 items-center justify-between gap-4">
          <Link to="/" aria-current="page">
            <Brand subtitle={districtTitle} />
          </Link>

          <nav aria-label={t('nav.main')} className="hidden items-center gap-7 text-sm font-semibold text-ink-soft lg:flex">
            <a href="#wards" className="hover:text-brand-700">
              {t('landing.nav.wards')}
            </a>
            <a href="#workflow" className="hover:text-brand-700">
              {t('landing.nav.workflow')}
            </a>
            <a href="#categories" className="hover:text-brand-700">
              {t('landing.nav.categories')}
            </a>
            <a href="#faq" className="hover:text-brand-700">
              {t('landing.nav.faq')}
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageToggle />
            {officer ? (
              <Link to="/department" className="btn btn-primary btn-sm">
                <Building2 aria-hidden="true" className="size-4" />
                <span>{t('landing.nav.queue')}</span>
              </Link>
            ) : (
              <Link to="/portal" className="btn btn-primary btn-sm">
                <span>{t('landing.nav.portal')}</span>
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        {/* 1. Hero + Live Vijayapura District Water Monitor */}
        <section className="border-b border-line bg-surface">
          <div className="page-shell py-10 sm:py-14 lg:py-16">
            {officer && (
              <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-sm">
                <span className="flex items-center gap-2 font-medium text-brand-800">
                  <ShieldCheck aria-hidden="true" className="size-4 shrink-0 text-brand-700" />
                  {t('landing.session.active', { name: officer.full_name, role: officer.designation })}
                </span>
                <div className="flex items-center gap-2">
                  <Link to="/department" className="btn btn-primary btn-sm">
                    {t('landing.session.openQueue')}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                  <button type="button" onClick={() => void logout()} className="btn btn-secondary btn-sm">
                    <LogOut aria-hidden="true" className="size-4" />
                    {t('dept.logout')}
                  </button>
                </div>
              </div>
            )}

            <div className="grid items-start gap-10 lg:grid-cols-[1.12fr_0.88fr] xl:gap-16">
              <div className="lg:py-2">
                <p className="inline-flex items-center gap-2 rounded-md border border-brand-100 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                  <Droplets aria-hidden="true" className="size-3.5" />
                  {t('landing.badge')}
                </p>

                <h1 className="mt-4 text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-5xl lg:leading-[1.14]">
                  {t('landing.hero.title')}
                </h1>

                <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft sm:text-lg">
                  {t('landing.hero.lead')}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link to="/portal" className="btn btn-primary">
                    {t('landing.hero.enterPortal')}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                  <Link
                    to="/resident/report"
                    onClick={() => setActiveRole('resident')}
                    className="btn btn-secondary"
                  >
                    <PlusCircle aria-hidden="true" className="size-4 text-brand-700" />
                    {t('landing.hero.reportNow')}
                  </Link>
                </div>

                {/* Direct Ticket Lookup */}
                <search className="card-tint mt-8 max-w-xl p-4 sm:p-5">
                  <form onSubmit={onQuickTrack} noValidate>
                    <label htmlFor="landing-ticket-input" className="label text-xs text-ink-soft">
                      {t('landing.hero.quickTrackLabel')}
                    </label>
                    <div className="flex flex-col gap-2.5 sm:flex-row">
                      <input
                        id="landing-ticket-input"
                        name="ticket"
                        type="text"
                        placeholder={t('landing.hero.quickTrackPlaceholder')}
                        maxLength={12}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        aria-invalid={Boolean(ticketError)}
                        aria-describedby={ticketError ? 'landing-ticket-err' : undefined}
                        value={ticketInput}
                        onChange={(e) => {
                          setTicketInput(e.target.value);
                          if (ticketError) setTicketError(null);
                        }}
                        className="input min-h-11 flex-1 font-mono text-sm tracking-wider uppercase"
                      />
                      <button type="submit" className="btn btn-primary min-h-11 px-5">
                        <Search aria-hidden="true" className="size-4" />
                        {t('landing.hero.quickTrackBtn')}
                      </button>
                    </div>
                    {ticketError && (
                      <p id="landing-ticket-err" className="field-error">
                        <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                        <span>{ticketError}</span>
                      </p>
                    )}
                  </form>
                </search>
              </div>

              {/* Right Column: Vijayapura District Live Water Monitor */}
              <aside id="wards" aria-labelledby="monitor-heading" className="card-tint overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-4">
                  <h2 id="monitor-heading" className="text-sm font-bold text-ink">
                    {t('landing.monitor.title')}
                  </h2>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    <span
                      aria-hidden="true"
                      className={`size-2 rounded-full ${alerts.length > 0 || advisories.length > 0 ? 'bg-alert-700' : 'bg-ok-700'}`}
                    />
                    {t('landing.monitor.live')}
                  </span>
                </div>

                <div className="space-y-4 p-5">
                  {advisories.map((adv) => (
                    <AdvisoryBanner key={adv.id} advisory={adv} compact />
                  ))}

                  {alerts.map((a) => {
                    const loc = formatLocationLabel(a, lang);
                    return (
                      <Notice
                        key={a.location_key}
                        tone="alert"
                        title={t('home.alert.title', { location: `${loc.primary} (${loc.secondary})` })}
                      >
                        {t('home.alert.body', { count: a.recent, days: hotspotDays })}
                      </Notice>
                    );
                  })}

                  {status.data && alerts.length === 0 && advisories.length === 0 && (
                    <Notice tone="ok" title={t('home.alert.none')}>
                      {t('home.alert.noneBody', { days: hotspotDays })}
                    </Notice>
                  )}

                  {/* 3-stat strip */}
                  <dl className="grid grid-cols-3 gap-3">
                    <div className="rounded-md border border-line bg-surface p-3.5">
                      <dt className="text-xs font-medium text-ink-faint">
                        {t('landing.monitor.ulbsCount', { wards: DISTRICT_TOTALS.urbanWards })}
                      </dt>
                      <dd className="mt-1 text-2xl font-bold tabular-nums">{formatNumber(DISTRICT_TOTALS.ulbs)}</dd>
                    </div>
                    <div className="rounded-md border border-line bg-surface p-3.5">
                      <dt className="text-xs font-medium text-ink-faint">{t('home.stats.open')}</dt>
                      <dd className="mt-1 text-2xl font-bold tabular-nums">
                        {status.data ? formatNumber(status.data.open_total) : '—'}
                      </dd>
                    </div>
                    <div className="rounded-md border border-line bg-surface p-3.5">
                      <dt className="text-xs font-medium text-ink-faint">{t('home.stats.resolved')}</dt>
                      <dd className="mt-1 text-2xl font-bold tabular-nums">
                        {status.data ? formatNumber(status.data.resolved_month) : '—'}
                      </dd>
                    </div>
                  </dl>

                  {/* Scrollable compact list of all 13 Vijayapura Taluks */}
                  <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-md border border-line bg-surface text-sm">
                    {VIJAYAPURA_TALUKS.map((tk, idx) => {
                      const st = talukStats.get(tk.id);
                      const open = st?.open ?? 0;
                      const hasAlert = (st?.alerts ?? 0) > 0;
                      const ulbLabel = tk.urban_bodies
                        .map((u) => (lang === 'kn' ? u.name_kn : u.name_en))
                        .join(' + ');
                      return (
                        <li key={tk.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                          <div className="min-w-0">
                            <p className="truncate font-semibold">
                              <span className="me-2 font-mono text-xs text-ink-faint">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              {lang === 'kn' ? tk.name_kn : tk.name_en}
                            </p>
                            <p className="truncate text-xs text-ink-faint">
                              {t('home.taluks.meta', { ulbs: ulbLabel, villages: tk.villages.length })}
                            </p>
                          </div>
                          <span className="flex shrink-0 items-center gap-2">
                            <span className="text-xs text-ink-faint tabular-nums">
                              {t('home.wards.open', { n: open })}
                            </span>
                            {hasAlert ? (
                              <span className="inline-flex items-center gap-1 rounded-sm border border-alert-200 bg-alert-50 px-1.5 py-0.5 text-[11px] font-semibold text-alert-700">
                                <TriangleAlert aria-hidden="true" className="size-3" />
                                {t('home.wards.alert')}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-sm border border-ok-200 bg-ok-50 px-1.5 py-0.5 text-[11px] font-semibold text-ok-700">
                                <CircleCheck aria-hidden="true" className="size-3" />
                                {t('home.wards.normal')}
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <Link
                    to="/resident"
                    onClick={() => setActiveRole('resident')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 hover:text-brand-800"
                  >
                    {t('landing.monitor.viewPortal')}
                    <ArrowRight aria-hidden="true" className="size-3.5" />
                  </Link>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* 2. Four-Stage Accountable Resolution Pipeline */}
        <section id="workflow" className="border-b border-line bg-canvas py-14 sm:py-16">
          <div className="page-shell">
            <p className="text-xs font-bold tracking-wider text-brand-700 uppercase">
              {t('landing.workflow.eyebrow')}
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">{t('landing.workflow.title')}</h2>
            <p className="mt-2 max-w-3xl text-ink-soft">{t('landing.workflow.sub')}</p>

            <ol className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {(['s1', 's2', 's3', 's4'] as const).map((step, idx) => {
                const isResident = step === 's1' || step === 's4';
                return (
                  <li key={step} className="card flex flex-col p-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex size-8 items-center justify-center rounded-md bg-brand-50 font-mono text-sm font-bold text-brand-700">
                        0{idx + 1}
                      </span>
                      <span
                        className={`rounded-sm border px-2.5 py-0.5 text-xs font-semibold ${isResident
                          ? 'border-brand-100 bg-brand-50 text-brand-700'
                          : 'border-line bg-canvas text-ink-soft'
                          }`}
                      >
                        {t(`landing.workflow.${step}.role` as TKey)}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold">{t(`landing.workflow.${step}.title` as TKey)}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                      {t(`landing.workflow.${step}.desc` as TKey)}
                    </p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* 3. Six Standardized Issue Categories + Hotspot Detection Rule */}
        <section id="categories" className="border-b border-line bg-surface py-14 sm:py-16">
          <div className="page-shell">
            <p className="text-xs font-bold tracking-wider text-brand-700 uppercase">
              {t('landing.categories.eyebrow')}
            </p>
            <h2 className="mt-2 text-2xl font-bold sm:text-3xl">{t('landing.categories.title')}</h2>

            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {CATEGORIES.map((cat) => {
                const countsForHotspot = CONTAMINATION_CATEGORIES.includes(cat);
                return (
                  <Link
                    key={cat}
                    to={`/resident/report?category=${cat}`}
                    onClick={() => setActiveRole('resident')}
                    className="card group flex flex-col p-6 transition-colors duration-150 hover:border-brand-600 hover:bg-canvas/60"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex size-11 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                        <CategoryIcon category={cat} className="size-5" />
                      </span>
                      <span
                        className={`rounded-sm border px-2 py-0.5 text-[11px] font-semibold ${countsForHotspot
                          ? 'border-warn-200 bg-warn-50 text-warn-700'
                          : 'border-brand-100 bg-brand-50 text-brand-700'
                          }`}
                      >
                        {countsForHotspot
                          ? t('landing.categories.contaminationTag')
                          : t('landing.categories.supplyTag')}
                      </span>
                    </div>
                    <h3 className="mt-4 text-base font-bold group-hover:text-brand-700">{categoryLabel(cat)}</h3>
                    <p className="mt-1.5 flex-1 text-sm text-ink-soft">
                      {t(`landing.categories.${cat}.desc` as TKey)}
                    </p>
                    <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                      {t('landing.hero.reportNow')}
                      <ArrowRight aria-hidden="true" className="size-3.5" />
                    </span>
                  </Link>
                );
              })}
            </div>

            <div className="card-tint mt-8 flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div className="max-w-3xl">
                <h3 className="text-base font-bold text-ink">{t('landing.hotspot.title')}</h3>
                <p className="mt-1 text-sm text-ink-soft">
                  {t('landing.hotspot.body', { threshold: hotspotThreshold, days: hotspotDays })}
                </p>
              </div>
              <Link to="/portal" className="btn btn-primary shrink-0">
                {t('landing.hero.enterPortal')}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 4. Governance, Privacy FAQ + District Helpline */}
        <section id="faq" className="bg-surface py-14 sm:py-16">
          <div className="page-shell grid gap-10 lg:grid-cols-[1.35fr_0.65fr] xl:gap-14">
            <div>
              <p className="text-xs font-bold tracking-wider text-brand-700 uppercase">
                {t('landing.faq.eyebrow')}
              </p>
              <h2 className="mt-2 text-2xl font-bold sm:text-3xl">{t('landing.faq.title')}</h2>

              <div className="mt-6 divide-y divide-line rounded-lg border border-line bg-surface">
                {(['1', '2', '3'] as const).map((n) => (
                  <details key={n} className="jm-details group">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-ink hover:bg-canvas">
                      <span>{t(`landing.faq.q${n}` as TKey)}</span>
                      <ChevronDown
                        aria-hidden="true"
                        className="size-4 shrink-0 text-brand-700 transition-transform duration-150 group-open:rotate-180"
                      />
                    </summary>
                    <p className="bg-canvas/50 px-5 py-4 text-sm leading-relaxed text-ink-soft">
                      {t(`landing.faq.a${n}` as TKey)}
                    </p>
                  </details>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {meta && (
                <div className="card-tint p-6">
                  <h3 className="text-base font-bold">{t('home.contacts.title')}</h3>
                  <ul className="mt-3 divide-y divide-line">
                    {(
                      [
                        ['home.contacts.lineman', meta.contacts.lineman],
                        ['home.contacts.pdo', meta.contacts.pdo],
                      ] as const
                    ).map(([label, phone]) => (
                      <li key={label} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0">
                        <div>
                          <p className="text-xs text-ink-soft">{t(label)}</p>
                          <p className="font-semibold tabular-nums">{phone}</p>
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
                </div>
              )}

              <div className="rounded-lg bg-brand-700 p-6 text-white">
                <h3 className="text-lg font-bold">{t('gateway.heading')}</h3>
                <p className="mt-1 text-sm text-white/85">{t('app.tagline')}</p>
                <Link
                  to="/portal"
                  className="mt-5 inline-flex min-h-11 w-full items-center justify-between rounded-md bg-surface px-4 text-sm font-semibold text-brand-800 hover:bg-brand-50"
                >
                  {t('landing.hero.enterPortal')}
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-canvas py-6">
        <div className="page-shell flex flex-col justify-between gap-3 text-xs text-ink-faint sm:flex-row sm:items-center">
          <p className="max-w-4xl">{t('common.disclaimer')}</p>
          <Link to="/portal" className="shrink-0 font-semibold text-brand-700 hover:underline">
            {t('landing.nav.portal')}
          </Link>
        </div>
      </footer>
    </div>
  );
}
