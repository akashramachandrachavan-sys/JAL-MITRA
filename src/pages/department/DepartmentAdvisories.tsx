import { AlertTriangle, CheckCircle2, LoaderCircle, Megaphone } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { LIMITS, type AdvisorySeverity, type HotspotAlert, type PublicAdvisory } from '../../../shared/types';
import { formatLocationLabel, getTaluk, VIJAYAPURA_TALUKS } from '../../../shared/vijayapura';
import { Field } from '../../components/Field';
import { AdvisoryBanner, Notice, Spinner } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError } from '../../lib/api';
import { useMeta, usePageTitle } from '../../lib/meta';
import { useAsync } from '../../lib/use-async';
import { useDepartmentContext } from './DepartmentLayout';

export default function DepartmentAdvisories() {
  const { t, lang, category, formatDate } = useI18n();
  const { meta } = useMeta();
  const { officer, onUnauthenticated } = useDepartmentContext();
  const [searchParams] = useSearchParams();
  usePageTitle(t('dept.adv.title'));

  const overview = useAsync(() => api.admin.overview(), [officer.email]);
  const advisories = useAsync(() => api.admin.advisories(), [officer.email]);

  const defaultTaluk = officer.taluk_id ?? searchParams.get('taluk') ?? VIJAYAPURA_TALUKS[0]!.id;
  const [talukId, setTalukId] = useState(defaultTaluk);
  const [locationKey, setLocationKey] = useState(searchParams.get('location') ?? '');
  const [severity, setSeverity] = useState<AdvisorySeverity>('boil_water');
  const [titleEn, setTitleEn] = useState('');
  const [titleKn, setTitleKn] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [bodyKn, setBodyKn] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [publishedBanner, setPublishedBanner] = useState(false);

  const [clearingId, setClearingId] = useState<string | null>(null);
  const [clearanceNote, setClearanceNote] = useState('');
  const [clearError, setClearError] = useState<string | null>(null);
  const [clearingBusy, setClearingBusy] = useState(false);

  useEffect(() => {
    if (overview.error?.status === 401 || advisories.error?.status === 401) {
      onUnauthenticated();
    }
  }, [overview.error, advisories.error, onUnauthenticated]);

  function prefillFromHotspot(alert: HotspotAlert) {
    const locEn = formatLocationLabel(alert, 'en');
    const locKn = formatLocationLabel(alert, 'kn');
    setTalukId(alert.taluk_id);
    setLocationKey(alert.location_key);
    setSeverity('boil_water');
    setTitleEn(`Boil water advisory — ${locEn.primary} (${locEn.secondary})`);
    setTitleKn(`ನೀರು ಕುದಿಸುವ ಸೂಚನೆ — ${locKn.primary} (${locKn.secondary})`);
    setBodyEn(
      `${alert.recent} open contamination complaints reported in ${locEn.primary}. Boil drinking water for 10 minutes until pipeline flushing and chlorination are verified.`,
    );
    setBodyKn(
      `${locKn.primary} ಪ್ರದೇಶದಲ್ಲಿ ${alert.recent} ಕಲುಷಿತ ನೀರಿನ ದೂರುಗಳು ದಾಖಲಾಗಿವೆ. ಪೈಪ್‌ಲೈನ್ ಫ್ಲಶಿಂಗ್ ಮತ್ತು ಕ್ಲೋರಿನೇಶನ್ ಪೂರ್ಣಗೊಳ್ಳುವವರೆಗೆ ಕುಡಿಯುವ ನೀರನ್ನು 10 ನಿಮಿಷ ಕುದಿಸಿ ಬಳಸಿ.`,
    );
    setPublishedBanner(false);
    setFormError(null);
  }

  async function onPublish(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);
    setPublishedBanner(false);

    if (titleEn.trim().length < 5 || bodyEn.trim().length < 10) {
      setFormError(t('err.VALIDATION'));
      return;
    }

    setSubmitting(true);
    try {
      await api.admin.createAdvisory({
        taluk_id: talukId,
        location_key: locationKey.trim() || null,
        severity,
        title_en: titleEn.trim(),
        title_kn: titleKn.trim() || null,
        body_en: bodyEn.trim(),
        body_kn: bodyKn.trim() || null,
      });
      setTitleEn('');
      setTitleKn('');
      setBodyEn('');
      setBodyKn('');
      setLocationKey('');
      setPublishedBanner(true);
      advisories.reload();
      overview.reload();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        onUnauthenticated();
        return;
      }
      const code = err instanceof ApiClientError ? err.code : 'INTERNAL';
      const key = `err.${code}` as TKey;
      setFormError(t(key) === key ? t('err.INTERNAL') : t(key));
    } finally {
      setSubmitting(false);
    }
  }

  async function onClearAdvisory(adv: PublicAdvisory) {
    if (clearingBusy) return;
    setClearError(null);
    if (clearanceNote.trim().length < 5) {
      setClearError(t('dept.detail.remarkHint'));
      return;
    }
    setClearingBusy(true);
    try {
      await api.admin.clearAdvisory(adv.id, clearanceNote.trim());
      setClearingId(null);
      setClearanceNote('');
      advisories.reload();
      overview.reload();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        onUnauthenticated();
        return;
      }
      const code = err instanceof ApiClientError ? err.code : 'INTERNAL';
      const key = `err.${code}` as TKey;
      setClearError(t(key) === key ? t('err.INTERNAL') : t(key));
    } finally {
      setClearingBusy(false);
    }
  }

  const activeList = (advisories.data ?? []).filter((a) => a.active);
  const clearedList = (advisories.data ?? []).filter((a) => !a.active);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t('dept.adv.title')}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t('dept.adv.sub')}</p>
      </div>

      {/* Auto-detected Hotspots with 1-click Pre-fill */}
      {overview.data && overview.data.alerts.length > 0 && (
        <section className="card p-5">
          <h2 className="flex items-center gap-2 text-base font-bold text-alert-700">
            <AlertTriangle aria-hidden="true" className="size-4" />
            {t('dept.overview.hotspotsTitle')}
          </h2>
          <ul className="mt-3 space-y-2.5">
            {overview.data.alerts.map((alert) => {
              const loc = formatLocationLabel(alert, lang);
              return (
                <li
                  key={alert.location_key}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-alert-200 bg-alert-50 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-alert-700">
                      {loc.primary} · {loc.secondary}
                    </p>
                    <p className="text-xs text-ink-soft">
                      {t('dept.alerts.row', {
                        location: loc.primary,
                        count: alert.recent,
                        days: meta?.hotspot.days ?? 7,
                      })}
                      {alert.top_category ? ` · ${category(alert.top_category)}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/department/queue?location=${encodeURIComponent(alert.location_key)}&status=open`}
                      className="btn btn-secondary btn-sm"
                    >
                      {t('dept.overview.inspectQueue')}
                    </Link>
                    <button
                      type="button"
                      onClick={() => prefillFromHotspot(alert)}
                      className="btn btn-primary btn-sm"
                    >
                      {t('dept.overview.publishAdvisory')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="grid gap-8 xl:grid-cols-[1fr_1.1fr]">
        {/* Left: Publish Official Advisory Form */}
        <section className="card-tint p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Megaphone aria-hidden="true" className="size-4 text-brand-700" />
            {t('dept.adv.formTitle')}
          </h2>

          <form onSubmit={(e) => void onPublish(e)} noValidate className="mt-4 space-y-4">
            {publishedBanner && <Notice tone="ok" role="status" title={t('dept.adv.published')} />}
            {formError && <Notice tone="alert" role="alert">{formError}</Notice>}

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('dept.adv.taluk')} required>
                <select
                  className="input"
                  disabled={Boolean(officer.taluk_id)}
                  value={talukId}
                  onChange={(e) => setTalukId(e.target.value)}
                >
                  {VIJAYAPURA_TALUKS.filter((tk) => !officer.taluk_id || tk.id === officer.taluk_id).map((tk) => (
                    <option key={tk.id} value={tk.id}>
                      {lang === 'kn' ? tk.name_kn : tk.name_en}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={t('dept.adv.severity')} required>
                <select
                  className="input"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as AdvisorySeverity)}
                >
                  <option value="boil_water">{t('advisory.sev.boil_water')}</option>
                  <option value="tanker_supply">{t('advisory.sev.tanker_supply')}</option>
                  <option value="advisory">{t('advisory.sev.advisory')}</option>
                </select>
              </Field>
            </div>

            <Field label={t('dept.adv.locationOptional')} optionalLabel={t('common.optional')}>
              <input
                type="text"
                maxLength={120}
                className="input"
                placeholder="ulb:vijayapura-cc:w12"
                value={locationKey}
                onChange={(e) => setLocationKey(e.target.value)}
              />
            </Field>

            <Field label={t('dept.adv.titleEn')} required>
              <input
                type="text"
                required
                minLength={5}
                maxLength={LIMITS.advisoryTitle}
                className="input"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
              />
            </Field>

            <Field label={t('dept.adv.titleKn')} optionalLabel={t('common.optional')}>
              <input
                type="text"
                maxLength={LIMITS.advisoryTitle}
                className="input"
                value={titleKn}
                onChange={(e) => setTitleKn(e.target.value)}
              />
            </Field>

            <Field label={t('dept.adv.bodyEn')} required>
              <textarea
                required
                minLength={10}
                maxLength={LIMITS.advisoryBody}
                rows={3}
                className="input"
                value={bodyEn}
                onChange={(e) => setBodyEn(e.target.value)}
              />
            </Field>

            <Field label={t('dept.adv.bodyKn')} optionalLabel={t('common.optional')}>
              <textarea
                maxLength={LIMITS.advisoryBody}
                rows={3}
                className="input"
                value={bodyKn}
                onChange={(e) => setBodyKn(e.target.value)}
              />
            </Field>

            <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
              {submitting && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
              {submitting ? t('dept.adv.publishing') : t('dept.adv.publish')}
            </button>
          </form>
        </section>

        {/* Right: Active & Cleared Advisories */}
        <div className="space-y-6">
          <section className="space-y-3">
            <h2 className="text-base font-bold text-ink">
              {t('dept.adv.activeList')} ({activeList.length})
            </h2>

            {advisories.loading && !advisories.data && <Spinner label={t('common.loading')} />}

            {advisories.data && activeList.length === 0 && (
              <Notice tone="info" title={t('dept.overview.noAdvisories')} />
            )}

            {activeList.map((adv) => (
              <div key={adv.id} className="space-y-2 rounded-lg border border-line bg-surface p-3">
                <AdvisoryBanner advisory={adv} />
                {clearingId === adv.id ? (
                  <div className="space-y-3 rounded-md border border-line bg-canvas p-3.5">
                    {clearError && <Notice tone="alert" role="alert">{clearError}</Notice>}
                    <Field
                      label={t('dept.adv.clearNoteLabel')}
                      required
                      hint={t('dept.adv.clearNoteHint')}
                    >
                      <textarea
                        rows={2}
                        className="input"
                        maxLength={LIMITS.remark}
                        value={clearanceNote}
                        onChange={(e) => setClearanceNote(e.target.value)}
                      />
                    </Field>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={clearingBusy}
                        onClick={() => void onClearAdvisory(adv)}
                        className="btn btn-primary btn-sm"
                      >
                        {clearingBusy && <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />}
                        {t('dept.adv.confirmClear')}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setClearingId(null);
                          setClearanceNote('');
                          setClearError(null);
                        }}
                        className="btn btn-secondary btn-sm"
                      >
                        {t('common.cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setClearingId(adv.id);
                        setClearanceNote('');
                        setClearError(null);
                      }}
                      className="btn btn-secondary btn-sm"
                    >
                      <CheckCircle2 aria-hidden="true" className="size-4 text-ok-700" />
                      {t('dept.adv.clearBtn')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </section>

          {clearedList.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wide text-ink-soft">
                {t('dept.adv.clearedList')} ({clearedList.length})
              </h2>
              <ul className="space-y-2.5">
                {clearedList.map((adv) => {
                  const tk = getTaluk(adv.taluk_id);
                  return (
                    <li key={adv.id} className="rounded-lg border border-line bg-canvas p-4 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {lang === 'kn' ? adv.title_kn || adv.title_en : adv.title_en}
                        </span>
                        <span className="rounded border border-ok-200 bg-ok-50 px-2 py-0.5 text-xs font-semibold text-ok-700">
                          {t('dept.adv.clearedBadge')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-faint">
                        {tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : adv.taluk_id} · {adv.cleared_at ? formatDate(adv.cleared_at, true) : ''}
                      </p>
                      {adv.clearance_note && (
                        <p className="mt-2 rounded bg-surface px-3 py-2 text-xs text-ink-soft">
                          {adv.clearance_note}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
