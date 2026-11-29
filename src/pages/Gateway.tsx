import { ArrowLeft, ArrowRight, Building2, Droplets, LogOut, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { Brand, LanguageToggle } from '../components/Brand';
import { useI18n, type TKey } from '../i18n';
import { useMeta, usePageTitle } from '../lib/meta';
import { loadRecent } from '../lib/recent';
import { useSession } from '../lib/session';

/**
 * Second page (`/portal`): Full-width role selection gateway on pure white + Razorpay light-blue surfaces.
 */
export default function Gateway() {
  const { t, lang } = useI18n();
  const { meta } = useMeta();
  const { officer, logout, setActiveRole } = useSession();
  usePageTitle(t('gateway.heading'));

  const village = meta ? (lang === 'kn' ? meta.district.kn : meta.district.en) : undefined;
  const savedCount = loadRecent().length;

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="border-b border-line bg-surface">
        <div className="page-shell flex h-16 items-center justify-between">
          <Link to="/" aria-label={t('gateway.backOverview')}>
            <Brand subtitle={village} />
          </Link>
          <LanguageToggle />
        </div>
      </header>

      <main id="main" className="page-shell flex-1 py-10 sm:py-14">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('gateway.backOverview')}
        </Link>

        <h1 className="mt-4 text-3xl font-bold sm:text-4xl">{t('gateway.heading')}</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">{t('app.tagline')}</p>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {/* Resident card */}
          <div className="card-tint flex flex-col p-7 sm:p-8">
            <span className="flex size-12 items-center justify-center rounded-lg border border-brand-100 bg-surface text-brand-700">
              <Droplets aria-hidden="true" className="size-6" strokeWidth={1.75} />
            </span>
            <h2 className="mt-5 text-2xl font-bold">{t('gateway.resident.title')}</h2>
            <p className="mt-2 flex-1 text-base text-ink-soft">{t('gateway.resident.desc')}</p>
            {savedCount > 0 && (
              <p className="mt-4 inline-flex w-fit items-center rounded-md border border-brand-100 bg-surface px-3 py-1 text-xs font-semibold text-brand-700">
                {t('gateway.resident.savedCount', { n: savedCount })}
              </p>
            )}
            <Link
              to="/resident"
              onClick={() => setActiveRole('resident')}
              className="btn btn-primary mt-6 w-full justify-between"
            >
              {t('gateway.resident.cta')}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>

          {/* Department card (session-aware) */}
          <div className={`card flex flex-col p-7 sm:p-8 ${officer ? 'border-brand-600 bg-brand-50/40' : ''}`}>
            <span className="flex size-12 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Building2 aria-hidden="true" className="size-6" strokeWidth={1.75} />
            </span>
            <h2 className="mt-5 text-2xl font-bold">{t('gateway.department.title')}</h2>
            <p className="mt-2 flex-1 text-base text-ink-soft">{t('gateway.department.desc')}</p>

            {officer ? (
              <div className="mt-5 space-y-3">
                <p className="flex items-center gap-2 rounded-md border border-ok-200 bg-ok-50 px-3 py-2 text-xs font-semibold text-ok-700">
                  <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">
                    {t('gateway.department.signedInAs', { name: officer.full_name, role: officer.designation })}
                  </span>
                </p>
                <div className="flex gap-2.5">
                  <Link
                    to="/department"
                    onClick={() => setActiveRole('department')}
                    className="btn btn-primary flex-1 justify-between"
                  >
                    {t('gateway.department.openQueue')}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="btn btn-secondary px-4"
                    aria-label={t('dept.logout')}
                    title={t('dept.logout')}
                  >
                    <LogOut aria-hidden="true" className="size-4" />
                  </button>
                </div>
              </div>
            ) : (
              <Link to="/department/login" className="btn btn-secondary mt-6 w-full justify-between">
                {t('gateway.department.cta')}
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            )}
          </div>
        </div>

        {/* 4-stage quick summary strip filling the lower viewport cleanly */}
        <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label={t('landing.workflow.eyebrow')}>
          {(['s1', 's2', 's3', 's4'] as const).map((step, i) => (
            <div key={step} className="card p-4">
              <span className="font-mono text-xs font-bold text-brand-700">0{i + 1}</span>
              <h3 className="mt-1 text-sm font-bold">{t(`landing.workflow.${step}.title` as TKey)}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                {t(`landing.workflow.${step}.desc` as TKey)}
              </p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-line bg-canvas py-6">
        <p className="page-shell text-xs text-ink-faint">{t('common.disclaimer')}</p>
      </footer>
    </div>
  );
}
