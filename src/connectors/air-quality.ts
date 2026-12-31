import fs from "node:fs";
import path from "node:path";
import { cachedFetch } from "@/lib/cache";
import { INDONESIA_PROVINCES } from "@/lib/indonesia-provinces";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

interface OpenMeteoAirEntry {
  current?: {
    time?: string;
    pm10?: number;
    pm2_5?: number;
    carbon_monoxide?: number;
    nitrogen_dioxide?: number;
    sulphur_dioxide?: number;
    ozone?: number;
    us_aqi?: number;
  };
}

function classifyAqi(usAqi: number): {
  status: "Unhealthy" | "Sensitive Groups" | "Moderate" | "Good";
  severity: SpatialPoint["severity"];
} {
  if (usAqi >= 151) return { status: "Unhealthy", severity: "critical" };
  if (usAqi >= 101) return { status: "Sensitive Groups", severity: "high" };
  if (usAqi >= 51) return { status: "Moderate", severity: "moderate" };
  return { status: "Good", severity: "normal" };
}

function readSnapshot(): OpenMeteoAirEntry[] | null {
  const snapshotPath = path.join(process.cwd(), "data", "openmeteo_air_quality.json");
  if (!fs.existsSync(snapshotPath)) return null;
  try {
    return JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
  } catch {
    return null;
  }
}

