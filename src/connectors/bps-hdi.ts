import { cachedFetch } from "@/lib/cache";
import { fetchBpsJsonWithFallback } from "@/lib/bps-client";
import { findProvinceCoords } from "@/lib/indonesia-provinces";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

function hdiTier(score: number): "Very High" | "High" | "Moderate" | "Low" {
  if (score >= 80) return "Very High";
  if (score >= 70) return "High";
  if (score >= 60) return "Moderate";
  return "Low";
}

export async function fetchBpsHdi(params?: {
  year?: number;
  forceRefresh?: boolean;
}): Promise<ConnectorResponse> {
  const key = (process.env.BPS_API_KEY || "").trim();
  if (!key) {
    return {
      status: "auth",
      id: "indonesia-hdi",
      name: "Indonesia Human Development Index / IPM (BPS WebAPI)",
      source: "Statistics Indonesia (BPS WebAPI)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-hdi",
      updatedAt: new Date().toISOString(),
      error: "BPS_API_KEY is not configured in .env",
      total: 0,
      kpis: [],
      columns: [],
      records: [],
    };
  }

  const targetYear = Math.min(2030, Math.max(2020, params?.year || 2026));
  const thId = targetYear - 1900;
  const startYear = Math.max(2020, targetYear - 2);
  const thRange = `${startYear - 1900}:${thId}`;
  const cacheKey = `bps-hdi-${targetYear}`;

  return cachedFetch(cacheKey, 5 * 60 * 1000, Boolean(params?.forceRefresh), async () => {
    const url = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/2207/th/${thRange}/key/${key}/`;
    const { json, fromFallback } = await fetchBpsJsonWithFallback(url, [
      `bps_2207_${targetYear}.json`,
      "bps_2207.json",
    ]);
    const datacontent = json?.datacontent || {};
    const vervars: any[] = Array.isArray(json?.vervar) ? json.vervar : [];

    const years: number[] = [];
    for (let y = startYear; y <= targetYear; y++) years.push(y);

    const records: Record<string, any>[] = [];
    const spatialPoints: SpatialPoint[] = [];
    const nationalTrend: Array<{ label: string; national_hdi?: number }> = [];

    for (const v of vervars) {
      const codeNum = Number(v.val);
      const label = String(v.label || "").replace(/<[^>]*>/g, "").trim();
      if (!label) continue;

      if (codeNum === 9999) {
        for (const y of years) {
          const val = datacontent[`999922070${y - 1900}0`];
          if (typeof val === "number") {
            nationalTrend.push({ label: String(y), national_hdi: val });
          }
        }
      }

      const currentVal = datacontent[`${codeNum}22070${thId}0`];
      if (typeof currentVal !== "number") continue;

      const prevVal = datacontent[`${codeNum}22070${thId - 1}0`];
      const delta = typeof prevVal === "number" ? Math.round((currentVal - prevVal) * 100) / 100 : null;
      const tier = hdiTier(currentVal);
      const isNational = codeNum === 9999;
      const coords = !isNational ? findProvinceCoords(String(codeNum)) : undefined;

      records.push({
        region_code: String(codeNum),
        region_name: label,
        level: isNational ? "National" : "Province",
        hdi_score: currentVal,
        previous_score: typeof prevVal === "number" ? prevVal : "—",
        yoy_change: delta !== null ? (delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)) : "—",
        development_tier: tier,
        year: String(targetYear),
        source_link: "https://www.bps.go.id/id/statistics-table/2/MjIwNyMy/-metode-baru--indeks-pembangunan-manusia--ipm--menurut-provinsi--umur-harapan-hidup-hasil-long-form-sp2020-.html",
      });

      if (coords) {
        spatialPoints.push({
          id: String(codeNum),
          name: label,
          subtitle: `HDI / IPM ${targetYear}`,
          latitude: coords.lat,
          longitude: coords.lon,
          severity: tier === "Low" ? "critical" : tier === "Moderate" ? "moderate" : "normal",
          metricLabel: "HDI Score",
          metricValue: `${currentVal.toFixed(2)} (${tier})`,
          details: {
            Province: label,
            "HDI Score": currentVal.toFixed(2),
            "Previous Year": typeof prevVal === "number" ? prevVal.toFixed(2) : "—",
            "YoY Change": delta !== null ? (delta >= 0 ? `+${delta.toFixed(2)}` : delta.toFixed(2)) : "—",
            Category: tier,
            Year: targetYear,
          },
        });
      }
    }

    const nationalRow = records.find((r) => r.level === "National");
    const provinces = records.filter((r) => r.level === "Province");
    const veryHigh = provinces.filter((r) => r.development_tier === "Very High");
    const moderateOrLow = provinces.filter((r) => r.development_tier === "Moderate" || r.development_tier === "Low");

    return {
      status: "ok",
      id: "indonesia-hdi",
      name: "Indonesia Human Development Index / IPM (BPS WebAPI)",
      source: fromFallback
        ? "Statistics Indonesia (BPS WebAPI - Snapshot Fallback)"
        : "Statistics Indonesia (BPS WebAPI - Var 2207 Long Form SP2020)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-hdi",
      updatedAt: json?.last_update || new Date().toISOString(),
      total: records.length,
      kpis: [
        {
          label: "National HDI Score",
          value: typeof nationalRow?.hdi_score === "number" ? nationalRow.hdi_score.toFixed(2) : "—",
          subtitle: "SP2020 Long Form Method",
          tone: "slate",
        },
        {
          label: "Provinces Covered",
          value: `${provinces.length} Provinces`,
          subtitle: "Nationwide Indonesia",
          tone: "blue",
        },
        {
          label: "Very High HDI (≥80)",
          value: `${veryHigh.length} Provinces`,
          subtitle: "High Community Resilience",
          tone: "emerald",
        },
        {
          label: "Moderate / Low (<70)",
          value: `${moderateOrLow.length} Provinces`,
          subtitle: "Higher Crisis Sensitivity",
          tone: "amber",
        },
      ],
      columns: [
        { key: "region_name", label: "Province / Jurisdiction" },
        { key: "level", label: "Admin Level" },
        { key: "hdi_score", label: "HDI Score", kind: "number" },
        { key: "previous_score", label: "Previous Year", kind: "number" },
        { key: "yoy_change", label: "YoY Change" },
        { key: "development_tier", label: "HDI Category", kind: "badge" },
        { key: "year", label: "Year" },
        { key: "source_link", label: "BPS Source", kind: "link" },
      ],
      records,
      trendTitle: `National Human Development Index Trend (${startYear}–${targetYear})`,
      trendSubtitle: "Multi-year resilience indicator (BPS Long Form SP2020 method)",
      trendKind: "line",
      trendSeriesKeys: [{ key: "national_hdi", label: "National HDI", color: "#0060A9" }],
      trendData: nationalTrend,
      spatialPoints,
    };
  });
}
