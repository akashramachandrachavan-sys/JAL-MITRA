import { ArrowLeftRight, Building2, ClipboardList, House, PlusCircle } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { Brand, LanguageToggle } from '../../components/Brand';
import { useI18n, type TKey } from '../../i18n';
import { useMeta } from '../../lib/meta';
import { useSession } from '../../lib/session';

const NAV = [
  { to: '/resident', end: true, icon: House, label: 'nav.home' },
  { to: '/resident/report', end: false, icon: PlusCircle, label: 'nav.report' },
  { to: '/resident/track', end: false, icon: ClipboardList, label: 'nav.track' },
] as const satisfies readonly { to: string; end: boolean; icon: typeof House; label: TKey }[];

export function ResidentLayout() {
  const { t, lang } = useI18n();
  const { meta } = useMeta();
  const { officer, activeRole, setActiveRole } = useSession();

  useEffect(() => {
    if (!activeRole) setActiveRole('resident');
  }, [activeRole, setActiveRole]);

  const village = meta ? (lang === 'kn' ? meta.district.kn : meta.district.en) : undefined;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-surface px-4 py-2 font-semibold focus:not-sr-only focus:absolute focus:start-4 focus:top-3"
      >
        {t('common.skip')}
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-xs">
        <div className="page-shell flex h-16 items-center gap-4">
          <Link to="/resident" aria-label={t('nav.home')}>
            <Brand subtitle={village} />
          </Link>

          <nav aria-label={t('nav.main')} className="ms-6 hidden items-center gap-1.5 md:flex">
            {NAV.map(({ to, end, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-10 items-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors duration-150 ${isActive
                    ? 'border border-brand-100 bg-brand-50 text-brand-700'
                    : 'text-ink-soft hover:bg-canvas hover:text-ink'
                  }`
                }
              >
                <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
                {t(label)}
              </NavLink>
            ))}
            <Link
              to="/"
              className="flex min-h-10 items-center rounded-md px-3 text-sm font-medium text-ink-faint hover:bg-canvas hover:text-ink"
            >
              {t('nav.overview')}
            </Link>
          </nav>

          <div className="ms-auto flex items-center gap-2">
            <LanguageToggle />
            {officer ? (
              <Link to="/department" className="btn btn-secondary btn-sm">
                <Building2 aria-hidden="true" className="size-4 text-brand-700" />
                <span className="hidden sm:inline">{t('landing.nav.queue')}</span>
              </Link>
            ) : (
              <Link to="/portal" className="btn btn-secondary btn-sm">
                <ArrowLeftRight aria-hidden="true" className="size-4 text-brand-700" />
                <span className="hidden sm:inline">{t('nav.switchRole')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="page-shell flex-1 py-7 pb-28 md:pb-12">
        <Outlet />
      </main>

      <footer className="hidden border-t border-line bg-canvas py-6 md:block">
        <div className="page-shell flex items-center justify-between gap-4 text-xs text-ink-faint">
          <p>{t('common.disclaimer')}</p>
          <Link to="/" className="shrink-0 font-semibold text-brand-700 hover:underline">
            {t('nav.overview')}
          </Link>
        </div>
      </footer>

      {/* Thumb-reachable tab bar on phones */}
      <nav
        aria-label={t('nav.main')}
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV.map(({ to, end, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${isActive ? 'bg-brand-50/60 text-brand-700' : 'text-ink-soft'
              }`
            }
          >
            <Icon aria-hidden="true" className="size-6" strokeWidth={1.75} />
            {t(label)}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
