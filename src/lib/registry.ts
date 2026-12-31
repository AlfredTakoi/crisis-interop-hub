import type { ConnectorResponse } from "@/lib/types";
import { fetchWaterLevel } from "@/connectors/water-level";
import { fetchPosDugaAir } from "@/connectors/pos-duga-air";
import { fetchBpsPoverty } from "@/connectors/bps-poverty";
import { fetchBpsHdi } from "@/connectors/bps-hdi";
import { fetchBpsDensity } from "@/connectors/bps-density";
import { fetchBpsWash } from "@/connectors/bps-wash";
import { fetchBpsElderly } from "@/connectors/bps-elderly";
import { fetchBpsImmunization } from "@/connectors/bps-immunization";
import { fetchIndonesiaAirQuality } from "@/connectors/air-quality";
import { fetchIndonesiaEarthquakes } from "@/connectors/earthquakes";

export async function runConnector(
  id: string,
  searchParams: URLSearchParams
): Promise<ConnectorResponse | null> {
  const forceRefresh = searchParams.get("refresh") === "1" || searchParams.get("refresh") === "true";
  const yearParam = searchParams.get("year");
  const year = yearParam ? Number(yearParam) : undefined;
  const level = searchParams.get("level") || undefined;
  const province = searchParams.get("province") || undefined;

  switch (id) {
    case "water-level":
      return fetchWaterLevel(forceRefresh);
    case "pos-duga-air":
      return fetchPosDugaAir({ province });
    case "indonesia-poverty":
      return fetchBpsPoverty({ year, level, forceRefresh });
    case "indonesia-hdi":
      return fetchBpsHdi({ year, forceRefresh });
    case "indonesia-density":
      return fetchBpsDensity({ year, forceRefresh });
    case "indonesia-wash":
      return fetchBpsWash({ year, level, forceRefresh });
    case "indonesia-elderly":
      return fetchBpsElderly({ level, forceRefresh });
    case "indonesia-immunization":
      return fetchBpsImmunization({ year, forceRefresh });
    case "indonesia-air-quality":
      return fetchIndonesiaAirQuality(forceRefresh);
    case "indonesia-earthquakes":
      return fetchIndonesiaEarthquakes(forceRefresh);
    default:
      return null;
  }
}
