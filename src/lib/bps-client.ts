import fs from "node:fs";
import path from "node:path";

export async function fetchBpsJsonWithFallback(
  url: string,
  fallbackFiles: string | string[],
  timeoutMs = 8000
): Promise<{ json: any; fromFallback: boolean }> {
  const candidates = Array.isArray(fallbackFiles) ? fallbackFiles : [fallbackFiles];
  const primaryPath = path.join(process.cwd(), "data", candidates[0]);

  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: {
        "User-Agent": "Crisis-Interop-Hub/1.0",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.ok) {
      const json = await res.json();
      if (json && json.status === "OK" && json.datacontent) {
        try {
          fs.mkdirSync(path.dirname(primaryPath), { recursive: true });
          fs.writeFileSync(primaryPath, JSON.stringify(json), "utf8");
        } catch {
          // Ignore snapshot write failures
        }
        return { json, fromFallback: false };
      }
    }
  } catch {
    // Fall through immediately to disk snapshot fallback
  }

  for (const name of candidates) {
    const filePath = path.join(process.cwd(), "data", name);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const json = JSON.parse(raw);
      if (json && json.status === "OK") {
        return { json, fromFallback: true };
      }
    }
  }

  throw new Error(`BPS WebAPI unreachable and no local snapshot found (${candidates.join(", ")})`);
}
