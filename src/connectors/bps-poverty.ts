import { cachedFetch } from "@/lib/cache";
import { fetchBpsJsonWithFallback } from "@/lib/bps-client";
import { findProvinceCoords } from "@/lib/indonesia-provinces";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

function stripHtml(raw: string): string {
  return String(raw || "").replace(/<[^>]*>/g, "").trim();
}

function vulnerabilityTier(pct: number): "High" | "Moderate" | "Low" {
  if (pct >= 15) return "High";
  if (pct >= 8) return "Moderate";
  return "Low";
}

export async function fetchBpsPoverty(params?: {
  year?: number;
  level?: string;
  forceRefresh?: boolean;
}): Promise<ConnectorResponse> {
  const key = (process.env.BPS_API_KEY || "").trim();
  if (!key) {
    return {
      status: "auth",
      id: "indonesia-poverty",
      name: "Indonesia Poverty Index (BPS WebAPI)",
      source: "Statistics Indonesia (BPS WebAPI)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-poverty",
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
  const level = (params?.level || "all").toLowerCase();
  const cacheKey = `bps-poverty-${targetYear}-${level}`;

  return cachedFetch(cacheKey, 5 * 60 * 1000, Boolean(params?.forceRefresh), async () => {
    // Fetch multi-year range (2024..targetYear) for var 192 so Trend chart works cleanly
    const thRange = `${Math.max(124, thId - 2)}:${thId}`;
    const url192 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/192/th/${thRange}/key/${key}/`;
    const url621 = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/621/th/${thId}/key/${key}/`;

    const [res192, res621] = await Promise.all([
      fetchBpsJsonWithFallback(url192, [`bps_192_${targetYear}.json`, "bps_192.json"]),
      level === "province"
        ? Promise.resolve(null)
        : fetchBpsJsonWithFallback(url621, [`bps_621_${targetYear}.json`, "bps_621.json"]),
    ]);

    const json192 = res192?.json || null;
    const json621 = res621?.json || null;
    const usedFallback = Boolean(res192?.fromFallback || res621?.fromFallback);

    const records: Record<string, any>[] = [];
    const spatialPoints: SpatialPoint[] = [];

    // Trend series across years for National + top comparison
    const yearsList: number[] = [];
    for (let y = Math.max(2024, targetYear - 2); y <= targetYear; y++) yearsList.push(y);

    const trendMap = new Map<number, { national?: number; urban?: number; rural?: number }>();

    if (json192?.datacontent && Array.isArray(json192.vervar)) {
      for (const v of json192.vervar) {
        const codeNum = Number(v.val);
        const label = stripHtml(v.label);
        if (!label) continue;

        // Collect multi-year national trend
        if (codeNum === 9999) {
          for (const y of yearsList) {
            const tid = y - 1900;
            for (const sem of [62, 61, 63]) {
              const valTot = json192.datacontent[`9999192434${tid}${sem}`];
              if (typeof valTot === "number") {
                trendMap.set(y, {
                  national: valTot,
                  urban: json192.datacontent[`9999192432${tid}${sem}`],
                  rural: json192.datacontent[`9999192433${tid}${sem}`],
                });
                break;
              }
            }
          }
        }

        if (level === "regency") continue;

        let chosenSem = 0;
        let povertyPct: number | undefined;
        for (const sem of [62, 61, 63]) {
          const val = json192.datacontent[`${codeNum}192434${thId}${sem}`];
          if (typeof val === "number") {
            povertyPct = val;
            chosenSem = sem;
            break;
          }
        }
        if (typeof povertyPct !== "number") continue;

        const urbanPct = json192.datacontent[`${codeNum}192432${thId}${chosenSem}`];
        const ruralPct = json192.datacontent[`${codeNum}192433${thId}${chosenSem}`];
        const adminLevel = codeNum === 9999 ? "National" : "Province";
        const tier = vulnerabilityTier(povertyPct);
        const coords = adminLevel === "Province" ? findProvinceCoords(String(codeNum)) : undefined;

        const row = {
          region_code: String(codeNum),
          region_name: label,
          province_name: adminLevel === "National" ? "INDONESIA" : label,
          level: adminLevel,
          year: String(targetYear),
          period: chosenSem === 61 ? `${targetYear} (Sem 1 - Mar)` : chosenSem === 62 ? `${targetYear} (Sem 2 - Sep)` : `${targetYear}`,
          poverty_pct: povertyPct,
          urban_rural:
            typeof urbanPct === "number" || typeof ruralPct === "number"
              ? `Urban ${urbanPct ?? "—"}% · Rural ${ruralPct ?? "—"}%`
              : "—",
          vulnerability_tier: tier,
          source_link: "https://www.bps.go.id/id/statistics-table/2/MTkyIzI=/persentase-penduduk-miskin--p0--menurut-provinsi-dan-daerah.html",
        };
        records.push(row);

        if (coords) {
          spatialPoints.push({
            id: String(codeNum),
            name: label,
            subtitle: `Poverty Index (${row.period})`,
            latitude: coords.lat,
            longitude: coords.lon,
            severity: tier === "High" ? "critical" : tier === "Moderate" ? "moderate" : "normal",
            metricLabel: "Poverty Rate (P0)",
            metricValue: `${povertyPct.toFixed(2)}% (${tier})`,
            details: {
              Province: label,
              "Poverty Rate": `${povertyPct.toFixed(2)}%`,
              "Urban / Rural": row.urban_rural,
              "Vulnerability Tier": tier,
              Period: row.period,
            },
          });
        }
      }
    }

    if (level !== "province" && json621?.datacontent && Array.isArray(json621.vervar)) {
      const provNames = new Map<number, string>();
      for (const v of json621.vervar) {
        const c = Number(v.val);
        if (c % 100 === 0 && c !== 9999) {
          provNames.set(Math.floor(c / 100), stripHtml(v.label));
        }
      }
      for (const v of json621.vervar) {
        const c = Number(v.val);
        if (c % 100 === 0 || c === 9999) continue;
        const label = stripHtml(v.label);
        const pct = json621.datacontent[`${c}6210${thId}0`];
        if (!label || typeof pct !== "number") continue;
        const tier = vulnerabilityTier(pct);
        records.push({
          region_code: String(c),
          region_name: label,
          province_name: provNames.get(Math.floor(c / 100)) || "",
          level: "Regency/City",
          year: String(targetYear),
          period: `${targetYear} (Annual)`,
          poverty_pct: pct,
          urban_rural: "—",
          vulnerability_tier: tier,
          source_link: "https://www.bps.go.id/id/statistics-table/2/NjIxIzI=/persentase-penduduk-miskin--p0--menurut-kabupaten-kota.html",
        });
      }
    }

    const nationalRow = records.find((r) => r.level === "National");
    const provCount = records.filter((r) => r.level === "Province").length;
    const regCount = records.filter((r) => r.level === "Regency/City").length;
    const highCount = records.filter((r) => r.vulnerability_tier === "High" && r.level !== "National").length;

    const trendData = yearsList
      .filter((y) => trendMap.has(y))
      .map((y) => {
        const d = trendMap.get(y)!;
        return {
          label: String(y),
          national_pct: d.national,
          urban_pct: d.urban,
          rural_pct: d.rural,
        };
      });

    return {
      status: "ok",
      id: "indonesia-poverty",
      name: "Indonesia Poverty Index (BPS WebAPI)",
      source: usedFallback
        ? "Statistics Indonesia (BPS WebAPI - Snapshot Fallback)"
        : "Statistics Indonesia (BPS WebAPI - Var 192 & 621)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-poverty",
      updatedAt: json192?.last_update || new Date().toISOString(),
      total: records.length,
      kpis: [
        {
          label: "National Poverty Rate",
          value: typeof nationalRow?.poverty_pct === "number" ? `${nationalRow.poverty_pct.toFixed(2)}%` : "—",
          subtitle: "BPS Headcount Index (P0)",
          tone: "slate",
        },
        {
          label: "Regions Covered",
          value: `${provCount} Prov · ${regCount} Regencies`,
          subtitle: "Official BPS Coverage",
          tone: "blue",
        },
        {
          label: "High Vulnerability (≥15%)",
          value: `${highCount} Regions`,
          subtitle: "Priority Crisis Intervention",
          tone: "rose",
        },
        {
          label: "Reference Year",
          value: String(targetYear),
          subtitle: "BPS Susenas Survey",
          tone: "emerald",
        },
      ],
      columns: [
        { key: "region_name", label: "Region / Jurisdiction" },
        { key: "province_name", label: "Province" },
        { key: "level", label: "Admin Level" },
        { key: "poverty_pct", label: "Poverty Rate (%)", kind: "number" },
        { key: "urban_rural", label: "Urban vs Rural" },
        { key: "vulnerability_tier", label: "Vulnerability Tier", kind: "badge" },
        { key: "period", label: "Period" },
        { key: "source_link", label: "BPS Source", kind: "link" },
      ],
      records,
      trendTitle: `National Poverty Rate Trend (${yearsList[0]}–${targetYear}, %)`,
      trendSubtitle: "National Total vs Urban vs Rural poverty headcount index (P0)",
      trendKind: "line",
      trendSeriesKeys: [
        { key: "national_pct", label: "National (%)", color: "#0060A9" },
        { key: "urban_pct", label: "Urban (%)", color: "#10B981" },
        { key: "rural_pct", label: "Rural (%)", color: "#E11D48" },
      ],
      trendData,
      spatialPoints,
    };
  });
}
