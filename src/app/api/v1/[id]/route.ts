import { NextRequest, NextResponse } from "next/server";
import { runConnector } from "@/lib/registry";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  try {
    const result = await runConnector(id, req.nextUrl.searchParams);
    if (!result) {
      return NextResponse.json(
        { status: "error", error: `Unknown connector '${id}'` },
        { status: 404 }
      );
    }
    const statusCode = result.status === "ok" ? 200 : result.status === "auth" ? 401 : 502;
    return NextResponse.json(result, { status: statusCode });
  } catch (err: any) {
    return NextResponse.json(
      { status: "error", id, error: err?.message || "Internal connector error" },
      { status: 500 }
    );
  }
}
