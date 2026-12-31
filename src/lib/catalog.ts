import type { ConnectorDefinition } from "@/lib/types";

export const CONNECTOR_CATALOG: ConnectorDefinition[] = [
  {
    id: "water-level",
    checklistNo: 1,
    name: "Indonesia Water Level Monitoring (Katulampa & Greater Jakarta TMA)",
    category: "Hydrometeorology & Early Warning",
    provider: "Jakarta Water Resources Agency (Posko Banjir)",
    sourceUrl: "https://poskobanjir.dsdadki.web.id/datatmalaststatus.json",
    endpoint: "/api/v1/water-level",
    authType: "Public (No Key)",
    targetSystems: ["ABVC", "SKDR", "Pusat Krisis"],
    description:
      "Real-time water level (cm), trend delta, flood alert status (Siaga 1–3 / Normal), and CCTV snapshots across 39 Greater Jakarta stations including Bendung Katulampa.",
    supports: { table: true, trend: true, spatial: true },
  },
  {
    id: "pos-duga-air",
    checklistNo: 1,
    name: "Indonesia National Water Gauging Stations (1,353 Pos Duga Air - PUPR)",
    category: "Hydrometeorology & Early Warning",
    provider: "Ministry of Public Works (PUPR / SIGI GeoAPI)",
    sourceUrl: "https://sigi.pu.go.id/geoapi/",
    endpoint: "/api/v1/pos-duga-air",
    authType: "JSON Snapshot",
    targetSystems: ["ABVC", "SKDR", "Pusat Krisis"],
    description:
      "National hydrological directory of 1,353 water gauging stations across all Indonesian provinces with watershed (DAS), river basin authority, village location, and telemetry classification.",
    supports: { table: true, trend: true, spatial: true },
  },
  {
    id: "indonesia-poverty",
    checklistNo: 17,
    name: "Indonesia Poverty Index (BPS WebAPI - Var 192 & 621)",
    category: "Vulnerability & Socioeconomic Index",
    provider: "Statistics Indonesia (BPS WebAPI)",
    sourceUrl: "https://webapi.bps.go.id/",
    endpoint: "/api/v1/indonesia-poverty",
    authType: "API Key (Server Env)",
    targetSystems: ["ABVC", "Pusat Krisis", "Peta Risiko PIE"],
    description:
      "Official poverty headcount percentage (P0) across 38 provinces and 514 regencies/cities in Indonesia with multi-year trend and vulnerability tier classification.",
    supports: { table: true, trend: true, spatial: true },
  },
  {
    id: "indonesia-hdi",
    checklistNo: 18,
    name: "Indonesia Human Development Index / IPM (BPS WebAPI - Var 2207)",
    category: "Vulnerability & Socioeconomic Index",
    provider: "Statistics Indonesia (BPS WebAPI)",
    sourceUrl: "https://webapi.bps.go.id/",
    endpoint: "/api/v1/indonesia-hdi",
    authType: "API Key (Server Env)",
    targetSystems: ["ABVC", "Pusat Krisis", "Peta Risiko PIE"],
    description:
      "Official Human Development Index (IPM) across 38 Indonesian provinces (SP2020 Long Form method) with multi-year resilience trend and category breakdown.",
    supports: { table: true, trend: true, spatial: true },
  },
];
