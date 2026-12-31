"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, Crosshair } from "lucide-react";
import type { SpatialPoint } from "@/lib/types";

const SEVERITY_COLORS: Record<SpatialPoint["severity"], string> = {
  critical: "#e11d48",
  high: "#ea580c",
  moderate: "#d97706",
  normal: "#0060a9",
  low: "#64748b",
};

interface Props {
  points: SpatialPoint[];
  onSelectPoint?: (point: SpatialPoint | null) => void;
}

export default function SpatialMapView({ points, onSelectPoint }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const [selected, setSelected] = useState<SpatialPoint | null>(points[0] || null);

  useEffect(() => {
    setSelected(points[0] || null);
  }, [points]);

  useEffect(() => {
    let active = true;

    async function initMap() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }

      const map = L.map(containerRef.current, {
        center: [-2.5, 118.0],
        zoom: 5,
      });
      mapRef.current = map;

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
        maxZoom: 18,
      }).addTo(map);

      const bounds: [number, number][] = [];
      for (const pt of points) {
        if (!Number.isFinite(pt.latitude) || !Number.isFinite(pt.longitude)) continue;
        bounds.push([pt.latitude, pt.longitude]);
        const color = SEVERITY_COLORS[pt.severity] || "#0060a9";
        const marker = L.circleMarker([pt.latitude, pt.longitude], {
          radius: points.length > 200 ? 5 : 8,
          fillColor: color,
          color: "#ffffff",
          weight: 1.5,
          opacity: 1,
          fillOpacity: 0.85,
        }).addTo(map);

        marker.bindTooltip(`<b>${pt.name}</b><br/>${pt.metricValue}`, { direction: "top" });
        marker.on("click", () => {
          setSelected(pt);
          onSelectPoint?.(pt);
        });
      }

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [24, 24], maxZoom: 11 });
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 10);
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
  }, [points, onSelectPoint]);

  if (!points || points.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-10 text-center text-xs text-slate-500">
        No spatial coordinates available for this dataset.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div ref={containerRef} className="h-[420px] w-full" />
        <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          <span className="font-semibold text-slate-700">Click any marker to inspect location details</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-rose-600" /> Critical / High Risk</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-600" /> Moderate / Watch</span>
          <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-[#0060A9]" /> Normal / Telemetry</span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between">
        {selected ? (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#0060A9]">
                  Selected Location
                </div>
                <h4 className="mt-0.5 text-sm font-bold text-slate-900">{selected.name}</h4>
                {selected.subtitle && <p className="text-xs text-slate-500">{selected.subtitle}</p>}
              </div>
              <MapPin className="h-5 w-5 text-[#0060A9] shrink-0" />
            </div>

            <div className="rounded-lg border border-blue-100 bg-blue-50/60 p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {selected.metricLabel}
              </div>
              <div className="mt-0.5 text-base font-bold text-[#0060A9]">{selected.metricValue}</div>
            </div>

            <dl className="divide-y divide-slate-100 text-xs">
              {Object.entries(selected.details || {}).map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-2 py-1.5">
                  <dt className="text-slate-500">{k}</dt>
                  <dd className="font-semibold text-slate-800 text-right">{v ?? "—"}</dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 py-1.5">
                <dt className="text-slate-500">Coordinates</dt>
                <dd className="font-mono text-[11px] text-slate-700">
                  {selected.latitude.toFixed(4)}, {selected.longitude.toFixed(4)}
                </dd>
              </div>
            </dl>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center text-xs text-slate-400">
            <Crosshair className="h-6 w-6 mb-2" />
            Select a marker on the map to inspect its indicators.
          </div>
        )}
        <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
          Showing {points.length.toLocaleString()} georeferenced points
        </div>
      </div>
    </div>
  );
}
