import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Category } from '../../shared/types';
import en from './en.json';
import kn from './kn.json';

export type Lang = 'en' | 'kn';
export type TKey = keyof typeof en;

// Compile-time guarantee that Kannada has exactly the same keys as English.
const dictionaries: Record<Lang, Record<TKey, string>> = { en, kn };

const STORAGE_KEY = 'jm_lang';

interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggle: () => void;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
  category: (c: Category) => string;
  formatDate: (iso: string, withTime?: boolean) => string;
  formatNumber: (n: number) => string;
}

const Ctx = createContext<I18n | null>(null);

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'kn') return saved;
  } catch {
    /* storage may be unavailable (private mode) */
  }
  return navigator.language?.toLowerCase().startsWith('kn') ? 'kn' : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = dictionaries[lang];
    const locale = lang === 'kn' ? 'kn-IN' : 'en-IN';
    const t: I18n['t'] = (key, vars) => {
      const template = dict[key] ?? en[key] ?? key;
      return vars ? template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`)) : template;
    };
    return {
      lang,
      setLang,
      toggle: () => setLang(lang === 'en' ? 'kn' : 'en'),
      t,
      category: (c) => t(`cat.${c}` as TKey),
      formatDate: (iso, withTime = false) =>
        new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
          timeZone: 'Asia/Kolkata',
        }).format(new Date(iso)),
      formatNumber: (n) => new Intl.NumberFormat(locale).format(n),
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
