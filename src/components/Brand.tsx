import { Languages } from 'lucide-react';
import { useI18n } from '../i18n';

export function Brand({ subtitle }: { subtitle?: string }) {
  const { t } = useI18n();
  return (
    <span className="flex items-center gap-3">
      <svg aria-hidden="true" viewBox="0 0 32 32" className="size-9 shrink-0">
        <rect width="32" height="32" rx="7" fill="#1360d6" />
        <path d="M16 6.5c-3.2 4.3-6.5 7.9-6.5 12a6.5 6.5 0 0 0 13 0c0-4.1-3.3-7.7-6.5-12Z" fill="#fff" />
      </svg>
      <span className="leading-tight">
        <span className="block text-base font-bold tracking-tight text-ink">{t('app.name')}</span>
        {subtitle && <span className="block text-xs text-ink-faint">{subtitle}</span>}
      </span>
    </span>
  );
}

export function LanguageToggle() {
  const { toggle, t, lang } = useI18n();
  return (
    <button type="button" onClick={toggle} aria-label={t('lang.switchLabel')} className="btn btn-secondary btn-sm">
      <Languages aria-hidden="true" className="size-4" />
      <span lang={lang === 'en' ? 'kn' : 'en'}>{t('lang.other')}</span>
    </button>
  );
}
