import { NextRequest, NextResponse } from "next/server";
import { route } from "@/lib/agent";

export const runtime = "nodejs";

// Lightweight intent router: classifies a query as a RAG "lookup" or an
// "action" (returns a stub ticket). No LLM / API key required.
export async function POST(req: NextRequest) {
  let query = "";
  try {
    const body = await req.json();
    query = typeof body?.query === "string" ? body.query : "";
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  if (!query.trim()) {
    return NextResponse.json({ error: "Missing 'query'" }, { status: 400 });
  }
  return NextResponse.json(route(query));
}
