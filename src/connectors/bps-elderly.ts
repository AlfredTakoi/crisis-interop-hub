import { cachedFetch } from "@/lib/cache";
import { fetchBpsJsonWithFallback } from "@/lib/bps-client";
import { findProvinceCoords, INDONESIA_PROVINCES } from "@/lib/indonesia-provinces";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

function stripHtml(raw: string): string {
  return String(raw || "").replace(/<[^>]*>/g, "").trim();
}

function elderlyRiskTier(pct: number): "High" | "Moderate" | "Low" {
  if (pct >= 14) return "High";
  if (pct >= 10) return "Moderate";
  return "Low";
}

export async function fetchBpsElderly(params?: {
  level?: string;
  forceRefresh?: boolean;
}): Promise<ConnectorResponse> {
  const key = (process.env.BPS_API_KEY || "").trim();
  if (!key) {
    return {
      status: "auth",
      id: "indonesia-elderly",
      name: "Indonesia Vulnerable Elderly Population 60+ (BPS WebAPI)",
      source: "Statistics Indonesia (BPS WebAPI)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-elderly",
      updatedAt: new Date().toISOString(),
      error: "BPS_API_KEY is not configured in .env",
      total: 0,
      kpis: [],
      columns: [],
      records: [],
    };
  }

  const targetYear = 2025;
  const thId = targetYear - 1900; // 125
  const reqLevel = (params?.level || "all").toLowerCase();
  const cacheKey = `bps-elderly-${targetYear}-${reqLevel}`;

  return cachedFetch(cacheKey, 5 * 60 * 1000, Boolean(params?.forceRefresh), async () => {
    const url2789 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/2789/th/${thId}/key/${key}/`;
    const url2778 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/2778/th/${thId}/key/${key}/`;

    const [r2789, r2778] = await Promise.all([
      fetchBpsJsonWithFallback(url2789, "bps_2789.json"),
      reqLevel === "province"
        ? Promise.resolve(null)
        : fetchBpsJsonWithFallback(url2778, "bps_2778.json"),
    ]);

    const usedFallback = Boolean(r2789.fromFallback || r2778?.fromFallback);
    const j2789 = r2789.json;
    const j2778 = r2778?.json;

    const records: Record<string, any>[] = [];
    const spatialPoints: SpatialPoint[] = [];

    if (reqLevel !== "regency" && j2789?.datacontent && Array.isArray(j2789.vervar)) {
      for (const v of j2789.vervar) {
        const codeNum = Number(v.val);
        const label = stripHtml(v.label);
        const pct = j2789.datacontent[`${codeNum}27890${thId}0`];
        if (!label || typeof pct !== "number") continue;

        const isNational = codeNum === 9999;
        const tier = elderlyRiskTier(pct);
        const coords = !isNational ? findProvinceCoords(String(codeNum)) : undefined;

        records.push({
          region_code: String(codeNum),
          region_name: label,
          province_name: isNational ? "INDONESIA" : label,
          level: isNational ? "National" : "Province",
          elderly_pct: pct,
          vulnerability_tier: tier,
          year: String(targetYear),
          source_link:
            "https://www.bps.go.id/id/statistics-table/2/Mjc4OSMy/persentase-penduduk-berumur-60-tahun-ke-atas--lanjut-usia--menurut-provinsi.html",
        });

        if (coords) {
          spatialPoints.push({
            id: String(codeNum),
            name: label,
            subtitle: `Elderly Population 60+ (${targetYear})`,
            latitude: coords.lat,
            longitude: coords.lon,
            severity: tier === "High" ? "critical" : tier === "Moderate" ? "moderate" : "normal",
            metricLabel: "Elderly 60+ Share",
            metricValue: `${pct.toFixed(2)}% (${tier})`,
            details: {
              Province: label,
              "Elderly 60+ (%)": `${pct.toFixed(2)}%`,
              "Vulnerability Tier": tier,
              Year: targetYear,
            },
          });
        }
      }
    }

    if (reqLevel !== "province" && j2778?.datacontent && Array.isArray(j2778.vervar)) {
      const provCodeMap = new Map(
        INDONESIA_PROVINCES.map((p) => [p.code.slice(0, 2), p.name])
      );
      for (const v of j2778.vervar) {
        const c = Number(v.val);
        if (c % 100 === 0 || c === 9999) continue;
        const label = stripHtml(v.label);
        const pct = j2778.datacontent[`${c}27780${thId}0`];
        if (!label || typeof pct !== "number") continue;
        const provPrefix = String(Math.floor(c / 100)).padStart(2, "0");

        records.push({
          region_code: String(c),
          region_name: label,
          province_name: provCodeMap.get(provPrefix) || "",
          level: "Regency/City",
          elderly_pct: pct,
          vulnerability_tier: elderlyRiskTier(pct),
          year: String(targetYear),
          source_link:
            "https://www.bps.go.id/id/statistics-table/2/Mjc3OCMy/persentase-penduduk-berumur-60-tahun-ke-atas--lanjut-usia--menurut-kabupaten-kota.html",
        });
      }
    }

    const nationalRow = records.find((r) => r.level === "National");
    const provinces = records.filter((r) => r.level === "Province");
    const regencies = records.filter((r) => r.level === "Regency/City");
    const highElderly = records.filter(
      (r) => r.vulnerability_tier === "High" && r.level !== "National"
    );

    const trendData = [...provinces]
      .sort((a, b) => Number(b.elderly_pct) - Number(a.elderly_pct))
      .slice(0, 15)
      .map((r) => ({
        label: String(r.region_name).slice(0, 18),
        elderly_pct: r.elderly_pct,
      }));

    return {
      status: "ok",
      id: "indonesia-elderly",
      name: "Indonesia Vulnerable Population — Elderly 60+ (BPS WebAPI)",
      source: usedFallback
        ? "Statistics Indonesia (BPS WebAPI - Snapshot Fallback)"
        : "Statistics Indonesia (BPS WebAPI - Var 2789 & 2778)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-elderly",
      updatedAt: j2789?.last_update || new Date().toISOString(),
      total: records.length,
      kpis: [
        {
          label: "National Elderly Share",
          value:
            typeof nationalRow?.elderly_pct === "number"
              ? `${nationalRow.elderly_pct.toFixed(2)}%`
              : "—",
          subtitle: `Age 60+ (${targetYear})`,
          tone: "slate",
        },
        {
          label: "Regions Covered",
          value: `${provinces.length} Prov · ${regencies.length} Regencies`,
          subtitle: "Official BPS Coverage",
          tone: "blue",
        },
        {
          label: "High Vulnerability (≥14%)",
          value: `${highElderly.length} Regions`,
          subtitle: "Priority Evacuation & Medical Aid",
          tone: "rose",
        },
        {
          label: "Reference Year",
          value: String(targetYear),
          subtitle: "BPS Demographic Survey",
          tone: "emerald",
        },
      ],
      columns: [
        { key: "region_name", label: "Region / Jurisdiction" },
        { key: "province_name", label: "Province" },
        { key: "level", label: "Admin Level" },
        { key: "elderly_pct", label: "Elderly 60+ (%)", kind: "number" },
        { key: "vulnerability_tier", label: "Vulnerability Tier", kind: "badge" },
        { key: "year", label: "Year" },
        { key: "source_link", label: "BPS Source", kind: "link" },
      ],
      records,
      trendTitle: `Top 15 Provinces by Elderly Population Share (${targetYear}, %)`,
      trendSubtitle: "Age 60+ population share requiring prioritized emergency & health support",
      trendKind: "bar",
      trendSeriesKeys: [{ key: "elderly_pct", label: "Elderly 60+ (%)", color: "#E11D48" }],
      trendData,
      spatialPoints,
    };
  });
}
