import { cachedFetch } from "@/lib/cache";
import { fetchBpsJsonWithFallback } from "@/lib/bps-client";
import { findProvinceCoords, INDONESIA_PROVINCES } from "@/lib/indonesia-provinces";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

function stripHtml(raw: string): string {
  return String(raw || "").replace(/<[^>]*>/g, "").trim();
}

function washRiskTier(waterPct?: number, sanitationPct?: number): "High Risk" | "Moderate" | "Good" {
  const minVal = Math.min(
    typeof waterPct === "number" ? waterPct : 100,
    typeof sanitationPct === "number" ? sanitationPct : 100
  );
  if (minVal < 70) return "High Risk";
  if (minVal < 85) return "Moderate";
  return "Good";
}

export async function fetchBpsWash(params?: {
  year?: number;
  level?: string;
  forceRefresh?: boolean;
}): Promise<ConnectorResponse> {
  const key = (process.env.BPS_API_KEY || "").trim();
  if (!key) {
    return {
      status: "auth",
      id: "indonesia-wash",
      name: "Indonesia Safe Water & Sanitation / WASH (BPS WebAPI)",
      source: "Statistics Indonesia (BPS WebAPI)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-wash",
      updatedAt: new Date().toISOString(),
      error: "BPS_API_KEY is not configured in .env",
      total: 0,
      kpis: [],
      columns: [],
      records: [],
    };
  }

  const provYear = Math.min(2026, Math.max(2024, params?.year || 2026));
  const provTh = provYear - 1900;
  const regYear = 2025; // Regency tables 2748 & 2830 latest is 2025 (125)
  const regTh = regYear - 1900;
  const reqLevel = (params?.level || "all").toLowerCase();
  const cacheKey = `bps-wash-${provYear}-${reqLevel}`;

  return cachedFetch(cacheKey, 5 * 60 * 1000, Boolean(params?.forceRefresh), async () => {
    const thRange = `${Math.max(124, provTh - 2)}:${provTh}`;
    const url845 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/845/th/${thRange}/key/${key}/`;
    const url847 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/847/th/${thRange}/key/${key}/`;
    const url2830 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/2830/th/${regTh}/key/${key}/`;
    const url2748 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/2748/th/${regTh}/key/${key}/`;

    const [r845, r847, r2830, r2748] = await Promise.all([
      fetchBpsJsonWithFallback(url845, [`bps_845_${provYear}.json`, "bps_845.json"]),
      fetchBpsJsonWithFallback(url847, [`bps_847_${provYear}.json`, "bps_847.json"]),
      reqLevel === "province"
        ? Promise.resolve(null)
        : fetchBpsJsonWithFallback(url2830, "bps_2830.json"),
      reqLevel === "province"
        ? Promise.resolve(null)
        : fetchBpsJsonWithFallback(url2748, "bps_2748.json"),
    ]);

    const usedFallback = Boolean(
      r845.fromFallback || r847.fromFallback || r2830?.fromFallback || r2748?.fromFallback
    );
    const j845 = r845.json;
    const j847 = r847.json;
    const j2830 = r2830?.json;
    const j2748 = r2748?.json;

    const records: Record<string, any>[] = [];
    const spatialPoints: SpatialPoint[] = [];
    const years = [2024, 2025, 2026].filter((y) => y <= provYear);
    const trendData: Array<{ label: string; water_pct?: number; sanitation_pct?: number }> = [];

    if (j845?.datacontent && j847?.datacontent && Array.isArray(j845.vervar)) {
      for (const v of j845.vervar) {
        const codeNum = Number(v.val);
        const label = stripHtml(v.label);
        if (!label) continue;

        if (codeNum === 9999) {
          for (const y of years) {
            const tid = y - 1900;
            trendData.push({
              label: String(y),
              water_pct: j845.datacontent[`99998450${tid}0`],
              sanitation_pct: j847.datacontent[`99998470${tid}0`],
            });
          }
        }

        if (reqLevel === "regency") continue;

        const waterPct = j845.datacontent[`${codeNum}8450${provTh}0`];
        const sanPct = j847.datacontent[`${codeNum}8470${provTh}0`];
        if (typeof waterPct !== "number" && typeof sanPct !== "number") continue;

        const isNational = codeNum === 9999;
        const tier = washRiskTier(waterPct, sanPct);
        const coords = !isNational ? findProvinceCoords(String(codeNum)) : undefined;

        records.push({
          region_code: String(codeNum),
          region_name: label,
          province_name: isNational ? "INDONESIA" : label,
          level: isNational ? "National" : "Province",
          safe_water_pct: typeof waterPct === "number" ? waterPct : "—",
          sanitation_pct: typeof sanPct === "number" ? sanPct : "—",
          wash_risk_tier: tier,
          year: String(provYear),
          source_link:
            "https://www.bps.go.id/id/statistics-table/2/ODQ1IzI=/persentase-rumah-tangga-yang-memiliki-akses-terhadap-sumber-air-minum-layak-menurut-provinsi.html",
        });

        if (coords) {
          spatialPoints.push({
            id: String(codeNum),
            name: label,
            subtitle: `WASH Coverage (${provYear})`,
            latitude: coords.lat,
            longitude: coords.lon,
            severity: tier === "High Risk" ? "critical" : tier === "Moderate" ? "moderate" : "normal",
            metricLabel: "Water / Sanitation Access",
            metricValue: `Water ${waterPct ?? "—"}% · Sanitation ${sanPct ?? "—"}%`,
            details: {
              Province: label,
              "Safe Drinking Water (%)": typeof waterPct === "number" ? `${waterPct}%` : "—",
              "Improved Sanitation (%)": typeof sanPct === "number" ? `${sanPct}%` : "—",
              "Waterborne Risk": tier,
              Year: provYear,
            },
          });
        }
      }
    }

    if (reqLevel !== "province" && j2830?.datacontent && j2748?.datacontent && Array.isArray(j2830.vervar)) {
      const provCodeMap = new Map(
        INDONESIA_PROVINCES.map((p) => [p.code.slice(0, 2), p.name])
      );
      for (const v of j2830.vervar) {
        const c = Number(v.val);
        if (c % 100 === 0 || c === 9999) continue;
        const label = stripHtml(v.label);
        const waterPct = j2830.datacontent[`${c}28300${regTh}0`];
        const sanPct = j2748.datacontent[`${c}27480${regTh}0`];
        if (!label || (typeof waterPct !== "number" && typeof sanPct !== "number")) continue;

        const provPrefix = String(Math.floor(c / 100)).padStart(2, "0");
        records.push({
          region_code: String(c),
          region_name: label,
          province_name: provCodeMap.get(provPrefix) || "",
          level: "Regency/City",
          safe_water_pct: typeof waterPct === "number" ? waterPct : "—",
          sanitation_pct: typeof sanPct === "number" ? sanPct : "—",
          wash_risk_tier: washRiskTier(waterPct, sanPct),
          year: String(regYear),
          source_link:
            "https://www.bps.go.id/id/statistics-table/2/Mjc0OCMy/persentase-rumah-tangga-yang-memiliki-akses-terhadap-sanitasi-layak-menurut-kabupaten-kota.html",
        });
      }
    }

    const nationalRow = records.find((r) => r.level === "National");
    const provCount = records.filter((r) => r.level === "Province").length;
    const regCount = records.filter((r) => r.level === "Regency/City").length;
    const highRiskCount = records.filter(
      (r) => r.wash_risk_tier === "High Risk" && r.level !== "National"
    ).length;

    return {
      status: "ok",
      id: "indonesia-wash",
      name: "Indonesia Safe Water & Sanitation / WASH (BPS WebAPI)",
      source: usedFallback
        ? "Statistics Indonesia (BPS WebAPI - Snapshot Fallback)"
        : "Statistics Indonesia (BPS WebAPI - Var 845, 847, 2748, 2830)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-wash",
      updatedAt: j845?.last_update || new Date().toISOString(),
      total: records.length,
      kpis: [
        {
          label: "National Safe Water",
          value:
            typeof nationalRow?.safe_water_pct === "number"
              ? `${nationalRow.safe_water_pct.toFixed(2)}%`
              : "—",
          subtitle: `Susenas ${provYear}`,
          tone: "blue",
        },
        {
          label: "National Sanitation",
          value:
            typeof nationalRow?.sanitation_pct === "number"
              ? `${nationalRow.sanitation_pct.toFixed(2)}%`
              : "—",
          subtitle: `Susenas ${provYear}`,
          tone: "emerald",
        },
        {
          label: "High WASH Risk (<70%)",
          value: `${highRiskCount} Regions`,
          subtitle: "Diarrhea / Cholera / Typhoid Risk",
          tone: "rose",
        },
        {
          label: "Regions Covered",
          value: `${provCount} Prov · ${regCount} Regencies`,
          subtitle: "Nationwide Indonesia",
          tone: "slate",
        },
      ],
      columns: [
        { key: "region_name", label: "Region / Jurisdiction" },
        { key: "province_name", label: "Province" },
        { key: "level", label: "Admin Level" },
        { key: "safe_water_pct", label: "Safe Water (%)", kind: "number" },
        { key: "sanitation_pct", label: "Sanitation (%)", kind: "number" },
        { key: "wash_risk_tier", label: "WASH Risk Tier", kind: "badge" },
        { key: "year", label: "Year" },
        { key: "source_link", label: "BPS Source", kind: "link" },
      ],
      records,
      trendTitle: `National Safe Water & Sanitation Access Trend (${years[0]}–${provYear}, %)`,
      trendSubtitle: "Household access to safe drinking water and improved sanitation",
      trendKind: "line",
      trendSeriesKeys: [
        { key: "water_pct", label: "Safe Drinking Water (%)", color: "#0060A9" },
        { key: "sanitation_pct", label: "Improved Sanitation (%)", color: "#10B981" },
      ],
      trendData,
      spatialPoints,
    };
  });
}
