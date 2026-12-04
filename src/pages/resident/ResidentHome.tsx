import {
  ArrowRight,
  Home,
  Landmark,
  MapPinned,
  PlusCircle,
  Search,
  TriangleAlert,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { TICKET_PATTERN } from '../../../shared/types';
import { useI18n } from '../../i18n';
import { usePageTitle } from '../../lib/meta';
import { useSession } from '../../lib/session';

export default function ResidentHome() {
  const { t } = useI18n();
  const { officer, setActiveRole } = useSession();
  const navigate = useNavigate();
  usePageTitle(t('app.tagline'));
  const deptHref = officer ? '/department' : '/department/login';

  const [ticketInput, setTicketInput] = useState('');
  const [ticketError, setTicketError] = useState<string | null>(null);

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
      {/* 1. Primary Focal Area: Report Issue (Primary) + Quick Track (Secondary) */}
      <section className="grid items-stretch gap-6 lg:grid-cols-[1.25fr_0.85fr]">
        {/* Primary Focal Card: Report Issue */}
        <div className="card-tint flex flex-col justify-between p-6 sm:p-8">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl lg:text-4xl">
              {t('home.hero.title')}
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-soft sm:text-base">
              {t('home.hero.sub')}
            </p>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/report" className="btn btn-primary min-h-12 px-6 text-base">
              <PlusCircle aria-hidden="true" className="size-5" strokeWidth={2.1} />
              <span>{t('home.cta.report')}</span>
            </Link>

            <Link to="/status" className="btn btn-secondary bg-surface">
              <MapPinned aria-hidden="true" className="size-4.5 text-brand-700" strokeWidth={2} />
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
        </div>
      </section>

      {/* 2. Portal Entry Cards: Resident Portal & Department Portal */}
      <section aria-label={t('nav.switchRole')} className="grid gap-6 md:grid-cols-2">
        <div className="card-tint flex flex-col justify-between p-6 sm:p-7">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-brand-100 bg-surface text-brand-700 shadow-2xs ring-4 ring-brand-50">
              <Home aria-hidden="true" className="size-6" strokeWidth={2} />
            </span>
            <div>
              <h2 className="text-lg font-bold text-ink">{t('portal.resident')}</h2>
              <p className="mt-1 text-sm text-ink-soft">{t('gateway.resident.desc')}</p>
            </div>
          </div>
          <Link to="/report" className="btn btn-primary mt-6 w-full justify-between">
            <span>{t('gateway.resident.cta')}</span>
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>

        <div className="card flex flex-col justify-between p-6 sm:p-7">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 text-brand-700 shadow-2xs ring-4 ring-canvas">
              <Landmark aria-hidden="true" className="size-6" strokeWidth={2} />
            </span>
            <div>
              <h2 className="text-lg font-bold text-ink">{t('portal.department')}</h2>
              <p className="mt-1 text-sm text-ink-soft">{t('gateway.department.desc')}</p>
            </div>
          </div>
          <Link
            to={deptHref}
            onClick={() => {
              if (officer) setActiveRole('department');
            }}
            className="btn btn-secondary mt-6 w-full justify-between bg-surface"
          >
            <span>{officer ? t('gateway.department.openQueue') : t('gateway.department.cta')}</span>
            <ArrowRight aria-hidden="true" className="size-4 text-brand-700" />
          </Link>
        </div>
      </section>
    </div>
  );
}
