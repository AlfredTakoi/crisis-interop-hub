import fs from "node:fs";
import path from "node:path";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

let cachedSnapshot: any = null;

function loadSnapshot() {
  if (cachedSnapshot) return cachedSnapshot;
  const filePath = path.join(process.cwd(), "data", "indonesia_pos_duga_air.json");
  const raw = fs.readFileSync(filePath, "utf8");
  cachedSnapshot = JSON.parse(raw);
  return cachedSnapshot;
}

export async function fetchPosDugaAir(params?: { province?: string }): Promise<ConnectorResponse> {
  const snap = loadSnapshot();
  const all: any[] = Array.isArray(snap.stations) ? snap.stations : [];
  const provFilter = (params?.province || "").trim().toLowerCase();

  const filtered = provFilter && provFilter !== "all"
    ? all.filter((s) => String(s.province || "").toLowerCase() === provFilter)
    : all;

  const records = filtered.map((s) => ({
    id: s.id || String(s.objectid || ""),
    name: s.name || "Unnamed Station",
    watershed: s.watershed || s.river_region || "—",
    manager: s.manager || "PUPR",
    province: s.province || "Indonesia",
    location_detail: [s.village, s.district, s.regency].filter(Boolean).join(", ") || "—",
    station_type: s.station_type || "Manual",
    coordinates:
      typeof s.latitude === "number" && typeof s.longitude === "number"
        ? `${s.latitude.toFixed(4)}, ${s.longitude.toFixed(4)}`
        : "—",
    latitude: s.latitude,
    longitude: s.longitude,
    updated_at: String(s.updated_at || "").replace("T", " ").slice(0, 19),
  }));

  const provinces = new Set(records.map((r) => r.province).filter(Boolean));
  const telemetry = records.filter((r) => String(r.station_type).toLowerCase().includes("telemetri"));
  const automatic = records.filter((r) => String(r.station_type).toLowerCase().includes("otomatik"));

  const byProvinceMap = new Map<string, { total: number; telemetry: number }>();
  for (const r of records) {
    const p = r.province || "Unknown";
    const entry = byProvinceMap.get(p) || { total: 0, telemetry: 0 };
    entry.total += 1;
    if (String(r.station_type).toLowerCase().includes("telemetri")) entry.telemetry += 1;
    byProvinceMap.set(p, entry);
  }
  const topProvinces = Array.from(byProvinceMap.entries())
    .sort((a, b) => b[1].total - a[1].total)
    .slice(0, 15)
    .map(([label, counts]) => ({
      label,
      total_stations: counts.total,
      telemetry_stations: counts.telemetry,
    }));

  const spatialPoints: SpatialPoint[] = records
    .filter((r) => typeof r.latitude === "number" && typeof r.longitude === "number")
    .map((r) => {
      const isTel = String(r.station_type).toLowerCase().includes("telemetri");
      const isAuto = String(r.station_type).toLowerCase().includes("otomatik");
      return {
        id: r.id,
        name: r.name,
        subtitle: `${r.watershed} · ${r.province}`,
        latitude: r.latitude,
        longitude: r.longitude,
        severity: isTel ? "normal" : isAuto ? "moderate" : "low",
        metricLabel: "Sensor Type",
        metricValue: r.station_type,
        details: {
          Province: r.province,
          "District / Village": r.location_detail,
          Watershed: r.watershed,
          Authority: r.manager,
          "Sensor Type": r.station_type,
        },
      };
    });

  return {
    status: "ok",
    id: "pos-duga-air",
    name: "Indonesia National Water Gauging Stations (Pos Duga Air - PUPR)",
    source: snap.source || "PUSDATIN & Ditjen SDA Kementerian PU (SIGI GeoAPI)",
    sourceUrl: "https://sigi.pu.go.id/geoapi/",
    endpoint: "/api/v1/pos-duga-air",
    updatedAt: snap.snapshot_updated_at || new Date().toISOString(),
    total: records.length,
    kpis: [
      { label: "Total Gauging Stations", value: `${records.length.toLocaleString()} Stations`, subtitle: "National PUPR Network", tone: "slate" },
      { label: "Provinces Covered", value: `${provinces.size} Provinces`, subtitle: "Nationwide Coverage", tone: "blue" },
      { label: "Telemetry Enabled", value: `${telemetry.length.toLocaleString()} Stations`, subtitle: "Automated Remote Reporting", tone: "emerald" },
      { label: "Automatic Sensors", value: `${automatic.length.toLocaleString()} Stations`, subtitle: "AWLR Digital Recorders", tone: "amber" },
    ],
    columns: [
      { key: "name", label: "Station Name" },
      { key: "watershed", label: "Watershed (DAS)" },
      { key: "province", label: "Province" },
      { key: "location_detail", label: "Regency / District / Village" },
      { key: "station_type", label: "Sensor Type", kind: "badge" },
      { key: "coordinates", label: "GPS Coordinates", kind: "coords" },
      { key: "updated_at", label: "Updated At" },
    ],
    records,
    trendTitle: "Top 15 Provinces by Water Gauging Station Coverage",
    trendSubtitle: "Total stations vs telemetry-enabled stations across Indonesia",
    trendKind: "bar",
    trendSeriesKeys: [
      { key: "total_stations", label: "Total Stations", color: "#0060A9" },
      { key: "telemetry_stations", label: "Telemetry Enabled", color: "#10B981" },
    ],
    trendData: topProvinces,
    spatialPoints,
  };
}
