import { cachedFetch } from "@/lib/cache";
import { fetchBpsJsonWithFallback } from "@/lib/bps-client";
import { findProvinceCoords } from "@/lib/indonesia-provinces";
import type { ConnectorResponse, SpatialPoint } from "@/lib/types";

function stripHtml(raw: string): string {
  return String(raw || "").replace(/<[^>]*>/g, "").trim();
}

function densityTier(val: number): "Very High" | "High" | "Moderate" | "Low" {
  if (val >= 1000) return "Very High";
  if (val >= 200) return "High";
  if (val >= 50) return "Moderate";
  return "Low";
}

export async function fetchBpsDensity(params?: {
  year?: number;
  forceRefresh?: boolean;
}): Promise<ConnectorResponse> {
  const key = (process.env.BPS_API_KEY || "").trim();
  if (!key) {
    return {
      status: "auth",
      id: "indonesia-density",
      name: "Indonesia Population Density (BPS WebAPI - Var 141)",
      source: "Statistics Indonesia (BPS WebAPI)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-density",
      updatedAt: new Date().toISOString(),
      error: "BPS_API_KEY is not configured in .env",
      total: 0,
      kpis: [],
      columns: [],
      records: [],
    };
  }

  const targetYear = Math.min(2021, Math.max(2015, params?.year || 2021));
  const thId = targetYear - 1900;
  const startYear = Math.max(2015, targetYear - 2);
  const thRange = `${startYear - 1900}:${thId}`;
  const cacheKey = `bps-density-${targetYear}`;

  return cachedFetch(cacheKey, 5 * 60 * 1000, Boolean(params?.forceRefresh), async () => {
    const url = `https://webapi.bps.go.id/v1/api/list/model/data/lang/ind/domain/0000/var/141/th/${thRange}/key/${key}/`;
    const { json, fromFallback } = await fetchBpsJsonWithFallback(url, [
      `bps_141_${targetYear}.json`,
      "bps_141.json",
    ]);

    const datacontent = json?.datacontent || {};
    const vervars: any[] = Array.isArray(json?.vervar) ? json.vervar : [];
    const records: Record<string, any>[] = [];
    const spatialPoints: SpatialPoint[] = [];

    for (const v of vervars) {
      const codeNum = Number(v.val);
      const label = stripHtml(v.label);
      if (!label) continue;

      const currentVal = datacontent[`${codeNum}1410${thId}0`];
      if (typeof currentVal !== "number") continue;

      const prevVal = datacontent[`${codeNum}1410${thId - 1}0`];
      const isNational = codeNum === 9999;
      const tier = densityTier(currentVal);
      const coords = !isNational ? findProvinceCoords(String(codeNum)) : undefined;

      records.push({
        region_code: String(codeNum),
        region_name: label,
        level: isNational ? "National" : "Province",
        density_per_km2: currentVal,
        previous_density: typeof prevVal === "number" ? prevVal : "—",
        density_tier: tier,
        year: String(targetYear),
        source_link:
          "https://www.bps.go.id/id/statistics-table/2/MTQxIzI=/kepadatan-penduduk-menurut-provinsi.html",
      });

      if (coords) {
        spatialPoints.push({
          id: String(codeNum),
          name: label,
          subtitle: `Population Density (${targetYear})`,
          latitude: coords.lat,
          longitude: coords.lon,
          severity:
            tier === "Very High" ? "critical" : tier === "High" ? "moderate" : "normal",
          metricLabel: "Population Density",
          metricValue: `${currentVal.toLocaleString()} people/km² (${tier})`,
          details: {
            Province: label,
            "Density (people/km²)": currentVal.toLocaleString(),
            "Previous Year": typeof prevVal === "number" ? prevVal.toLocaleString() : "—",
            Tier: tier,
            Year: targetYear,
          },
        });
      }
    }

    const sortedProvs = records
      .filter((r) => r.level === "Province")
      .sort((a, b) => Number(b.density_per_km2) - Number(a.density_per_km2));
    const nationalRow = records.find((r) => r.level === "National");
    const highDensity = sortedProvs.filter(
      (r) => r.density_tier === "Very High" || r.density_tier === "High"
    );

    const trendData = sortedProvs.slice(0, 12).map((r) => ({
      label: String(r.region_name).slice(0, 18),
      density_per_km2: r.density_per_km2,
    }));

    return {
      status: "ok",
      id: "indonesia-density",
      name: "Indonesia Population Density (BPS WebAPI - Var 141)",
      source: fromFallback
        ? "Statistics Indonesia (BPS WebAPI - Snapshot Fallback)"
        : "Statistics Indonesia (BPS WebAPI - Var 141)",
      sourceUrl: "https://webapi.bps.go.id/",
      endpoint: "/api/v1/indonesia-density",
      updatedAt: json?.last_update || new Date().toISOString(),
      total: records.length,
      kpis: [
        {
          label: "National Density",
          value:
            typeof nationalRow?.density_per_km2 === "number"
              ? `${nationalRow.density_per_km2.toLocaleString()} /km²`
              : "—",
          subtitle: "Indonesia Average",
          tone: "slate",
        },
        {
          label: "Provinces Covered",
          value: `${sortedProvs.length} Provinces`,
          subtitle: "Official BPS Coverage",
          tone: "blue",
        },
        {
          label: "High Density (≥200/km²)",
          value: `${highDensity.length} Provinces`,
          subtitle: "Rapid Outbreak Transmission Zone",
          tone: "rose",
        },
        {
          label: "Highest Density",
          value: sortedProvs[0] ? `${Number(sortedProvs[0].density_per_km2).toLocaleString()} /km²` : "—",
          subtitle: sortedProvs[0]?.region_name || "",
          tone: "amber",
        },
      ],
      columns: [
        { key: "region_name", label: "Province / Jurisdiction" },
        { key: "level", label: "Admin Level" },
        { key: "density_per_km2", label: "Density (people/km²)", kind: "number" },
        { key: "previous_density", label: "Previous Year", kind: "number" },
        { key: "density_tier", label: "Transmission Density Tier", kind: "badge" },
        { key: "year", label: "Year" },
        { key: "source_link", label: "BPS Source", kind: "link" },
      ],
      records: sortedProvs.concat(nationalRow ? [nationalRow] : []),
      trendTitle: `Top 12 Most Densely Populated Provinces (${targetYear}, people/km²)`,
      trendSubtitle: "High-density corridors elevate communicable disease transmission risk",
      trendKind: "bar",
      trendSeriesKeys: [{ key: "density_per_km2", label: "People / km²", color: "#0060A9" }],
      trendData,
      spatialPoints,
    };
  });
}
