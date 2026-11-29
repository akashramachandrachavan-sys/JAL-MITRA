import {
  ArrowLeftRight,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  Shield,
  Users,
} from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { Link, Navigate, NavLink, Outlet, useNavigate, useOutletContext } from 'react-router';
import type { Lineman, Officer } from '../../../shared/types';
import { getTaluk, getUlb } from '../../../shared/vijayapura';
import { Brand, LanguageToggle } from '../../components/Brand';
import { Spinner } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api } from '../../lib/api';
import { useMeta } from '../../lib/meta';
import { useSession } from '../../lib/session';
import { useAsync } from '../../lib/use-async';

export interface DepartmentOutletContext {
  officer: Officer;
  linemen: Lineman[];
  reloadLinemen: () => void;
  onUnauthenticated: () => void;
}

export function useDepartmentContext(): DepartmentOutletContext {
  return useOutletContext<DepartmentOutletContext>();
}

const NAV_ITEMS: { to: string; end?: boolean; key: TKey; icon: typeof LayoutDashboard }[] = [
  { to: '/department', end: true, key: 'dept.nav.overview', icon: LayoutDashboard },
  { to: '/department/queue', key: 'dept.nav.queue', icon: ClipboardList },
  { to: '/department/map', key: 'dept.nav.map', icon: MapPin },
  { to: '/department/advisories', key: 'dept.nav.advisories', icon: Megaphone },
  { to: '/department/staff', key: 'dept.nav.staff', icon: Users },
];

export function formatJurisdictionLabel(officer: Officer, lang: 'en' | 'kn', t: (k: TKey, v?: Record<string, string | number>) => string) {
  if (officer.ulb_id) {
    const found = getUlb(officer.ulb_id);
    const label = found ? (lang === 'kn' ? found.ulb.name_kn : found.ulb.name_en) : officer.ulb_id;
    return t('dept.scope.ulb', { ulb: label });
  }
  if (officer.taluk_id) {
    const tk = getTaluk(officer.taluk_id);
    return t('dept.scope.taluk', { taluk: tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : officer.taluk_id });
  }
  return t('dept.scope.district');
}

export default function DepartmentLayout() {
  const { t, lang } = useI18n();
  const { meta } = useMeta();
  const { officer, status, logout, invalidate } = useSession();
  const navigate = useNavigate();

  const linemenState = useAsync(
    () => (officer ? api.admin.linemen(false) : Promise.resolve<Lineman[]>([])),
    [officer?.email],
  );

  const onUnauthenticated = useCallback(() => {
    invalidate();
    void navigate('/department/login', { replace: true });
  }, [invalidate, navigate]);

  useEffect(() => {
    if (linemenState.error?.status === 401) onUnauthenticated();
  }, [linemenState.error, onUnauthenticated]);

  if (status === 'checking') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface">
        <Spinner label={t('common.loading')} />
      </div>
    );
  }

  if (status === 'unauthenticated' || !officer) {
    return <Navigate to="/department/login" replace />;
  }

  async function onLogout() {
    await logout();
    void navigate('/department/login', { replace: true });
  }

  const districtName = meta ? (lang === 'kn' ? meta.district.kn : meta.district.en) : undefined;
  const scopeLabel = formatJurisdictionLabel(officer, lang, t);

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand-700 focus:px-4 focus:py-2 focus:text-white"
      >
        {t('common.skip')}
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface print-hide">
        <div className="page-shell flex h-16 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" aria-label={t('nav.overview')}>
              <Brand subtitle={districtName} />
            </Link>
            <span className="hidden items-center gap-1.5 rounded-md border border-brand-100 bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 md:inline-flex">
              <Shield aria-hidden="true" className="size-3.5" />
              {scopeLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-end xl:block">
              <p className="text-sm font-semibold leading-tight text-ink">{officer.full_name}</p>
              <p className="text-xs text-ink-faint">{officer.designation}</p>
            </div>
            <LanguageToggle />
            <Link to="/portal" className="btn btn-secondary btn-sm hidden sm:inline-flex">
              <ArrowLeftRight aria-hidden="true" className="size-4" />
              <span>{t('nav.switchRole')}</span>
            </Link>
            <button type="button" onClick={() => void onLogout()} className="btn btn-secondary btn-sm">
              <LogOut aria-hidden="true" className="size-4" />
              <span className="hidden sm:inline">{t('dept.logout')}</span>
            </button>
          </div>
        </div>

        {/* Mobile / tablet tab navigation */}
        <nav
          aria-label={t('nav.main')}
          className="border-t border-line bg-canvas lg:hidden"
        >
          <div className="page-shell flex gap-1 overflow-x-auto py-2">
            {NAV_ITEMS.map(({ to, end, key, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-brand-700 text-white'
                      : 'text-ink-soft hover:bg-brand-50 hover:text-ink'
                  }`
                }
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {t(key)}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <div className="page-shell flex flex-1 gap-8 py-6 lg:py-8">
        {/* Desktop left navigation sidebar */}
        <aside className="hidden w-60 shrink-0 lg:block print-hide">
          <div className="sticky top-24 space-y-5">
            <div className="rounded-lg border border-line bg-canvas p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{scopeLabel}</p>
              <p className="mt-1 text-sm font-bold text-ink">{officer.full_name}</p>
              <p className="text-xs text-ink-soft">{officer.designation}</p>
            </div>

            <nav aria-label={t('nav.main')} className="space-y-1">
              {NAV_ITEMS.map(({ to, end, key, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-md px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? 'bg-brand-700 text-white'
                        : 'text-ink-soft hover:bg-canvas hover:text-ink'
                    }`
                  }
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span>{t(key)}</span>
                </NavLink>
              ))}
            </nav>
          </div>
        </aside>

        <main id="main" className="min-w-0 flex-1">
          <Outlet
            context={
              {
                officer,
                linemen: linemenState.data ?? [],
                reloadLinemen: linemenState.reload,
                onUnauthenticated,
              } satisfies DepartmentOutletContext
            }
          />
        </main>
      </div>

      <footer className="border-t border-line bg-canvas py-5 print-hide">
        <p className="page-shell text-xs text-ink-faint">{t('common.disclaimer')}</p>
      </footer>
    </div>
  );
}
