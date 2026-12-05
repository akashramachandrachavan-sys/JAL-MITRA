import type { DepartmentId } from '../../shared/departments';

interface IconProps {
  className?: string;
}

/** Municipal Water Wing: pressurized distribution pipe + control valve + water drop */
export function MunicipalWaterIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M7 4h10M12 4v4M4 11h16v3H4v-3Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 8.2c-2.6 0-4.5 1.9-4.5 4.3 0 2.5 2 4.3 4.5 4.3s4.5-1.8 4.5-4.3c0-2.4-1.9-4.3-4.5-4.3Z"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path
        d="M12 15.2c1.75 2.05 2.65 3.35 2.65 4.55a2.65 2.65 0 1 1-5.3 0c0-1.2.9-2.5 2.65-4.55Z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** RDWSD & Gram Panchayat: elevated village overhead water tank (OHT) on support pillars */
export function RuralTankIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <rect
        x="5"
        y="4"
        width="14"
        height="7.5"
        rx="2"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path d="M5.5 8h13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M8 11.5 6.5 20M16 11.5 17.5 20M12 11.5V20M7.2 15.5h9.6"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Water Quality & Public Health Lab: Erlenmeyer laboratory flask with meniscus & graduation marks */
export function WaterLabIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path
        d="M9.5 3.5h5M10 3.5v4.6L5.3 16.4A2.5 2.5 0 0 0 7.45 20h9.1a2.5 2.5 0 0 0 2.15-3.6L14 8.1V3.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.8 14.2c1.6-.9 3.3.7 5.2 0 1.8-.65 3.4-.55 5.2.15l1.1 2a1.7 1.7 0 0 1-1.5 2.55H7.2a1.7 1.7 0 0 1-1.5-2.55l1.1-2.15Z"
        fill="currentColor"
        fillOpacity="0.18"
      />
      <path d="M12.5 11.5h2M13 9.2h1.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/** UGD & Sanitation Wing: underground drainage conduit & access grate */
export function UgdSewerIcon({ className = 'size-5' }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M4 7h16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <rect
        x="7.5"
        y="4"
        width="9"
        height="3"
        rx="1"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path
        d="M3.5 13.5h5.2a3.5 3.5 0 0 1 6.6 0h5.2M3.5 18.5h17"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="12"
        cy="14.5"
        r="2.2"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}

export function DepartmentIcon({
  department,
  className = 'size-5',
}: {
  department: DepartmentId;
  className?: string;
}) {
  if (department === 'ulb_water') return <MunicipalWaterIcon className={className} />;
  if (department === 'rdwsd_gp') return <RuralTankIcon className={className} />;
  if (department === 'water_lab') return <WaterLabIcon className={className} />;
  return <UgdSewerIcon className={className} />;
}

/** KPI Icons matching clean soft-tinted civic dashboard style */
export function KpiPendingClockIcon({ className = 'size-7' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <circle cx="14" cy="14" r="10.5" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.75" />
      <path d="M14 8.75V14l3.5 2.25" stroke="#B45309" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KpiResolvedCheckIcon({ className = 'size-7' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <circle cx="14" cy="14" r="10.5" fill="#D1FAE5" stroke="#059669" strokeWidth="1.75" />
      <path d="m9.75 14.25 2.85 2.85 5.65-6.1" stroke="#047857" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function KpiOverdueAlertIcon({ className = 'size-7' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <path
        d="M12.37 5.2a1.88 1.88 0 0 1 3.26 0l8.08 14.12A1.88 1.88 0 0 1 22.08 22H5.92a1.88 1.88 0 0 1-1.63-2.68L12.37 5.2Z"
        fill="#FEE2E2"
        stroke="#DC2626"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M14 10.75v4.5" stroke="#B91C1C" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="14" cy="18.25" r="1" fill="#B91C1C" />
    </svg>
  );
}

export function KpiCriticalPulseIcon({ className = 'size-7' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <path
        d="M14 3.75 22 7.2v6.15c0 4.95-3.42 9.25-8 10.9-4.58-1.65-8-5.95-8-10.9V7.2l8-3.45Z"
        fill="#FFEDD5"
        stroke="#C2410C"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M14 9.75v4.5" stroke="#9A3412" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="14" cy="17.25" r="1" fill="#9A3412" />
    </svg>
  );
}

export function KpiScheduleIcon({ className = 'size-7' }: IconProps) {
  return (
    <svg viewBox="0 0 28 28" fill="none" aria-hidden="true" className={className}>
      <rect x="4.5" y="6.25" width="19" height="17.25" rx="3" fill="#DBEAFE" stroke="#2563EB" strokeWidth="1.75" />
      <path d="M9.5 4v4M18.5 4v4M4.5 11.25h19" stroke="#1D4ED8" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10.5 16.5h7M14 14v5" stroke="#1D4ED8" strokeWidth="1.65" strokeLinecap="round" />
    </svg>
  );
}
