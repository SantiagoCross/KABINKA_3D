import { NextResponse } from "next/server";

export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parser = process.env.PARSER_URL || "http://localhost:8000";
  try {
    const response = await fetch(`${parser}/spec/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!response.ok) return NextResponse.json({ error: "Спецификация не найдена" }, { status: response.status });
    return new Response(response.body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="spec.csv"' } });
  } catch {
    return NextResponse.json({ error: "Хранилище спецификаций недоступно" }, { status: 502 });
  }
}
