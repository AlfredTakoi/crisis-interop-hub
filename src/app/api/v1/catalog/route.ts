import { NextRequest, NextResponse } from "next/server";
import { getCatalog, updateCatalogItem } from "@/lib/catalog-store";

export async function GET() {
  const connectors = getCatalog();
  return NextResponse.json({
    status: "ok",
    platform: "Crisis & Health Interoperability Hub",
    total: connectors.length,
    connectors,
  });
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    if (!id) {
      return NextResponse.json({ status: "error", error: "Missing connector id" }, { status: 400 });
    }
    const updated = updateCatalogItem(id, body);
    if (!updated) {
      return NextResponse.json({ status: "error", error: `Unknown connector '${id}'` }, { status: 404 });
    }
    return NextResponse.json({ status: "ok", connector: updated });
  } catch (err: any) {
    return NextResponse.json(
      { status: "error", error: err?.message || "Invalid request payload" },
      { status: 400 }
    );
  }
}
