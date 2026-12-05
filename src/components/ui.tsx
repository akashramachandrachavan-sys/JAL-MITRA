import {
  Ban,
  Biohazard,
  CircleAlert,
  CircleCheck,
  Clock,
  DropletOff,
  Droplets,
  FlaskConical,
  Inbox,
  Info,
  Megaphone,
  MessageSquarePlus,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  Truck,
  Wind,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { DEPARTMENT_CATALOG, getTierLabel, type AuthorityTier, type DepartmentId } from '../../shared/departments';
import type { AdvisorySeverity, Category, FtkReading, Priority, PublicAdvisory, Status } from '../../shared/types';
import { getTaluk } from '../../shared/vijayapura';
import { useI18n, type TKey } from '../i18n';
import { DepartmentIcon } from './DepartmentIcons';

export const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  muddy_water: Droplets,
  bad_smell_taste: Wind,
  sewage_mixing: Biohazard,
  pipe_leak: Wrench,
  tank_contamination: FlaskConical,
  no_supply: DropletOff,
  other: MessageSquarePlus,
};

export function CategoryIcon({ category, className = 'size-5' }: { category: Category; className?: string }) {
  const Icon = CATEGORY_ICONS[category];
  return <Icon aria-hidden="true" className={className} strokeWidth={1.75} />;
}

const STATUS_STYLE: Record<Status, { icon: LucideIcon; classes: string }> = {
  reported: { icon: Inbox, classes: 'border-alert-200 bg-alert-50 text-alert-700' },
  in_progress: { icon: Wrench, classes: 'border-warn-200 bg-warn-50 text-warn-700' },
  resolved: { icon: CircleCheck, classes: 'border-brand-100 bg-brand-50 text-brand-700' },
  confirmed: { icon: ShieldCheck, classes: 'border-ok-200 bg-ok-50 text-ok-700' },
  rejected: { icon: Ban, classes: 'border-line bg-canvas text-ink-soft' },
};

export function StatusBadge({ status }: { status: Status }) {
  const { t } = useI18n();
  const { icon: Icon, classes } = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold whitespace-nowrap ${classes}`}
    >
      <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {t(`status.${status}` as TKey)}
    </span>
  );
}

const PRIORITY_STYLE: Record<Priority, string> = {
  critical: 'border-alert-200 bg-alert-50 text-alert-700',
  high: 'border-warn-200 bg-warn-50 text-warn-700',
  normal: 'border-line bg-canvas text-ink-soft',
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wide whitespace-nowrap ${PRIORITY_STYLE[priority]}`}
    >
      {priority === 'critical' && <ShieldAlert aria-hidden="true" className="size-3" strokeWidth={2.2} />}
      {t(`priority.${priority}` as TKey)}
    </span>
  );
}