export async function fetchIndonesiaAirQuality(forceRefresh = false): Promise<ConnectorResponse> {
  return cachedFetch("indonesia-air-quality", 10 * 60 * 1000, forceRefresh, async () => {
    const lats = INDONESIA_PROVINCES.map((p) => p.lat).join(",");
    const lons = INDONESIA_PROVINCES.map((p) => p.lon).join(",");
    const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lons}&current=pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,us_aqi&timezone=Asia%2FJakarta`;

    let entries: OpenMeteoAirEntry[] | null = null;
    let usedFallback = false;

    try {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error(`Open-Meteo HTTP ${res.status}`);
      const json = await res.json();
      if (!Array.isArray(json) || json.length === 0) {
        throw new Error("Invalid Open-Meteo Air Quality payload");
      }
      entries = json;
    } catch (err) {
      entries = readSnapshot();
      if (!entries) throw err;
      usedFallback = true;
    }

    const records: Record<string, any>[] = [];
    const spatialPoints: SpatialPoint[] = [];

    for (let i = 0; i < INDONESIA_PROVINCES.length; i++) {
      const prov = INDONESIA_PROVINCES[i];
      const cur = entries[i]?.current;
      if (!cur) continue;

      const usAqi = Math.round(Number(cur.us_aqi ?? 0));
      const pm25 = Number((Number(cur.pm2_5 ?? 0)).toFixed(1));
      const pm10 = Number((Number(cur.pm10 ?? 0)).toFixed(1));
      const ozone = Number((Number(cur.ozone ?? 0)).toFixed(1));
      const no2 = Number((Number(cur.nitrogen_dioxide ?? 0)).toFixed(1));
      const so2 = Number((Number(cur.sulphur_dioxide ?? 0)).toFixed(1));
      const co = Math.round(Number(cur.carbon_monoxide ?? 0));
      const observedAt = String(cur.time || "").replace("T", " ");
      const { status, severity } = classifyAqi(usAqi);

      records.push({
        province_code: prov.code,
        province_name: prov.name,
        us_aqi: usAqi,
        pm2_5: pm25,
        pm10,
        air_status: status,
        ozone,
        no2,
        so2,
        co,
        coordinates: `${prov.lat.toFixed(4)}, ${prov.lon.toFixed(4)}`,
        observed_at: observedAt,
        source_link: "https://air-quality-api.open-meteo.com/",
      });

      spatialPoints.push({
        id: prov.code,
        name: prov.name,
        subtitle: `Air Quality & Haze Monitor (${observedAt || "Live"})`,
        latitude: prov.lat,
        longitude: prov.lon,
        severity,
        metricLabel: "US AQI / PM2.5",
        metricValue: `AQI ${usAqi} · PM2.5 ${pm25} μg/m³ (${status})`,
        details: {
          Province: prov.name,
          "US AQI": usAqi,
          "PM2.5 (μg/m³)": pm25,
          "PM10 (μg/m³)": pm10,
          "Ozone (μg/m³)": ozone,
          "NO2 (μg/m³)": no2,
          "SO2 (μg/m³)": so2,
          "CO (μg/m³)": co,
          Status: status,
          "Observed At": observedAt,
        },
      });
    }

    records.sort((a, b) => b.us_aqi - a.us_aqi);

    const unhealthyCount = records.filter((r) => r.us_aqi >= 101).length;
    const moderateCount = records.filter((r) => r.us_aqi >= 51 && r.us_aqi < 101).length;
    const avgAqi = records.length
      ? Math.round(records.reduce((s, r) => s + r.us_aqi, 0) / records.length)
      : 0;
    const peak = records[0];

    const trendData = records.map((r) => ({
      label: r.province_name.replace(/^KEP\.\s+/, "").slice(0, 18),
      us_aqi: r.us_aqi,
      pm2_5: r.pm2_5,
    }));

    return {
      status: "ok",
      id: "indonesia-air-quality",
      name: "Indonesia Air Quality & PM2.5 / US AQI Monitor (38 Provinces)",
      source: usedFallback
        ? "Open-Meteo Air Quality API (Snapshot Fallback)"
        : "Open-Meteo Air Quality API (CAMS Global)",
      sourceUrl: "https://air-quality-api.open-meteo.com/",
      endpoint: "/api/v1/indonesia-air-quality",
      updatedAt: new Date().toISOString(),
      stale: usedFallback,
      total: records.length,
      kpis: [
        {
          label: "Monitored Provinces",
          value: `${records.length} Prov`,
          subtitle: "All Indonesian provincial zones",
          tone: "blue",
        },
        {
          label: "Elevated Risk (AQI >=101)",
          value: `${unhealthyCount} Prov`,
          subtitle: `${moderateCount} Moderate · Respiratory / ISPA watch`,
          tone: unhealthyCount > 0 ? "rose" : "emerald",
        },
        {
          label: "Highest US AQI",
          value: peak ? `AQI ${peak.us_aqi}` : "—",
          subtitle: peak ? `${peak.province_name} (PM2.5 ${peak.pm2_5} μg/m³)` : "—",
          tone: "amber",
        },
        {
          label: "National Mean AQI",
          value: `${avgAqi} US AQI`,
          subtitle: "Hourly atmospheric & wildfire haze feed",
          tone: "emerald",
        },
      ],
      columns: [
        { key: "province_name", label: "Province", kind: "text" },
        { key: "us_aqi", label: "US AQI", kind: "number" },
        { key: "pm2_5", label: "PM2.5 (μg/m³)", kind: "number" },
        { key: "pm10", label: "PM10 (μg/m³)", kind: "number" },
        { key: "air_status", label: "AQI Status", kind: "badge" },
        { key: "ozone", label: "O3 (μg/m³)", kind: "number" },
        { key: "coordinates", label: "GPS Coordinates", kind: "coords" },
        { key: "observed_at", label: "Observed At (WIB)", kind: "text" },
      ],
      records,
      trendTitle: `All ${records.length} Provinces by US AQI & PM2.5 Concentration`,
      trendSubtitle: "Current atmospheric pollutant index for wildfire haze & acute respiratory (ISPA) correlation",
      trendKind: "bar",
      trendSeriesKeys: [
        { key: "us_aqi", label: "US AQI", color: "#e11d48" },
        { key: "pm2_5", label: "PM2.5 (μg/m³)", color: "#f59e0b" },
      ],
      trendData,
      spatialPoints,
    };
  });
}
