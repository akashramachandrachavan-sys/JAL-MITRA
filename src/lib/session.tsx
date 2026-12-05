import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { DepartmentId } from '../../shared/departments';
import type { Officer } from '../../shared/types';
import { api } from './api';

export type WorkspaceRole = 'resident' | 'department';
export type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

interface SessionCtx {
  officer: Officer | null;
  status: AuthStatus;
  activeRole: WorkspaceRole | null;
  setActiveRole: (role: WorkspaceRole | null) => void;
  login: (email: string, password: string) => Promise<Officer>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  invalidate: () => void;
}

const OFFICER_HINT_KEY = 'jm_officer_hint';
const ROLE_KEY = 'jm_workspace_role';
const CHANNEL_NAME = 'jm_session_sync';

const Ctx = createContext<SessionCtx | null>(null);

function readCachedOfficer(): Officer | null {
  try {
    const raw = sessionStorage.getItem(OFFICER_HINT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Officer>;
    const validRole =
      parsed?.role === 'district_admin' || parsed?.role === 'taluk_officer' || parsed?.role === 'ulb_officer';
    if (
      typeof parsed?.email === 'string' &&
      typeof parsed?.full_name === 'string' &&
      typeof parsed?.designation === 'string' &&
      validRole
    ) {
      return {
        email: parsed.email,
        full_name: parsed.full_name,
        designation: parsed.designation,
        role: parsed.role!,
        department:
          parsed.department === 'ulb_water' ||
          parsed.department === 'rdwsd_gp' ||
          parsed.department === 'water_lab' ||
          parsed.department === 'ugd_sanitation'
            ? (parsed.department as DepartmentId)
            : null,
        taluk_id: typeof parsed.taluk_id === 'string' ? parsed.taluk_id : null,
        ulb_id: typeof parsed.ulb_id === 'string' ? parsed.ulb_id : null,
      };
    }
  } catch {
    /* ignore unavailable storage */
  }
  return null;
}

function writeCachedOfficer(officer: Officer | null) {
  try {
    if (officer) sessionStorage.setItem(OFFICER_HINT_KEY, JSON.stringify(officer));
    else sessionStorage.removeItem(OFFICER_HINT_KEY);
  } catch {
    /* ignore */
  }
}

function readCachedRole(): WorkspaceRole | null {
  try {
    const val = sessionStorage.getItem(ROLE_KEY);
    return val === 'resident' || val === 'department' ? val : null;
  } catch {
    return null;
  }
}

function writeCachedRole(role: WorkspaceRole | null) {
  try {
    if (role) sessionStorage.setItem(ROLE_KEY, role);
    else sessionStorage.removeItem(ROLE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Application-wide session coordinator.
 *
 * Security note: authorization is ALWAYS enforced server-side via the HttpOnly `__Host-jm_session`
 * cookie. `sessionStorage` caches only non-sensitive display labels (name/designation) so browser
 * Back/Forward navigation and page reloads never flash unauthenticated states while `/api/admin/me`
 * verifies the real cookie in the background.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const initialOfficer = readCachedOfficer();
  const [officer, setOfficer] = useState<Officer | null>(initialOfficer);
  const [status, setStatus] = useState<AuthStatus>(initialOfficer ? 'authenticated' : 'checking');
  const [activeRole, setActiveRoleState] = useState<WorkspaceRole | null>(readCachedRole);
  const lastVerifiedAtRef = useRef(0);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const applyAuthenticated = useCallback((next: Officer, broadcast = false) => {
    setOfficer(next);
    setStatus('authenticated');
    setActiveRoleState('department');
    writeCachedOfficer(next);
    writeCachedRole('department');
    lastVerifiedAtRef.current = Date.now();
    if (broadcast) channelRef.current?.postMessage({ type: 'authenticated', officer: next });
  }, []);

  const applyUnauthenticated = useCallback((broadcast = false) => {
    setOfficer(null);
    setStatus('unauthenticated');
    writeCachedOfficer(null);
    setActiveRoleState((prev) => {
      if (prev === 'department') {
        writeCachedRole(null);
        return null;
      }
      return prev;
    });
    lastVerifiedAtRef.current = Date.now();
    if (broadcast) channelRef.current?.postMessage({ type: 'unauthenticated' });
  }, []);

  const verifyCookie = useCallback(async () => {
    try {
      const res = await api.admin.me();
      applyAuthenticated(res.officer, false);
    } catch {
      applyUnauthenticated(false);
    }
  }, [applyAuthenticated, applyUnauthenticated]);

  useEffect(() => {
    void verifyCookie();

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (event: MessageEvent<{ type?: string; officer?: Officer }>) => {
        if (event.data?.type === 'authenticated' && event.data.officer) {
          applyAuthenticated(event.data.officer, false);
        } else if (event.data?.type === 'unauthenticated') {
          applyUnauthenticated(false);
        }
      };
    }

    function onVisibilityOrFocus() {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - lastVerifiedAtRef.current > 60_000) {
        void verifyCookie();
      }
    }

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      channelRef.current?.close();
      channelRef.current = null;
    };
  }, [applyAuthenticated, applyUnauthenticated, verifyCookie]);

  const setActiveRole = useCallback((role: WorkspaceRole | null) => {
    setActiveRoleState(role);
    writeCachedRole(role);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.admin.login(email, password);
      applyAuthenticated(res.officer, true);
      return res.officer;
    },
    [applyAuthenticated],
  );

  const logout = useCallback(async () => {
    try {
      await api.admin.logout();
    } finally {
      applyUnauthenticated(true);
    }
  }, [applyUnauthenticated]);

  const invalidate = useCallback(() => {
    applyUnauthenticated(true);
  }, [applyUnauthenticated]);

  const value = useMemo<SessionCtx>(
    () => ({ officer, status, activeRole, setActiveRole, login, logout, refresh: verifyCookie, invalidate }),
    [officer, status, activeRole, setActiveRole, login, logout, verifyCookie, invalidate],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession(): SessionCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}
