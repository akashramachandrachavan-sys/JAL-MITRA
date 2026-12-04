import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import type { AdminReportSummary } from '../../../shared/types';
import { formatLocationLabel, getTaluk, VIJAYAPURA_CENTER } from '../../../shared/vijayapura';
import { useI18n, type TKey } from '../../i18n';

interface ReportMapProps {
  reports: AdminReportSummary[];
  selectedTalukId?: string;
  heightClass?: string;
  onSelectTicket: (ticket: string) => void;
}

/**
 * Interactive OpenStreetMap view of Vijayapura District complaints.
 *  - Solid markers indicate exact resident GPS pins (`gps_exact: true`).
 *  - Dashed-ring markers indicate approximate ULB/Tsaluk centroid pins (`gps_exact: false`).
 *  - Popup contents are built strictly with DOM nodes (`textContent`) so DOM-based XSS is impossible.
 */
export function ReportMap({
  reports,
  selectedTalukId,
  heightClass = 'h-[34rem]',
  onSelectTicket,
}: ReportMapProps) {
  const { t, lang, category } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const callbackRef = useRef(onSelectTicket);
  callbackRef.current = onSelectTicket;

  const pinned = reports.filter(
    (r): r is AdminReportSummary & { lat: number; lng: number } => r.lat !== null && r.lng !== null,
  );
  const unpinnedCount = reports.length - pinned.length;

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [VIJAYAPURA_CENTER[0], VIJAYAPURA_CENTER[1]],
      zoom: 10,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const r of pinned) {
      const approx = r.gps_exact ? 'false' : 'true';
      const icon = L.divIcon({
        className: '',
        html: `<span class="jm-marker" data-status="${r.status}" data-approx="${approx}"></span>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const loc = formatLocationLabel(r, lang);
      const marker = L.marker([r.lat, r.lng], {
        icon,
        title: `${r.ticket_id} · ${loc.primary}`,
      });

      const wrapper = document.createElement('div');
      wrapper.className = 'space-y-1 text-sm';

      const head = document.createElement('div');
      head.className = 'flex items-center justify-between gap-2';

      const code = document.createElement('p');
      code.className = 'font-mono font-bold';
      code.textContent = r.ticket_id;

      const pinType = document.createElement('span');
      pinType.className = 'text-[11px] text-ink-faint';
      pinType.textContent = r.gps_exact ? t('dept.map.exactBadge') : t('dept.map.approxBadge');

      head.append(code, pinType);

      const issue = document.createElement('p');
      issue.className = 'font-medium';
      issue.textContent = `${category(r.category)} · ${t(`priority.${r.priority}` as TKey)}`;

      const wardLine = document.createElement('p');
      wardLine.className = 'text-xs text-ink-soft';
      wardLine.textContent = `${loc.primary} · ${loc.secondary}`;

      const statusLine = document.createElement('p');
      statusLine.className = 'text-xs font-semibold text-brand-700';
      statusLine.textContent = t(`status.${r.status}` as TKey);

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'btn btn-primary btn-sm mt-2 w-full';
      openBtn.textContent = r.ticket_id;
      openBtn.addEventListener('click', () => callbackRef.current(r.ticket_id));

      wrapper.append(head, issue, wardLine, statusLine, openBtn);
      marker.bindPopup(wrapper, { closeButton: true });
      marker.addTo(group);
    }

    if (pinned.length > 0) {
      const bounds = L.latLngBounds(pinned.map((p) => [p.lat, p.lng] as [number, number]));
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 14 });
    } else if (selectedTalukId) {
      const tk = getTaluk(selectedTalukId);
      if (tk) map.setView([tk.lat, tk.lng], 12);
    } else {
      map.setView([VIJAYAPURA_CENTER[0], VIJAYAPURA_CENTER[1]], 10);
    }
  }, [pinned, selectedTalukId, category, lang, t]);

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        role="region"
        aria-label={t('dept.map.label')}
        className={`card z-0 w-full overflow-hidden ${heightClass}`}
      />
      {unpinnedCount > 0 && (
        <p className="text-xs text-ink-faint">{t('dept.map.noGps', { n: unpinnedCount })}</p>
      )}
    </div>
  );
}
