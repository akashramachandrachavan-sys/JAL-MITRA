import {
  ClipboardList,
  HardHat,
  LayoutDashboard,
  LogOut,
  MapPin,
} from 'lucide-react';
import { useCallback, useEffect } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router';
import type { Lineman, Officer } from '../../../shared/types';
import { DEPARTMENT_CATALOG } from '../../../shared/departments';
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

const NAV_ITEMS: {
  to: string;
  alias?: string;
  end?: boolean;
  key: TKey;
  icon: typeof LayoutDashboard;
}[] = [
  { to: '/department', end: true, key: 'dept.nav.overview', icon: LayoutDashboard },
  { to: '/department/queue', key: 'dept.nav.queue', icon: ClipboardList },
  { to: '/department/field-workers', alias: '/department/staff', key: 'dept.nav.staff', icon: HardHat },
  { to: '/department/map', key: 'dept.nav.map', icon: MapPin },
];

export function formatJurisdictionLabel(
  officer: Officer,
  lang: 'en' | 'kn',
  t: (k: TKey, v?: Record<string, string | number>) => string,
) {
  const deptInfo = officer.department ? DEPARTMENT_CATALOG[officer.department] : null;
  const deptLabel = deptInfo ? (lang === 'kn' ? deptInfo.short_kn : deptInfo.short_en) : null;
  if (officer.ulb_id) {
    const found = getUlb(officer.ulb_id);
    const label = found ? (lang === 'kn' ? found.ulb.name_kn : found.ulb.name_en) : officer.ulb_id;
    const base = t('dept.scope.ulb', { ulb: label });
    return deptLabel ? `${base} · ${deptLabel}` : base;
  }
  if (officer.taluk_id) {
    const tk = getTaluk(officer.taluk_id);
    const base = t('dept.scope.taluk', { taluk: tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : officer.taluk_id });
    return deptLabel ? `${base} · ${deptLabel}` : base;
  }
  return deptLabel ?? t('dept.scope.district');
}

export default function DepartmentLayout() {
  const { t, lang, formatNumber } = useI18n();
  const { meta } = useMeta();
  const { officer, status, logout, refresh, invalidate } = useSession();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  useEffect(() => {
    void refresh();
  }, [refresh]);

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
    const nextUrl = `${pathname}${search}`;
    const loginHref =
      nextUrl && nextUrl !== '/department'
        ? `/department/login?next=${encodeURIComponent(nextUrl)}`
        : '/department/login';
    return <Navigate to={loginHref} replace />;
  }

  async function onLogout() {
    await logout();
    void navigate('/department/login', { replace: true });
  }

  const districtName = meta ? (lang === 'kn' ? meta.district.kn : meta.district.en) : undefined;
  const scopeLabel = formatJurisdictionLabel(officer, lang, t);
  const activeLinemenCount = (linemenState.data ?? []).filter((l) => l.active).length;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-brand-700 focus:px-4 focus:py-2 focus:text-white"
      >
        {t('common.skip')}
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-xs print-hide">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/department" aria-label={t('dept.nav.overview')} className="shrink-0">
              <Brand subtitle={districtName} />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <LanguageToggle />

            <button
              type="button"
              onClick={() => void onLogout()}
              aria-label={t('dept.logout')}
              className="btn btn-secondary btn-sm"
            >
              <LogOut aria-hidden="true" className="size-4" />
              <span className="hidden xl:inline">{t('dept.logout')}</span>
            </button>
          </div>
        </div>

        {/* Mobile / tablet tab navigation */}
        <nav aria-label={t('nav.main')} className="border-t border-line bg-canvas lg:hidden">
          <div className="page-shell flex gap-1 overflow-x-auto py-2">
            {NAV_ITEMS.map(({ to, alias, end, key, icon: Icon }) => {
              const aliasActive = Boolean(alias && pathname.startsWith(alias));
              return (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                      isActive || aliasActive
                        ? 'bg-brand-700 text-white'
                        : 'text-ink-soft hover:bg-brand-50 hover:text-ink'
                    }`
                  }
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                  <span>{t(key)}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </header>

      <div className="flex flex-1">
        {/* Desktop left navigation sidebar (docked full-height to the end) */}
        <aside className="hidden w-72 shrink-0 border-e border-line bg-canvas/50 lg:block print-hide">
          <div className="sticky top-16 space-y-5 p-5">
            <div className="rounded-lg border border-line bg-surface p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{scopeLabel}</p>
              <p className="mt-1 truncate text-sm font-bold text-ink">{officer.full_name}</p>
              <p className="truncate text-xs text-ink-soft">{officer.designation}</p>
            </div>

            <nav aria-label={t('nav.main')} className="space-y-1">
              {NAV_ITEMS.map(({ to, alias, end, key, icon: Icon }) => {
                const aliasActive = Boolean(alias && pathname.startsWith(alias));
                const isStaffItem = key === 'dept.nav.staff';
                return (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
                    className={({ isActive }) => {
                      const active = isActive || aliasActive;
                      return `flex items-center justify-between gap-2 rounded-md px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-brand-700 text-white'
                          : 'text-ink-soft hover:bg-surface hover:text-ink'
                      }`;
                    }}
                  >
                    {({ isActive }) => {
                      const active = isActive || aliasActive;
                      return (
                        <>
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon aria-hidden="true" className="size-4 shrink-0" />
                            <span className="truncate">{t(key)}</span>
                          </span>
                          {isStaffItem && linemenState.data && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-xs tabular-nums ${
                                active ? 'bg-white/20 text-white' : 'bg-surface text-ink-soft'
                              }`}
                            >
                              {formatNumber(activeLinemenCount)}
                            </span>
                          )}
                        </>
                      );
                    }}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </aside>

        <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">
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
          </div>
        </main>
      </div>
    </div>
  );
}
