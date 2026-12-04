import {
  Activity,
  ArrowLeft,
  ClipboardList,
  House,
  PlusCircle,
} from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { Brand, LanguageToggle } from '../../components/Brand';
import { useI18n, type TKey } from '../../i18n';
import { useMeta } from '../../lib/meta';
import { useSession } from '../../lib/session';

const MOBILE_NAV = [
  { to: '/', end: true, icon: House, label: 'nav.home' },
  { to: '/report', end: false, icon: PlusCircle, label: 'nav.report' },
  { to: '/track', end: false, icon: ClipboardList, label: 'nav.track' },
  { to: '/status', end: false, icon: Activity, label: 'nav.status' },
] as const satisfies readonly { to: string; end: boolean; icon: typeof House; label: TKey }[];

export function ResidentLayout() {
  const { t, lang } = useI18n();
  const { meta } = useMeta();
  const { officer, activeRole, setActiveRole } = useSession();
  const { pathname } = useLocation();

  useEffect(() => {
    if (activeRole !== 'resident') setActiveRole('resident');
  }, [activeRole, setActiveRole]);

  const districtLabel = meta ? (lang === 'kn' ? meta.district.kn : meta.district.en) : undefined;
  void officer;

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

          <div className="ms-auto flex items-center gap-2">
            <LanguageToggle />
          </div>
        </div>
      </header>

      <main id="main" className="page-shell flex-1 pt-4 pb-24 lg:pt-5 lg:pb-12">
        {pathname !== '/' && (
          <div className="mb-3">
            <Link
              to="/"
              className="inline-flex min-h-10 items-center gap-2 rounded-md border border-line bg-canvas px-3.5 py-1.5 text-sm font-semibold text-ink transition-colors hover:border-brand-600 hover:bg-brand-50 hover:text-brand-700"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>
                {t('common.back')} · {t('nav.home')}
              </span>
            </Link>
          </div>
        )}
        <Outlet />
      </main>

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
              `flex min-h-15 flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold transition-colors ${isActive ? 'bg-brand-50/70 text-brand-700' : 'text-ink-soft hover:text-ink'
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
