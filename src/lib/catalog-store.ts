import fs from "node:fs";
import path from "node:path";
import { CONNECTOR_CATALOG } from "@/lib/catalog";
import type { ConnectorDefinition, TargetSystem } from "@/lib/types";

const OVERRIDES_PATH = path.join(process.cwd(), "data", "catalog_overrides.json");
const VALID_SYSTEMS: TargetSystem[] = ["ABVC", "SKDR", "Pusat Krisis", "Peta Risiko PIE"];

type OverrideMap = Record<string, Partial<ConnectorDefinition>>;

function readOverrides(): OverrideMap {
  try {
    if (!fs.existsSync(OVERRIDES_PATH)) return {};
    const raw = fs.readFileSync(OVERRIDES_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeOverrides(map: OverrideMap): void {
  fs.mkdirSync(path.dirname(OVERRIDES_PATH), { recursive: true });
  fs.writeFileSync(OVERRIDES_PATH, JSON.stringify(map, null, 2), "utf8");
}

export function getCatalog(): ConnectorDefinition[] {
  const overrides = readOverrides();
  return CONNECTOR_CATALOG.map((base) => {
    const patch = overrides[base.id];
    if (!patch) return base;
    return {
      ...base,
      ...patch,
      id: base.id,
      supports: {
        ...base.supports,
        ...(patch.supports || {}),
      },
      targetSystems: Array.isArray(patch.targetSystems)
        ? patch.targetSystems.filter((s): s is TargetSystem => VALID_SYSTEMS.includes(s))
        : base.targetSystems,
    };
  });
}

export function updateCatalogItem(
  id: string,
  payload: Partial<ConnectorDefinition>
): ConnectorDefinition | null {
  const base = CONNECTOR_CATALOG.find((c) => c.id === id);
  if (!base) return null;

  const overrides = readOverrides();
  const prev = overrides[id] || {};

  const nextPatch: Partial<ConnectorDefinition> = {
    ...prev,
    name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : prev.name ?? base.name,
    category:
      typeof payload.category === "string" && payload.category.trim()
        ? payload.category.trim()
        : prev.category ?? base.category,
    provider:
      typeof payload.provider === "string" && payload.provider.trim()
        ? payload.provider.trim()
        : prev.provider ?? base.provider,
    sourceUrl:
      typeof payload.sourceUrl === "string" && payload.sourceUrl.trim()
        ? payload.sourceUrl.trim()
        : prev.sourceUrl ?? base.sourceUrl,
    endpoint:
      typeof payload.endpoint === "string" && payload.endpoint.trim()
        ? payload.endpoint.trim()
        : prev.endpoint ?? base.endpoint,
    authType:
      payload.authType === "Public (No Key)" ||
      payload.authType === "API Key (Server Env)" ||
      payload.authType === "JSON Snapshot"
        ? payload.authType
        : prev.authType ?? base.authType,
    description:
      typeof payload.description === "string"
        ? payload.description.trim()
        : prev.description ?? base.description,
    targetSystems: Array.isArray(payload.targetSystems)
      ? payload.targetSystems.filter((s): s is TargetSystem => VALID_SYSTEMS.includes(s))
      : prev.targetSystems ?? base.targetSystems,
    supports: payload.supports
      ? {
          table: Boolean(payload.supports.table),
          trend: Boolean(payload.supports.trend),
          spatial: Boolean(payload.supports.spatial),
        }
      : prev.supports ?? base.supports,
  };

  overrides[id] = nextPatch;
  writeOverrides(overrides);

  return getCatalog().find((c) => c.id === id) || null;
}
