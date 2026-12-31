export type TargetSystem = "ABVC" | "SKDR" | "Pusat Krisis" | "Peta Risiko PIE";

export interface KpiCard {
  label: string;
  value: string;
  subtitle?: string;
  tone?: "slate" | "blue" | "rose" | "amber" | "emerald";
}

export interface TrendPoint {
  label: string;
  [seriesKey: string]: string | number | undefined;
}

export interface SpatialPoint {
  id: string;
  name: string;
  subtitle?: string;
  latitude: number;
  longitude: number;
  severity: "critical" | "high" | "moderate" | "normal" | "low";
  metricLabel: string;
  metricValue: string;
  details: Record<string, string | number | null | undefined>;
}

export interface ConnectorDefinition {
  id: string;
  checklistNo: number;
  name: string;
  category: string;
  provider: string;
  sourceUrl: string;
  endpoint: string;
  authType: "Public (No Key)" | "API Key (Server Env)" | "JSON Snapshot";
  targetSystems: TargetSystem[];
  description: string;
  supports: {
    table: boolean;
    trend: boolean;
    spatial: boolean;
  };
}

export interface ConnectorResponse {
  status: "ok" | "error" | "timeout" | "auth";
  id: string;
  name: string;
  source: string;
  sourceUrl: string;
  endpoint: string;
  updatedAt: string;
  cached?: boolean;
  stale?: boolean;
  error?: string;
  total: number;
  kpis: KpiCard[];
  columns: { key: string; label: string; kind?: "text" | "badge" | "number" | "coords" | "link" }[];
  records: Record<string, any>[];
  trendTitle?: string;
  trendSubtitle?: string;
  trendKind?: "line" | "bar";
  trendSeriesKeys?: { key: string; label: string; color: string }[];
  trendData?: TrendPoint[];
  spatialPoints?: SpatialPoint[];
}
