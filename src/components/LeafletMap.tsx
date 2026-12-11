import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed } from 'lucide-react';
import type { ItemReport } from '../types/findquest';

interface LeafletMapProps {
  reports?: ItemReport[];
  selectedReportId?: string | null;
  onSelectReport?: (report: ItemReport) => void;
  pickerMode?: boolean;
  pickedCoords?: { lat: number; lng: number } | null;
  onPickCoords?: (lat: number, lng: number) => void;
  center?: [number, number];
  zoom?: number;
  className?: string;
}

function createPinIcon(color: string, label: string, selected: boolean) {
  const size = selected ? 36 : 28;
  const ring = selected ? '0 0 0 6px rgba(99, 102, 241, 0.25),' : '';
  return L.divIcon({
    className: 'findquest-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
    html: `<div style="
      width:${size}px;
      height:${size}px;
      border-radius:9999px;
      background:${color};
      border:2.5px solid #ffffff;
      box-shadow:${ring} 0 6px 14px rgba(15, 23, 42, 0.28);
      display:flex;
      align-items:center;
      justify-content:center;
      color:#ffffff;
      font-family:'Outfit',sans-serif;
      font-weight:700;
      font-size:${selected ? 13 : 11}px;
      transition:transform 160ms ease;
    ">${label}</div>`,
  });
}

function getMarkerAppearance(report: ItemReport) {
  if (report.status === 'REUNITED') {
    return { color: '#4F46E5', label: 'R' };
  }
  if (report.type === 'LOST') {
    return { color: '#E11D48', label: 'L' };
  }
  return { color: '#059669', label: 'F' };
}

export function LeafletMap({
  reports = [],
  selectedReportId,
  onSelectReport,
  pickerMode = false,
  pickedCoords = null,
  onPickCoords,
  center = [37.7749, -122.4194],
  zoom = 12,
  className = 'w-full h-[460px]',
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const pickerMarkerRef = useRef<L.Marker | null>(null);
  const hasFittedRef = useRef(false);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] = pickedCoords
      ? [pickedCoords.lat, pickedCoords.lng]
      : center;

    const map = L.map(el, {
      center: initialCenter,
      zoom,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      pickerMarkerRef.current = null;
      hasFittedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Click handler for pickerMode
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode || !onPickCoords) return;

    const handleMapClick = (e: L.LeafletMouseEvent) => {
      onPickCoords(e.latlng.lat, e.latlng.lng);
    };

    map.on('click', handleMapClick);
    return () => {
      map.off('click', handleMapClick);
    };
  }, [pickerMode, onPickCoords]);

  // Update picker pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pickerMode) return;

    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.remove();
      pickerMarkerRef.current = null;
    }

    if (pickedCoords) {
      const marker = L.marker([pickedCoords.lat, pickedCoords.lng], {
        icon: createPinIcon('#4F46E5', 'P', true),
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onPickCoords?.(pos.lat, pos.lng);
      });

      pickerMarkerRef.current = marker;
    }
  }, [pickerMode, pickedCoords, onPickCoords]);

  // Render report markers
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || pickerMode) return;

    group.clearLayers();
    const validCoords: [number, number][] = [];

    for (const report of reports) {
      if (typeof report.latitude !== 'number' || typeof report.longitude !== 'number') {
        continue;
      }
      const coords: [number, number] = [report.latitude, report.longitude];
      validCoords.push(coords);

      const { color, label } = getMarkerAppearance(report);
      const isSelected = report.id === selectedReportId;
      const marker = L.marker(coords, {
        icon: createPinIcon(color, label, isSelected),
        zIndexOffset: isSelected ? 500 : 0,
      });

      const typeLabel =
        report.status === 'REUNITED'
          ? 'Reunited'
          : report.type === 'LOST'
            ? 'Lost'
            : 'Found';

      const popupEl = document.createElement('div');
      popupEl.className = 'min-w-[180px] space-y-1.5';
      popupEl.innerHTML = `
        <div style="font-size:11px;font-weight:600;color:${color};">${typeLabel} · ${escapeHtml(report.category)}</div>
        <div style="font-weight:700;font-size:14px;color:#0f172a;line-height:1.25;">${escapeHtml(report.title)}</div>
        <div style="font-size:12px;color:#475569;">${escapeHtml(report.locationName)}</div>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'View details';
      btn.style.cssText =
        'margin-top:6px;padding:5px 10px;border-radius:8px;background:#0f172a;color:#ffffff;font-size:12px;font-weight:600;border:none;cursor:pointer;width:100%;';
      btn.onclick = () => onSelectReport?.(report);
      popupEl.appendChild(btn);

      marker.bindPopup(popupEl);
      marker.on('click', () => {
        onSelectReport?.(report);
      });

      marker.addTo(group);
      if (isSelected) {
        map.panTo(coords, { animate: true });
      }
    }

    if (!hasFittedRef.current && validCoords.length > 0) {
      if (validCoords.length === 1) {
        map.setView(validCoords[0], 14);
      } else {
        const bounds = L.latLngBounds(validCoords);
        map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
      }
      hasFittedRef.current = true;
    }
  }, [reports, selectedReportId, onSelectReport, pickerMode]);

  const handleLocateMe = () => {
    if (!navigator.geolocation || !mapRef.current) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        mapRef.current?.setView([lat, lng], 15, { animate: true });
        if (pickerMode && onPickCoords) {
          onPickCoords(lat, lng);
        }
      },
      () => {
        // Silently ignore denied geolocation
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-white/80 ${className}`}>
      <div ref={containerRef} className="w-full h-full" />
      <button
        type="button"
        onClick={handleLocateMe}
        title="Center map on your current location"
        className="absolute top-3 right-3 z-[400] prism-glass-strong px-3 py-2 rounded-xl text-xs font-semibold text-slate-800 hover:text-indigo-700 flex items-center gap-1.5 shadow-md transition-colors cursor-pointer"
      >
        <LocateFixed className="w-4 h-4" />
        <span className="hidden sm:inline">My Location</span>
      </button>
    </div>
  );
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
