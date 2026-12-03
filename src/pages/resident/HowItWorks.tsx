import { ArrowRight, ChevronDown, PlusCircle, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { useI18n, type TKey } from '../../i18n';
import { useMeta, usePageTitle } from '../../lib/meta';

export default function HowItWorks() {
  const { t } = useI18n();
  const { meta } = useMeta();
  usePageTitle(t('nav.help'));

  const hotspotThreshold = meta?.hotspot.threshold ?? 3;
  const hotspotDays = meta?.hotspot.days ?? 7;

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div className="max-w-2xl">
          <p className="text-xs font-bold tracking-wider text-brand-700 uppercase">
            {t('landing.workflow.eyebrow')}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink sm:text-3xl">{t('landing.workflow.title')}</h1>
          <p className="mt-1.5 text-sm text-ink-soft sm:text-base">{t('landing.workflow.sub')}</p>
        </div>
        <Link to="/report" className="btn btn-primary btn-sm">
          <PlusCircle aria-hidden="true" className="size-4" />
          {t('home.cta.report')}
        </Link>
      </div>

      {/* 4-Stage Resolution Workflow */}
      <section aria-label={t('landing.workflow.eyebrow')}>
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(['s1', 's2', 's3', 's4'] as const).map((step, idx) => {
            const isResident = step === 's1' || step === 's4';
            return (
              <li key={step} className="card flex flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex size-8 items-center justify-center rounded-md bg-brand-50 font-mono text-sm font-bold tabular-nums text-brand-700">
                    0{idx + 1}
                  </span>
                  <span
                    className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                      isResident
                        ? 'border-brand-100 bg-brand-50 text-brand-700'
                        : 'border-line bg-canvas text-ink-soft'
                    }`}
                  >
                    {t(`landing.workflow.${step}.role` as TKey)}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-bold text-ink">{t(`landing.workflow.${step}.title` as TKey)}</h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">
                  {t(`landing.workflow.${step}.desc` as TKey)}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Automated Contamination Hotspot Callout */}
      <section className="card-tint flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 text-brand-700">
            <ShieldCheck aria-hidden="true" className="size-5 shrink-0" />
            <h2 className="text-base font-bold text-ink">{t('landing.hotspot.title')}</h2>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
            {t('landing.hotspot.body', { threshold: hotspotThreshold, days: hotspotDays })}
          </p>
        </div>
        <Link to="/status" className="btn btn-secondary btn-sm shrink-0 bg-surface">
          {t('nav.status')}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </section>

      {/* Governance & Privacy FAQ */}
      <section className="max-w-3xl" aria-labelledby="faq-heading">
        <p className="text-xs font-bold tracking-wider text-brand-700 uppercase">
          {t('landing.faq.eyebrow')}
        </p>
        <h2 id="faq-heading" className="mt-1 text-xl font-bold text-ink sm:text-2xl">
          {t('landing.faq.title')}
        </h2>

        <div className="mt-5 divide-y divide-line rounded-lg border border-line bg-surface">
          {(['1', '2', '3'] as const).map((n) => (
            <details key={n} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-ink hover:bg-canvas">
                <span>{t(`landing.faq.q${n}` as TKey)}</span>
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 shrink-0 text-brand-700 transition-transform duration-150 group-open:rotate-180"
                />
              </summary>
              <p className="bg-canvas/50 px-5 py-4 text-sm leading-relaxed text-ink-soft">
                {t(`landing.faq.a${n}` as TKey)}
              </p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
