import { TICKET_PATTERN } from '../../shared/types';

// Reports a resident filed from THIS device. Only ticket ids and non-sensitive labels are stored.
const KEY = 'jm_recent_reports';
const MAX = 8;

export interface RecentReport {
  ticket: string;
  category: string;
  createdAt: string;
}

export function loadRecent(): RecentReport[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (r): r is RecentReport =>
          typeof r === 'object' &&
          r !== null &&
          typeof (r as RecentReport).ticket === 'string' &&
          TICKET_PATTERN.test((r as RecentReport).ticket) &&
          typeof (r as RecentReport).category === 'string' &&
          typeof (r as RecentReport).createdAt === 'string',
      )
      .slice(0, MAX);
  } catch {
    return [];
  }
}

export function saveRecent(report: RecentReport): void {
  try {
    const next = [report, ...loadRecent().filter((r) => r.ticket !== report.ticket)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: the ticket id is still shown on screen */
  }
}
