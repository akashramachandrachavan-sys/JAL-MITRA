import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import type { Meta } from '../../shared/types';
import { api } from './api';
import { useAsync } from './use-async';

interface MetaCtx {
  meta: Meta | null;
  loading: boolean;
  failed: boolean;
  reload: () => void;
}

const Ctx = createContext<MetaCtx | null>(null);

export function MetaProvider({ children }: { children: ReactNode }) {
  const { data, loading, error, reload } = useAsync(() => api.meta(), []);

  const value = useMemo<MetaCtx>(
    () => ({ meta: data, loading: Boolean(loading), failed: Boolean(error) && !data, reload }),
    [data, loading, error, reload],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useMeta(): MetaCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useMeta must be used inside <MetaProvider>');
  return ctx;
}

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Jal Mitra (Vijayapura)`;
  }, [title]);
}

export const telHref = (phone: string) => `tel:${phone.replace(/[^+\d]/g, '')}`;
