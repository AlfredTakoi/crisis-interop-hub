import fs from "node:fs";
import path from "node:path";
import { cachedFetch } from "@/lib/cache";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

const USGS_INDONESIA_URL =
  "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=100&minlatitude=-11&maxlatitude=6.5&minlongitude=94.5&maxlongitude=141.5&minmagnitude=3.5";

interface UsgsFeature {
  id: string;
  properties: {
    mag?: number;
    place?: string;
    time?: number;
    url?: string;
    alert?: string | null;
    tsunami?: number;
    felt?: number | null;
    magType?: string;
    status?: string;
  };
  geometry: {
    coordinates?: [number, number, number]; // [lon, lat, depthKm]
  };
}

function classifyQuake(mag: number, tsunami: number): {
  tier: "Critical (M6.0+ / Tsunami)" | "Significant (M5.0+)" | "Moderate (M4.5+)" | "Minor (M3.5–4.4)";
  severity: SpatialPoint["severity"];
} {
  if (mag >= 6.0 || tsunami === 1) {
    return { tier: "Critical (M6.0+ / Tsunami)", severity: "critical" };
  }
  if (mag >= 5.0) return { tier: "Significant (M5.0+)", severity: "high" };
  if (mag >= 4.5) return { tier: "Moderate (M4.5+)", severity: "moderate" };
  return { tier: "Minor (M3.5–4.4)", severity: "normal" };
}

function formatWib(ms?: number): string {
  if (!ms) return "—";
  try {
    return new Date(ms + 7 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 19) + " WIB";
  } catch {
    return "—";
  }
}

function readSnapshot(): { features?: UsgsFeature[] } | null {
  const snapshotPath = path.join(process.cwd(), "data", "usgs_indonesia_quakes.json");
  if (!fs.existsSync(snapshotPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
  } catch {
    return null;
  }
}

export async function fetchIndonesiaEarthquakes(forceRefresh = false): Promise<ConnectorResponse> {
  return cachedFetch("indonesia-earthquakes", 5 * 60 * 1000, forceRefresh, async () => {
    let payload: { features?: UsgsFeature[] } | null = null;
    let usedFallback = false;

    try {
      const res = await fetch(USGS_INDONESIA_URL, {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
      payload = await res.json();
      if (!Array.isArray(payload?.features)) throw new Error("Invalid USGS GeoJSON");
    } catch (err) {
      payload = readSnapshot();
      if (!payload?.features) throw err;
      usedFallback = true;
    }

    const features = payload.features || [];
    const records: Record<string, any>[] = [];
    const spatialPoints: SpatialPoint[] = [];

    for (const f of features) {
      const coords = f.geometry?.coordinates;
      if (!coords || coords.length < 2) continue;
      const lon = Number(coords[0]);
      const lat = Number(coords[1]);
      const depthKm = Number((coords[2] ?? 0).toFixed(1));
      const mag = Number((f.properties?.mag ?? 0).toFixed(1));
      const tsunami = Number(f.properties?.tsunami ?? 0);
      const place = String(f.properties?.place || "Indonesia Region").trim();
      const observedAt = formatWib(f.properties?.time);
      const { tier, severity } = classifyQuake(mag, tsunami);

      records.push({
        event_id: f.id,
        place,
        magnitude: mag,
        depth_km: depthKm,
        hazard_tier: tier,
        tsunami_flag: tsunami === 1 ? "Tsunami Watch" : "No",
        felt_reports: f.properties?.felt ?? 0,
        coordinates: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
        observed_at: observedAt,
        event_url: String(f.properties?.url || "https://earthquake.usgs.gov/"),
      });

      spatialPoints.push({
        id: f.id,
        name: `M ${mag} — ${place}`,
        subtitle: `Depth ${depthKm} km · ${observedAt}`,
        latitude: lat,
        longitude: lon,
        severity,
        metricLabel: "Magnitude / Depth",
        metricValue: `M ${mag} · ${depthKm} km (${tier})`,
        details: {
          Location: place,
          Magnitude: `M ${mag} (${f.properties?.magType || "—"})`,
          "Depth (km)": depthKm,
          "Hazard Tier": tier,
          "Tsunami Flag": tsunami === 1 ? "Yes (Tsunami Watch)" : "No",
          "Felt Reports": f.properties?.felt ?? 0,
          "Occurred (WIB)": observedAt,
        },
      });
    }

    const significantCount = records.filter((r) => r.magnitude >= 5.0).length;
    const shallowCount = records.filter((r) => r.depth_km < 30).length;
    const strongest = [...records].sort((a, b) => b.magnitude - a.magnitude)[0];

    const trendData = [...records]
      .sort((a, b) => b.magnitude - a.magnitude)
      .slice(0, 15)
      .map((r) => ({
        label: r.place.replace(/^.*?of\s+/i, "").replace(/,\s*Indonesia$/i, "").slice(0, 16),
        magnitude: r.magnitude,
      }));

    return {
      status: "ok",
      id: "indonesia-earthquakes",
      name: "Indonesia Seismic & Earthquake Early Warning Feed (USGS M3.5+)",
      source: usedFallback
        ? "USGS Earthquake Hazards Program (Indonesia BBox Snapshot)"
        : "USGS Earthquake Hazards Program (Indonesia BBox)",
      sourceUrl: "https://earthquake.usgs.gov/fdsnws/event/1/",
      endpoint: "/api/v1/indonesia-earthquakes",
      updatedAt: new Date().toISOString(),
      stale: usedFallback,
      total: records.length,
      kpis: [
        {
          label: "Recent Events (M3.5+)",
          value: `${records.length} Quakes`,
          subtitle: "Latest seismic events in Indonesia bbox",
          tone: "blue",
        },
        {
          label: "Significant (M5.0+)",
          value: `${significantCount} Quakes`,
          subtitle: "High structural & health infrastructure impact",
          tone: significantCount > 0 ? "rose" : "emerald",
        },
        {
          label: "Strongest Event",
          value: strongest ? `M ${strongest.magnitude}` : "—",
          subtitle: strongest ? strongest.place : "—",
          tone: "amber",
        },
        {
          label: "Shallow Quakes (<30 km)",
          value: `${shallowCount} Events`,
          subtitle: "Elevated surface shaking & aftershock risk",
          tone: "slate",
        },
      ],
      columns: [
        { key: "place", label: "Epicenter Location", kind: "text" },
        { key: "magnitude", label: "Mag", kind: "number" },
        { key: "depth_km", label: "Depth (km)", kind: "number" },
        { key: "hazard_tier", label: "Hazard Tier", kind: "badge" },
        { key: "tsunami_flag", label: "Tsunami", kind: "badge" },
        { key: "coordinates", label: "GPS Coordinates", kind: "coords" },
        { key: "observed_at", label: "Time (WIB)", kind: "text" },
        { key: "event_url", label: "Detail", kind: "link" },
      ],
      records,
      trendTitle: "Top 15 Strongest Recent Earthquakes in Indonesia",
      trendSubtitle: "Magnitude (M3.5+) comparison for structural damage & emergency medical deployment",
      trendKind: "bar",
      trendSeriesKeys: [{ key: "magnitude", label: "Magnitude (M)", color: "#dc2626" }],
      trendData,
      spatialPoints,
    };
  });
}
