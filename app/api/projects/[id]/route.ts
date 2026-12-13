import { NextResponse } from "next/server";

export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parser = process.env.PARSER_URL || "http://localhost:8000";
  try {
    const response = await fetch(`${parser}/projects/${encodeURIComponent(id)}`, { cache: "no-store" });
    return NextResponse.json(await response.json(), { status: response.status });
  } catch {
    return NextResponse.json({ error: "Хранилище проектов недоступно" }, { status: 502 });
  }
}
