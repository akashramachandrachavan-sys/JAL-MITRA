import { LoaderCircle, Phone, UserPlus } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { Lineman } from '../../../shared/types';
import { getTaluk, getUlb, VIJAYAPURA_TALUKS } from '../../../shared/vijayapura';
import { Field } from '../../components/Field';
import { Notice, Spinner } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { api, ApiClientError } from '../../lib/api';
import { usePageTitle } from '../../lib/meta';
import { useAsync } from '../../lib/use-async';
import { useDepartmentContext } from './DepartmentLayout';

export default function DepartmentStaff() {
  const { t, lang, formatNumber } = useI18n();
  const { officer, reloadLinemen, onUnauthenticated } = useDepartmentContext();
  usePageTitle(t('dept.staff.title'));

  const staff = useAsync(() => api.admin.linemen(true), [officer.email]);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [talukId, setTalukId] = useState(officer.taluk_id ?? VIJAYAPURA_TALUKS[0]!.id);
  const [ulbId, setUlbId] = useState(officer.ulb_id ?? '');
  const [adding, setAdding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [addedBanner, setAddedBanner] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    if (staff.error?.status === 401) onUnauthenticated();
  }, [staff.error, onUnauthenticated]);

  const selectedTaluk = getTaluk(talukId);
  const talukUlbs = selectedTaluk?.urban_bodies ?? [];

  async function onAdd(e: FormEvent) {
    e.preventDefault();
    if (adding) return;
    setFormError(null);
    setAddedBanner(false);

    const digits = phone.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (name.trim().length < 2 || !/^[6-9]\d{9}$/.test(digits)) {
      setFormError(t('err.VALIDATION'));
      return;
    }

    setAdding(true);
    try {
      await api.admin.createLineman({
        name: name.trim(),
        phone: digits,
        taluk_id: talukId,
        ulb_id: ulbId || null,
      });
      setName('');
      setPhone('');
      if (!officer.ulb_id) setUlbId('');
      setAddedBanner(true);
      staff.reload();
      reloadLinemen();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        onUnauthenticated();
        return;
      }
      const code = err instanceof ApiClientError ? err.code : 'INTERNAL';
      const key = `err.${code}` as TKey;
      setFormError(t(key) === key ? t('err.INTERNAL') : t(key));
    } finally {
      setAdding(false);
    }
  }

  async function onToggleActive(lineman: Lineman) {
    if (togglingId) return;
    setTogglingId(lineman.id);
    try {
      await api.admin.patchLineman(lineman.id, { active: !lineman.active });
      staff.reload();
      reloadLinemen();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) onUnauthenticated();
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{t('dept.staff.title')}</h1>
        <p className="mt-1 text-sm text-ink-soft">{t('dept.staff.sub')}</p>
      </div>

      {/* Add New Lineman Card */}
      <section className="card-tint p-5 sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <UserPlus aria-hidden="true" className="size-4 text-brand-700" />
          {t('dept.staff.addTitle')}
        </h2>

        <form onSubmit={(e) => void onAdd(e)} noValidate className="mt-4 space-y-4">
          {addedBanner && <Notice tone="ok" role="status" title={t('dept.staff.added')} />}
          {formError && <Notice tone="alert" role="alert">{formError}</Notice>}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={t('dept.staff.name')} required>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>

            <Field label={t('dept.staff.phone')} required>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={14}
                placeholder="9845012345"
                className="input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </Field>

            <Field label={t('dept.staff.taluk')} required>
              <select
                className="input"
                disabled={Boolean(officer.taluk_id)}
                value={talukId}
                onChange={(e) => {
                  setTalukId(e.target.value);
                  if (!officer.ulb_id) setUlbId('');
                }}
              >
                {VIJAYAPURA_TALUKS.filter((tk) => !officer.taluk_id || tk.id === officer.taluk_id).map((tk) => (
                  <option key={tk.id} value={tk.id}>
                    {lang === 'kn' ? tk.name_kn : tk.name_en}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('dept.staff.ulbOptional')} optionalLabel={t('common.optional')}>
              <select
                className="input"
                disabled={Boolean(officer.ulb_id)}
                value={ulbId}
                onChange={(e) => setUlbId(e.target.value)}
              >
                {!officer.ulb_id && <option value="">{t('dept.staff.allTalukOption')}</option>}
                {talukUlbs
                  .filter((u) => !officer.ulb_id || u.id === officer.ulb_id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {lang === 'kn' ? u.name_kn : u.name_en}
                    </option>
                  ))}
              </select>
            </Field>
          </div>

          <button type="submit" className="btn btn-primary btn-sm" disabled={adding}>
            {adding && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            {adding ? t('dept.staff.adding') : t('dept.staff.addBtn')}
          </button>
        </form>
      </section>

      {/* Staff Directory Table */}
      {staff.loading && !staff.data && <Spinner label={t('common.loading')} />}

      {staff.error && !staff.data && (
        <Notice tone="alert" role="alert" title={t('dept.loadError')}>
          <button type="button" className="btn btn-secondary btn-sm mt-2" onClick={staff.reload}>
            {t('common.retry')}
          </button>
        </Notice>
      )}

      {staff.data && staff.data.length === 0 && <Notice tone="info" title={t('dept.staff.empty')} />}

      {staff.data && staff.data.length > 0 && (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs font-semibold uppercase tracking-wide text-ink-soft">
                <tr>
                  <th className="px-5 py-3">{t('dept.staff.colName')}</th>
                  <th className="px-4 py-3">{t('dept.staff.colPhone')}</th>
                  <th className="px-4 py-3">{t('dept.staff.colArea')}</th>
                  <th className="px-4 py-3">{t('dept.staff.colWorkload')}</th>
                  <th className="px-4 py-3">{t('dept.staff.colStatus')}</th>
                  <th className="px-5 py-3 text-right">{t('dept.staff.colAction')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {staff.data.map((l) => {
                  const tk = getTaluk(l.taluk_id);
                  const foundUlb = l.ulb_id ? getUlb(l.ulb_id) : undefined;
                  return (
                    <tr key={l.id} className={!l.active ? 'bg-canvas/50 opacity-75' : ''}>
                      <td className="px-5 py-3.5 font-semibold text-ink">{l.name}</td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <a
                          href={`tel:${l.phone}`}
                          className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-brand-700 hover:underline"
                        >
                          <Phone aria-hidden="true" className="size-3.5" />
                          {l.phone}
                        </a>
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft">
                        <span className="font-medium text-ink">
                          {tk ? (lang === 'kn' ? tk.name_kn : tk.name_en) : l.taluk_id}
                        </span>
                        {foundUlb && (
                          <span className="block text-xs text-ink-faint">
                            {lang === 'kn' ? foundUlb.ulb.name_kn : foundUlb.ulb.name_en}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                            l.open_count > 0
                              ? 'border-brand-100 bg-brand-50 text-brand-700'
                              : 'border-line bg-canvas text-ink-faint'
                          }`}
                        >
                          {t('dept.staff.openCount', { n: formatNumber(l.open_count) })}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${
                            l.active
                              ? 'border-ok-200 bg-ok-50 text-ok-700'
                              : 'border-line bg-canvas text-ink-faint'
                          }`}
                        >
                          {l.active ? t('dept.staff.active') : t('dept.staff.inactive')}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={togglingId === l.id}
                          onClick={() => void onToggleActive(l)}
                          className="btn btn-secondary btn-sm"
                        >
                          {l.active ? t('dept.staff.deactivate') : t('dept.staff.activate')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
