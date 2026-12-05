import { ArrowLeft, Eye, EyeOff, LoaderCircle, Lock, ShieldCheck } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Brand, LanguageToggle } from '../../components/Brand';
import { Field } from '../../components/Field';
import { Notice } from '../../components/ui';
import { useI18n, type TKey } from '../../i18n';
import { ApiClientError } from '../../lib/api';
import { useMeta, usePageTitle } from '../../lib/meta';
import { useSession } from '../../lib/session';

const isValidEmail = (value: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim());

export default function DepartmentLogin() {
  const { t, lang } = useI18n();
  const { meta } = useMeta();
  const { officer, status, login } = useSession();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  usePageTitle(t('dept.login.title'));

  const rawNext = searchParams.get('next') ?? '';
  const safeNext = rawNext.startsWith('/department') && !rawNext.startsWith('//') ? rawNext : '/department';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const errorSummaryRef = useRef<HTMLDivElement>(null);

  if (status === 'authenticated' && officer) {
    return <Navigate to={safeNext} replace />;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);

    const trimmedEmail = email.trim().toLowerCase();
    const nextEmailErr = !isValidEmail(trimmedEmail) ? t('dept.login.invalid') : null;
    const nextPassErr = password.length === 0 ? t('dept.login.invalid') : null;
    setEmailError(nextEmailErr);
    setPasswordError(nextPassErr);

    if (nextEmailErr || nextPassErr) {
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      void navigate(safeNext, { replace: true });
    } catch (err) {
      const code = err instanceof ApiClientError ? err.code : 'INTERNAL';
      const key = `err.${code}` as TKey;
      setFormError(t(key) === key ? t('err.INTERNAL') : t(key));
      requestAnimationFrame(() => errorSummaryRef.current?.focus());
    } finally {
      setSubmitting(false);
    }
  }

  const village = meta ? (lang === 'kn' ? meta.district.kn : meta.district.en) : undefined;
  const isLocalPreview =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  function fillDevAccount(devEmail: string) {
    setEmail(devEmail);
    setPassword('JalMitra@2026');
    setEmailError(null);
    setPasswordError(null);
    setFormError(null);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <header className="border-b border-line bg-surface">
        <div className="page-shell flex h-16 items-center justify-between gap-3">
          <Link to="/" aria-label={t('portal.resident')}>
            <Brand subtitle={village} />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle />
          </div>
        </div>
      </header>

      <main id="main" className="page-shell flex-1 py-6 sm:py-8">
        <div className="grid w-full items-start gap-8 lg:grid-cols-[1.1fr_0.9fr] xl:gap-14">
          {/* Left column: Light-blue department operations brief */}
          <div className="card-tint p-7 sm:p-9">
            <Link
              to="/"
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line bg-surface px-4 py-2 text-base font-semibold text-brand-700 shadow-2xs transition-colors hover:border-brand-600 hover:bg-brand-50 hover:text-brand-800"
            >
              <ArrowLeft aria-hidden="true" className="size-4.5" />
              <span>{t('portal.resident')}</span>
            </Link>

            <h1 className="mt-5 text-2xl font-bold sm:text-3xl">{t('dept.login.title')}</h1>
            <p className="mt-2 text-base text-ink-soft">{t('gateway.department.desc')}</p>

            <ul className="mt-6 space-y-3 border-t border-line pt-6 text-sm text-ink-soft">
              <li className="flex items-start gap-2.5">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-700" />
                <span>{t('landing.workflow.s2.desc')}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-700" />
                <span>{t('landing.workflow.s3.desc')}</span>
              </li>
            </ul>

            {isLocalPreview && (
              <div className="mt-6 rounded-lg border border-brand-100 bg-surface p-4 text-xs">
                <p className="font-semibold text-brand-700">{t('dept.login.devAccounts')}</p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => fillDevAccount('pdo@jalmitra.local')}
                    className="rounded-md border border-line bg-canvas p-2.5 text-left transition-colors hover:border-brand-600"
                  >
                    <p className="font-mono font-semibold text-ink">pdo@jalmitra.local</p>
                    <p className="mt-0.5 text-ink-soft">{t('dept.login.devDistrict')}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDevAccount('bagewadi@jalmitra.local')}
                    className="rounded-md border border-line bg-canvas p-2.5 text-left transition-colors hover:border-brand-600"
                  >
                    <p className="font-mono font-semibold text-ink">bagewadi@jalmitra.local</p>
                    <p className="mt-0.5 text-ink-soft">{t('dept.login.devDistrict')}</p>
                  </button>
                </div>
                <p className="mt-3 font-semibold text-brand-700">{t('dept.login.devWings')}</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {[
                    { email: 'kuwsdb@jalmitra.local', label: 'KUWSDB / Municipal Water' },
                    { email: 'rdwsd@jalmitra.local', label: 'RDWSD & GP (Rural)' },
                    { email: 'lab@jalmitra.local', label: 'Water Quality Lab (JJM)' },
                    { email: 'ugd@jalmitra.local', label: 'UGD & Sanitation Wing' },
                  ].map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => fillDevAccount(acct.email)}
                      className="rounded-md border border-line bg-canvas p-2 text-left transition-colors hover:border-brand-600"
                    >
                      <p className="font-mono text-[11px] font-semibold text-ink">{acct.email}</p>
                      <p className="mt-0.5 text-[11px] text-ink-soft">{acct.label}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right column: Sign-in form */}
          <div className="card p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <Lock aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </span>
              <div>
                <h2 id="dept-login-heading" className="text-xl font-bold">
                  {t('dept.login.title')}
                </h2>
                <p className="text-sm text-ink-soft">{t('dept.login.sub')}</p>
              </div>
            </div>

            <form
              onSubmit={(e) => void onSubmit(e)}
              method="post"
              action="/api/admin/login"
              noValidate
              aria-labelledby="dept-login-heading"
              className="mt-6 space-y-5"
            >
              <div ref={errorSummaryRef} tabIndex={-1} className="outline-none">
                {formError && (
                  <Notice tone="alert" role="alert">
                    {formError}
                  </Notice>
                )}
              </div>

              <Field label={t('dept.login.email')} required error={emailError}>
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  maxLength={254}
                  className="input"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                  }}
                  onBlur={() => {
                    if (email && !isValidEmail(email)) setEmailError(t('dept.login.invalid'));
                  }}
                />
              </Field>

              <Field label={t('dept.login.password')} required error={passwordError}>
                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    enterKeyHint="done"
                    maxLength={200}
                    className="input pe-12"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (passwordError) setPasswordError(null);
                    }}
                  />
                  <button
                    type="button"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? t('dept.login.hide') : t('dept.login.show')}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute inset-y-1 end-1 inline-flex w-10 items-center justify-center rounded-md text-ink-soft hover:bg-canvas hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff aria-hidden="true" className="size-4" />
                    ) : (
                      <Eye aria-hidden="true" className="size-4" />
                    )}
                  </button>
                </div>
              </Field>

              <button type="submit" className="btn btn-primary w-full" disabled={submitting}>
                {submitting && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
                {submitting ? t('dept.login.submitting') : t('dept.login.submit')}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
