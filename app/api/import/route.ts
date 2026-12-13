import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 240;

export async function POST(request: NextRequest) {
  const parser = process.env.PARSER_URL || "http://localhost:8000";
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Файл не передан" }, { status: 400 });
  const upstream = new FormData();
  upstream.append("file", file, file.name);
  try {
    const response = await fetch(`${parser}/import`, { method: "POST", body: upstream, signal: AbortSignal.timeout(220000) });
    const data = await response.json();
    return NextResponse.json(data, { status: response.status });
  } catch {
    return NextResponse.json({ error: "Сервис импорта недоступен. Проверьте, запущен ли parser." }, { status: 502 });
  }
}
