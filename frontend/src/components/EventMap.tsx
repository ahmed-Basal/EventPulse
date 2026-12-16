'use client';

import React, { useEffect, useRef } from 'react';
import { EventSummary } from '@/lib/types';
import { formatEventDate, formatPrice } from '@/lib/api';

interface EventMapProps {
  events: EventSummary[];
  height?: string;
}

export function EventMap({ events, height = '440px' }: EventMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);

  useEffect(() => {
    let active = true;
    async function initMap() {
      if (!containerRef.current) return;
      const L = (await import('leaflet')).default;

      if (!document.getElementById('leaflet-css-cdn')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css-cdn';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      if (!active || !containerRef.current) return;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const validEvents = events.filter((e) => Number.isFinite(e.latitude) && Number.isFinite(e.longitude));
      const center: [number, number] = validEvents.length
        ? [validEvents[0].latitude, validEvents[0].longitude]
        : [40.7128, -74.006];

      const map = L.map(containerRef.current, { scrollWheelZoom: false }).setView(center, validEvents.length === 1 ? 12 : 3);
      mapRef.current = map;

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);

      const bounds: [number, number][] = [];
      for (const ev of validEvents) {
        const icon = L.divIcon({
          className: 'ep-map-pin',
          html: `<div style="width:16px;height:16px;border-radius:999px;background:#0d7a5f;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(0,0,0,0.35);"></div>`,
          iconSize: [16, 16],
          iconAnchor: [8, 8],
        });

        const marker = L.marker([ev.latitude, ev.longitude], { icon }).addTo(map);
        marker.bindPopup(
          `<div style="min-width:190px;padding:4px 2px;">
            <div style="font-weight:700;font-size:13px;margin-bottom:4px;">${ev.title.replace(/</g, '&lt;')}</div>
            <div style="font-size:12px;opacity:0.8;">${ev.venue.replace(/</g, '&lt;')}, ${ev.city.replace(/</g, '&lt;')}</div>
            <div style="font-size:12px;margin-top:4px;font-weight:600;">${formatEventDate(ev.date)} · ${formatPrice(ev.priceCents, ev.currency)}</div>
            <a href="/events/${ev.slug}" style="display:inline-block;margin-top:8px;color:#0d7a5f;font-weight:700;font-size:12px;text-decoration:none;">Open event →</a>
          </div>`,
        );
        bounds.push([ev.latitude, ev.longitude]);
      }

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 12 });
      }
    }

    initMap();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, [events]);

  return (
    <div
      ref={containerRef}
      style={{ height, borderColor: 'var(--ep-border)' }}
      className="w-full overflow-hidden rounded-2xl border"
    />
  );
}
