import fs from "node:fs";
import path from "node:path";
import { cachedFetch } from "@/lib/cache";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

const FEED_URL =
  process.env.WATER_LEVEL_FEED_URL ||
  "https://poskobanjir.dsdadki.web.id/datatmalaststatus.json";

function readSnapshot(): any[] | null {
  const snapshotPath = path.join(process.cwd(), "data", "water_level_snapshot.json");
  if (!fs.existsSync(snapshotPath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function normalizeAlert(raw: string): "Alert Level 1" | "Alert Level 2" | "Alert Level 3" | "Normal" {
  const lower = (raw || "").toLowerCase();
  if (lower.includes("siaga 1")) return "Alert Level 1";
  if (lower.includes("siaga 2")) return "Alert Level 2";
  if (lower.includes("siaga 3")) return "Alert Level 3";
  return "Normal";
}

export async function fetchWaterLevel(forceRefresh = false): Promise<ConnectorResponse> {
  return cachedFetch("water-level", 3 * 60 * 1000, forceRefresh, async () => {
    let rows: any[] | null = null;
    let usedFallback = false;

    try {
      const res = await fetch(FEED_URL, {
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        throw new Error(`Posko Banjir HTTP ${res.status}`);
      }
      const parsed = await res.json();
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error("Empty Posko Banjir payload");
      }
      rows = parsed;
    } catch (err) {
      rows = readSnapshot();
      if (!rows) throw err;
      usedFallback = true;
    }
    const records = (Array.isArray(rows) ? rows : [])
      .filter((r) => r.NAMA_PINTU_AIR && r.LATITUDE && r.LONGITUDE)
      .map((r) => {
        const currentCm = Math.round((Number(r.TINGGI_AIR || 0) / 10) * 10) / 10;
        const prevCm = Math.round((Number(r.TINGGI_AIR_SEBELUMNYA ?? r.TINGGI_AIR ?? 0) / 10) * 10) / 10;
        const deltaCm = Math.round((currentCm - prevCm) * 10) / 10;
        const alertStatus = normalizeAlert(String(r.STATUS_SIAGA || ""));
        const lat = Number(r.LATITUDE);
        const lon = Number(r.LONGITUDE);
        return {
          id: r.ID_PINTU_AIR,
          name: String(r.NAMA_PINTU_AIR).trim(),
          river: String(r.LOKASI || "—").trim(),
          region: String(r.FILE_EXPORT || "Greater Jakarta").trim(),
          water_level_cm: currentCm,
          previous_cm: prevCm,
          delta_cm: deltaCm,
          alert_status: alertStatus,
          coordinates: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
          latitude: lat,
          longitude: lon,
          observed_at: String(r.TANGGAL || "").replace("T", " "),
          cctv_url: String(r.CCTV_URL || ""),
        };
      });

    const critical = records.filter((r) => r.alert_status === "Alert Level 1" || r.alert_status === "Alert Level 2");
    const watch = records.filter((r) => r.alert_status === "Alert Level 3");
    const normal = records.filter((r) => r.alert_status === "Normal");

    const topTrend = [...records]
      .sort((a, b) => b.water_level_cm - a.water_level_cm)
      .map((r) => ({
        label: r.name.replace(/^P\.[AS]\.\s*/, "").slice(0, 18),
        current_cm: r.water_level_cm,
        previous_cm: r.previous_cm,
      }));

    const spatialPoints: SpatialPoint[] = records.map((r) => ({
      id: String(r.id),
      name: r.name,
      subtitle: `${r.river} · ${r.region}`,
      latitude: r.latitude,
      longitude: r.longitude,
      severity:
        r.alert_status === "Alert Level 1" || r.alert_status === "Alert Level 2"
          ? "critical"
          : r.alert_status === "Alert Level 3"
          ? "moderate"
          : "normal",
      metricLabel: "Water Level",
      metricValue: `${r.water_level_cm} cm (${r.alert_status})`,
      details: {
        River: r.river,
        Region: r.region,
        "Current (cm)": r.water_level_cm,
        "Previous (cm)": r.previous_cm,
        "Delta (cm)": r.delta_cm,
        Status: r.alert_status,
        "Observed At": r.observed_at,
      },
    }));

    return {
      status: "ok",
      id: "water-level",
      name: "Indonesia Water Level Monitoring (Katulampa & Greater Jakarta TMA)",
      source: usedFallback
        ? "Jakarta Water Resources Agency (Posko Banjir Snapshot Fallback)"
        : "Jakarta Water Resources Agency (Posko Banjir / TMA)",
      sourceUrl: "https://poskobanjir.dsdadki.web.id/datatmalaststatus.json",
      endpoint: "/api/v1/water-level",
      updatedAt: new Date().toISOString(),
      stale: usedFallback,
      total: records.length,
      kpis: [
        { label: "Total Stations", value: `${records.length} Stations`, subtitle: "Katulampa – Greater Jakarta", tone: "slate" },
        { label: "Alert Level 1 & 2", value: `${critical.length} Stations`, subtitle: "Critical Flood Risk", tone: "rose" },
        { label: "Alert Level 3", value: `${watch.length} Stations`, subtitle: "Rising Discharge Watch", tone: "amber" },
        { label: "Normal Status", value: `${normal.length} Stations`, subtitle: "Discharge Under Control", tone: "emerald" },
      ],
      columns: [
        { key: "name", label: "Station / Floodgate" },
        { key: "river", label: "River" },
        { key: "region", label: "Region" },
        { key: "water_level_cm", label: "Level (cm)", kind: "number" },
        { key: "delta_cm", label: "Delta (cm)", kind: "number" },
        { key: "alert_status", label: "Alert Status", kind: "badge" },
        { key: "coordinates", label: "GPS Coordinates", kind: "coords" },
        { key: "observed_at", label: "Observed At" },
        { key: "cctv_url", label: "CCTV", kind: "link" },
      ],
      records,
      trendTitle: "All Water Level Stations (Current vs Previous, cm)",
      trendSubtitle: "Live comparison across Katulampa and Greater Jakarta floodgates",
      trendKind: "bar",
      trendSeriesKeys: [
        { key: "current_cm", label: "Current (cm)", color: "#0060A9" },
        { key: "previous_cm", label: "Previous (cm)", color: "#94A3B8" },
      ],
      trendData: topTrend,
      spatialPoints,
    };
  });
}
