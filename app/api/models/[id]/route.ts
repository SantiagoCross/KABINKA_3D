import { NextResponse } from "next/server";

export const runtime = "nodejs";
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parser = process.env.PARSER_URL || "http://localhost:8000";
  try {
    const response = await fetch(`${parser}/models/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!response.ok) return NextResponse.json({ error: "Модель не найдена" }, { status: response.status });
    return new Response(response.body, { headers: { "Content-Type": response.headers.get("content-type") || "application/octet-stream", "Cache-Control": "private, max-age=3600" } });
  } catch {
    return NextResponse.json({ error: "Хранилище моделей недоступно" }, { status: 502 });
  }
}