export function SlaBadge({ slaDueAt, status }: { slaDueAt: string; status: Status }) {
  const { t } = useI18n();
  if (status !== 'reported' && status !== 'in_progress') return null;

  const diffMs = new Date(slaDueAt).getTime() - Date.now();
  const absHours = Math.max(1, Math.round(Math.abs(diffMs) / 3_600_000));
  const overdue = diffMs < 0;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap ${
        overdue
          ? 'border-alert-200 bg-alert-50 text-alert-700'
          : absHours <= 6
            ? 'border-warn-200 bg-warn-50 text-warn-700'
            : 'border-brand-100 bg-brand-50 text-brand-700'
      }`}
    >
      <Clock aria-hidden="true" className="size-3" strokeWidth={2} />
      {overdue ? t('sla.overdue', { h: absHours }) : t('sla.dueIn', { h: absHours })}
    </span>
  );
}

const ADVISORY_META: Record<AdvisorySeverity, { icon: LucideIcon; classes: string; tagKey: TKey }> = {
  boil_water: {
    icon: TriangleAlert,
    classes: 'border-alert-200 bg-alert-50 text-alert-700',
    tagKey: 'advisory.sev.boil_water',
  },
  tanker_supply: {
    icon: Truck,
    classes: 'border-brand-100 bg-brand-50 text-brand-800',
    tagKey: 'advisory.sev.tanker_supply',
  },
  advisory: {
    icon: Megaphone,
    classes: 'border-warn-200 bg-warn-50 text-warn-700',
    tagKey: 'advisory.sev.advisory',
  },
};

export function AdvisoryBanner({ advisory, compact = false }: { advisory: PublicAdvisory; compact?: boolean }) {
  const { lang, t, formatDate } = useI18n();
  const meta = ADVISORY_META[advisory.severity];
  const Icon = meta.icon;
  const taluk = getTaluk(advisory.taluk_id);
  const title = lang === 'kn' ? advisory.title_kn || advisory.title_en : advisory.title_en;
  const body = lang === 'kn' ? advisory.body_kn || advisory.body_en : advisory.body_en;

  return (
    <div role="status" className={`flex gap-3 rounded-lg border ${compact ? 'p-3.5' : 'p-4'} ${meta.classes}`}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2} />
      <div className="min-w-0 flex-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-white/80 px-1.5 py-0.5 text-[0.6875rem] font-semibold uppercase tracking-wide">
            {t(meta.tagKey)}
          </span>
          {taluk && <span className="text-xs font-medium opacity-85">{lang === 'kn' ? taluk.name_kn : taluk.name_en}</span>}
          <span className="text-xs opacity-75">· {formatDate(advisory.created_at)}</span>
        </div>
        <p className="mt-1 font-semibold">{title}</p>
        <p className="mt-0.5 text-ink-soft">{body}</p>
        {!compact && (
          <p className="mt-1.5 text-xs text-ink-faint">
            {t('advisory.issuedBy', { name: advisory.published_by })}
          </p>
        )}
      </div>
    </div>
  );
}

export function FtkCard({ ftk }: { ftk: FtkReading }) {
  const { t } = useI18n();
  const hasAny =
    ftk.ph !== null || ftk.chlorine_ppm !== null || ftk.turbidity !== null || Boolean(ftk.lab_sample_id);
  if (!hasAny) return null;

  return (
    <div className="rounded-lg border border-brand-100 bg-canvas p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-700">
        <FlaskConical aria-hidden="true" className="size-4" strokeWidth={2} />
        {t('ftk.title')}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {ftk.ph !== null && (
          <div className="rounded-md border border-line bg-surface px-3 py-2">
            <dt className="text-xs text-ink-faint">{t('ftk.ph')}</dt>
            <dd className="mt-0.5 text-base font-bold tabular-nums text-ink">{ftk.ph.toFixed(1)}</dd>
          </div>
        )}
        {ftk.chlorine_ppm !== null && (
          <div className="rounded-md border border-line bg-surface px-3 py-2">
            <dt className="text-xs text-ink-faint">{t('ftk.chlorine')}</dt>
            <dd className="mt-0.5 text-base font-bold tabular-nums text-ink">
              {ftk.chlorine_ppm.toFixed(2)} <span className="text-xs font-normal text-ink-faint">mg/L</span>
            </dd>
          </div>
        )}
        {ftk.turbidity !== null && (
          <div className="rounded-md border border-line bg-surface px-3 py-2">
            <dt className="text-xs text-ink-faint">{t('ftk.turbidity')}</dt>
            <dd className="mt-0.5 text-sm font-bold text-ink">{t(`ftk.turbidity.${ftk.turbidity}` as TKey)}</dd>
          </div>
        )}
        {ftk.lab_sample_id && (
          <div className="rounded-md border border-line bg-surface px-3 py-2">
            <dt className="text-xs text-ink-faint">{t('ftk.labId')}</dt>
            <dd className="mt-0.5 truncate font-mono text-xs font-semibold text-ink">{ftk.lab_sample_id}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

type NoticeTone = 'alert' | 'warn' | 'ok' | 'info';

const NOTICE_STYLE: Record<NoticeTone, { icon: LucideIcon; classes: string }> = {
  alert: { icon: TriangleAlert, classes: 'border-alert-200 bg-alert-50 text-alert-700' },
  warn: { icon: CircleAlert, classes: 'border-warn-200 bg-warn-50 text-warn-700' },
  ok: { icon: CircleCheck, classes: 'border-ok-200 bg-ok-50 text-ok-700' },
  info: { icon: Info, classes: 'border-brand-100 bg-brand-50 text-brand-800' },
};

export function Notice({
  tone,
  title,
  children,
  role,
}: {
  tone: NoticeTone;
  title?: string;
  children?: ReactNode;
  role?: 'alert' | 'status';
}) {
  const { icon: Icon, classes } = NOTICE_STYLE[tone];
  return (
    <div role={role} className={`flex gap-3 rounded-lg border p-4 ${classes}`}>
      <Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={2} />
      <div className="min-w-0 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-1 text-ink-soft' : ''}>{children}</div>}
      </div>
    </div>
  );
}

const DEPT_CLASSES: Record<DepartmentId, string> = {
  ulb_water: 'border-[#bfdbfe] bg-[#eff6ff] text-[#1d4ed8]',
  rdwsd_gp: 'border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]',
  water_lab: 'border-[#fde68a] bg-[#fffbeb] text-[#b45309]',
  ugd_sanitation: 'border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]',
};

export function DepartmentBadge({
  department,
  compact = false,
}: {
  department: DepartmentId;
  compact?: boolean;
}) {
  const { lang } = useI18n();
  const info = DEPARTMENT_CATALOG[department];
  const label = compact
    ? lang === 'kn'
      ? info.short_kn
      : info.short_en
    : lang === 'kn'
      ? info.name_kn
      : info.name_en;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold ${DEPT_CLASSES[department]}`}
    >
      <DepartmentIcon department={department} className="size-3.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export function TierBadge({ tier }: { tier: AuthorityTier }) {
  const { lang } = useI18n();
  const classes =
    tier === 3
      ? 'border-alert-200 bg-alert-50 text-alert-700'
      : tier === 2
        ? 'border-warn-200 bg-warn-50 text-warn-700'
        : 'border-line bg-canvas text-ink-soft';
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap ${classes}`}>
      {getTierLabel(tier, lang)}
    </span>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-12 text-ink-soft">
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-line-strong border-t-brand-700"
      />
      <span className="text-sm">{label}</span>
    </div>
  );
}
