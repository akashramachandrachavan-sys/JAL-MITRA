import {
  Activity,
  Building2,
  CircleHelp,
  ClipboardList,
  House,
  PlusCircle,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { Brand, LanguageToggle } from '../../components/Brand';
import { useI18n, type TKey } from '../../i18n';
import { useMeta } from '../../lib/meta';
import { useSession } from '../../lib/session';

const DESKTOP_NAV = [
  { to: '/', end: true, icon: House, label: 'nav.home' },
  { to: '/report', end: false, icon: PlusCircle, label: 'nav.report' },
  { to: '/track', end: false, icon: ClipboardList, label: 'nav.track' },
  { to: '/status', end: false, icon: Activity, label: 'nav.status' },
  { to: '/help', end: false, icon: CircleHelp, label: 'nav.help' },
] as const satisfies readonly { to: string; end: boolean; icon: typeof House; label: TKey }[];

const MOBILE_NAV = DESKTOP_NAV.slice(0, 4);

export function ResidentLayout() {
  const { t, lang } = useI18n();
  const { meta } = useMeta();
  const { officer, activeRole, setActiveRole } = useSession();

  useEffect(() => {
    if (activeRole !== 'resident') setActiveRole('resident');
  }, [activeRole, setActiveRole]);

  const districtLabel = meta ? (lang === 'kn' ? meta.district.kn : meta.district.en) : undefined;
  const deptHref = officer ? '/department' : '/department/login';

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-brand-700 px-4 py-2 font-semibold text-white focus:not-sr-only focus:fixed focus:start-4 focus:top-3"
      >
        {t('common.skip')}
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-xs">
        <div className="page-shell flex h-16 items-center gap-3">
          <Link to="/" aria-label={t('nav.home')} className="shrink-0">
            <Brand subtitle={districtLabel} />
          </Link>

          <nav aria-label={t('nav.main')} className="ms-4 hidden items-center gap-1 lg:flex">
            {DESKTOP_NAV.map(({ to, end, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex min-h-9 items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-ink-soft hover:bg-canvas hover:text-ink'
                  }`
                }
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
                <span>{t(label)}</span>
              </NavLink>
            ))}
          </nav>

          <div className="ms-auto flex items-center gap-2">
            <LanguageToggle />

            {/* Portal Switcher: Resident (active) <-> Department */}
            <div
              role="group"
              aria-label={t('nav.switchRole')}
              className="hidden items-center rounded-md border border-line bg-canvas p-0.5 sm:inline-flex"
            >
              <span
                aria-current="true"
                className="rounded px-2.5 py-1.5 text-xs font-semibold bg-surface text-brand-700 shadow-2xs"
              >
                {t('portal.resident')}
              </span>
              <Link
                to={deptHref}
                onClick={() => {
                  if (officer) setActiveRole('department');
                }}
                className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:text-ink"
              >
                <Building2 aria-hidden="true" className="size-3.5 text-brand-700" />
                <span>{t('portal.department')}</span>
                {officer && (
                  <span
                    aria-hidden="true"
                    title={officer.full_name}
                    className="size-2 rounded-full bg-ok-700"
                  />
                )}
              </Link>
            </div>

            {/* Compact mobile Department Portal button */}
            <Link
              to={deptHref}
              onClick={() => {
                if (officer) setActiveRole('department');
              }}
              aria-label={t('portal.department')}
              className="btn btn-secondary btn-sm px-2.5 sm:hidden"
            >
              <Building2 aria-hidden="true" className="size-4 text-brand-700" />
              {officer && <span aria-hidden="true" className="size-2 rounded-full bg-ok-700" />}
            </Link>
          </div>
        </div>
      </header>

      <main id="main" className="page-shell flex-1 py-7 pb-24 lg:py-9 lg:pb-12">
        <Outlet />
      </main>

      <footer className="hidden border-t border-line bg-canvas py-5 lg:block">
        <div className="page-shell flex items-center justify-between gap-6 text-xs text-ink-faint">
          <p className="max-w-3xl">{t('common.disclaimer')}</p>
          <div className="flex shrink-0 items-center gap-4">
            <Link to="/help" className="font-semibold text-ink-soft hover:text-brand-700">
              {t('nav.help')}
            </Link>
            <Link to={deptHref} className="font-semibold text-brand-700 hover:underline">
              {t('portal.department')}
            </Link>
          </div>
        </div>
      </footer>

      {/* Thumb-reachable tab bar on phones & tablets */}
      <nav
        aria-label={t('nav.main')}
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {MOBILE_NAV.map(({ to, end, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex min-h-15 flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition-colors ${
                isActive ? 'bg-brand-50/70 text-brand-700' : 'text-ink-soft hover:text-ink'
              }`
            }
          >
            <Icon aria-hidden="true" className="size-5" strokeWidth={1.9} />
            <span className="truncate max-w-full">{t(label)}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
