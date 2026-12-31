import { cachedFetch } from "@/lib/cache";
import { fetchBpsJsonWithFallback } from "@/lib/bps-client";
import { findProvinceCoords } from "@/lib/indonesia-provinces";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

function stripHtml(raw: string): string {
  return String(raw || "").replace(/<[^>]*>/g, "").trim();
}

function immunizationRiskTier(idlPct?: number): "High Risk" | "Moderate" | "Protected" {
  if (typeof idlPct !== "number") return "Moderate";
  if (idlPct < 60) return "High Risk";
  if (idlPct < 80) return "Moderate";
  return "Protected";
}

export async function fetchBpsImmunization(params?: {
  year?: number;
  forceRefresh?: boolean;
}): Promise<ConnectorResponse> {
  const key = (process.env.BPS_API_KEY || "").trim();
  if (!key) {
    return {
      status: "auth",
      id: "indonesia-immunization",
      name: "Indonesia Complete Basic Immunization & Measles Coverage (BPS WebAPI)",
      source: "Statistics Indonesia (BPS WebAPI)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-immunization",
      updatedAt: new Date().toISOString(),
      error: "BPS_API_KEY is not configured in .env",
      total: 0,
      kpis: [],
      columns: [],
      records: [],
    };
  }

  const targetYear = Math.min(2026, Math.max(2024, params?.year || 2026));
  const thId = targetYear - 1900; // 124..126
  const thRange = "124:126";
  const cacheKey = `bps-immunization-${targetYear}`;

  return cachedFetch(cacheKey, 5 * 60 * 1000, Boolean(params?.forceRefresh), async () => {
    const url2280 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/2280/th/${thRange}/key/${key}/`;
    const url211 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/211/th/${thRange}/key/${key}/`;

    const [r2280, r211] = await Promise.all([
      fetchBpsJsonWithFallback(url2280, [`bps_2280_${targetYear}.json`, "bps_2280.json"]),
      fetchBpsJsonWithFallback(url211, [`bps_211_${targetYear}.json`, "bps_211.json"]),
    ]);

    const usedFallback = Boolean(r2280.fromFallback || r211.fromFallback);
    const j2280 = r2280.json;
    const j211 = r211.json;

    const records: Record<string, any>[] = [];
    const spatialPoints: SpatialPoint[] = [];

    const vervars: { val: number | string; label: string }[] = Array.isArray(j2280?.vervar)
      ? j2280.vervar
      : [];
    const dc2280 = j2280?.datacontent || {};
    const dc211 = j211?.datacontent || {};

    for (const v of vervars) {
      const codeNum = Number(v.val);
      const label = stripHtml(v.label);
      if (!label) continue;

      const idlPct = dc2280[`${codeNum}22800${thId}0`];
      const measlesPct = dc211[`${codeNum}2110${thId}0`];
      if (typeof idlPct !== "number" && typeof measlesPct !== "number") continue;

      const isNational = codeNum === 9999;
      const tier = immunizationRiskTier(typeof idlPct === "number" ? idlPct : measlesPct);
      const coords = !isNational ? findProvinceCoords(String(codeNum)) : undefined;

      records.push({
        region_code: String(codeNum),
        province_name: isNational ? "INDONESIA" : label,
        level: isNational ? "National" : "Province",
        idl_pct: typeof idlPct === "number" ? Number(idlPct.toFixed(2)) : null,
        measles_pct: typeof measlesPct === "number" ? Number(measlesPct.toFixed(2)) : null,
        susceptibility_tier: tier,
        year: String(targetYear),
        source_link: "https://webapi.bps.go.id/",
      });

      if (coords) {
        spatialPoints.push({
          id: String(codeNum),
          name: label,
          subtitle: `PD3I Immunization Coverage (${targetYear})`,
          latitude: coords.lat,
          longitude: coords.lon,
          severity:
            tier === "High Risk" ? "critical" : tier === "Moderate" ? "moderate" : "normal",
          metricLabel: "Basic Immunization (IDL)",
          metricValue:
            typeof idlPct === "number"
              ? `${idlPct.toFixed(2)}% (${tier})`
              : `Measles ${measlesPct?.toFixed(2)}%`,
          details: {
            Province: label,
            "Complete Basic (IDL %)": typeof idlPct === "number" ? `${idlPct.toFixed(2)}%` : "—",
            "Measles (0–59m %)":
              typeof measlesPct === "number" ? `${measlesPct.toFixed(2)}%` : "—",
            "PD3I Risk Tier": tier,
            Year: targetYear,
          },
        });
      }
    }

    records.sort((a, b) => {
      if (a.level === "National") return -1;
      if (b.level === "National") return 1;
      return (a.idl_pct ?? 999) - (b.idl_pct ?? 999);
    });

    const years = [
      { id: 124, label: "2024" },
      { id: 125, label: "2025" },
      { id: 126, label: "2026" },
    ];
    const trendData = years.map((yr) => {
      let idlSum = 0;
      let idlCnt = 0;
      let measlesSum = 0;
      let measlesCnt = 0;
      for (const v of vervars) {
        const codeNum = Number(v.val);
        if (codeNum === 9999) continue;
        const valIdl = dc2280[`${codeNum}22800${yr.id}0`];
        const valM = dc211[`${codeNum}2110${yr.id}0`];
        if (typeof valIdl === "number") {
          idlSum += valIdl;
          idlCnt += 1;
        }
        if (typeof valM === "number") {
          measlesSum += valM;
          measlesCnt += 1;
        }
      }
      return {
        label: yr.label,
        idl_avg: idlCnt ? Number((idlSum / idlCnt).toFixed(2)) : undefined,
        measles_avg: measlesCnt ? Number((measlesSum / measlesCnt).toFixed(2)) : undefined,
      };
    });

    const provRecords = records.filter((r) => r.level === "Province");
    const highRiskCount = provRecords.filter((r) => r.susceptibility_tier === "High Risk").length;
    const natRecord = records.find((r) => r.level === "National");
    const idlAvg =
      typeof natRecord?.idl_pct === "number"
        ? natRecord.idl_pct
        : provRecords.length
        ? provRecords.reduce((s, r) => s + (r.idl_pct || 0), 0) / provRecords.length
        : 0;
    const lowestProv = provRecords[0];

    return {
      status: "ok",
      id: "indonesia-immunization",
      name: "Indonesia Complete Basic Immunization & Measles Coverage (BPS WebAPI)",
      source: usedFallback
        ? "Statistics Indonesia (BPS WebAPI - Var 2280 & 211 Snapshot)"
        : "Statistics Indonesia (BPS WebAPI - Var 2280 & 211)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-immunization",
      updatedAt: new Date().toISOString(),
      stale: usedFallback,
      total: records.length,
      kpis: [
        {
          label: "Covered Regions",
          value: `${records.length} Rows`,
          subtitle: `${provRecords.length} Provinces + National (${targetYear})`,
          tone: "blue",
        },
        {
          label: "High PD3I Risk (<60% IDL)",
          value: `${highRiskCount} Prov`,
          subtitle: "Susceptible to Measles/Diphtheria/Polio",
          tone: highRiskCount > 0 ? "rose" : "emerald",
        },
        {
          label: "Lowest IDL Coverage",
          value: lowestProv && typeof lowestProv.idl_pct === "number" ? `${lowestProv.idl_pct}%` : "—",
          subtitle: lowestProv ? lowestProv.province_name : "—",
          tone: "amber",
        },
        {
          label: `National IDL Avg (${targetYear})`,
          value: `${idlAvg.toFixed(2)}%`,
          subtitle: `Measles Avg: ${
            typeof natRecord?.measles_pct === "number" ? `${natRecord.measles_pct}%` : "—"
          }`,
          tone: "emerald",
        },
      ],
      columns: [
        { key: "province_name", label: "Province / Region", kind: "text" },
        { key: "level", label: "Level", kind: "badge" },
        { key: "idl_pct", label: "Complete Basic (IDL %)", kind: "number" },
        { key: "measles_pct", label: "Measles 0–59m (%)", kind: "number" },
        { key: "susceptibility_tier", label: "PD3I Risk Tier", kind: "badge" },
        { key: "year", label: "Year", kind: "text" },
        { key: "source_link", label: "Source", kind: "link" },
      ],
      records,
      trendTitle: "National Immunization Coverage Trend (2024–2026)",
      trendSubtitle:
        "Provincial mean (%) for Complete Basic Immunization (ages 12–23m) and Measles (ages 0–59m)",
      trendKind: "line",
      trendSeriesKeys: [
        { key: "idl_avg", label: "Complete Basic Immunization (IDL %)", color: "#2563eb" },
        { key: "measles_avg", label: "Measles Coverage (%)", color: "#10b981" },
      ],
      trendData,
      spatialPoints,
    };
  });
}
