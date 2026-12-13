"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { QRCodeSVG } from "qrcode.react";
import { jsPDF } from "jspdf";

const ModelViewer = dynamic(() => import("../components/ModelViewer"), { ssr: false });

type Part = { id: string; name: string; visible: boolean; size?: [number, number, number] };
type Project = { id: string; name: string; modelUrl: string; format: string; parts?: Part[]; bounds?: [number, number, number]; specUrl?: string | null };

export default function Home() {
  const [project, setProject] = useState<Project | null>(null);
  const [parts, setParts] = useState<Part[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Загрузите B3D или 3D-файл");
  const [measureMode, setMeasureMode] = useState(false);
  const [measurements, setMeasurements] = useState<string[]>([]);
  const [showQr, setShowQr] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const shareUrl = useMemo(() => project && typeof window !== "undefined" ? `${window.location.origin}/?project=${project.id}` : "", [project]);
  const handleParts = useCallback((items: Part[]) => setParts(items), []);
  const handleMeasure = useCallback((value: string) => setMeasurements(old => [...old, value]), []);

  const loadProject = useCallback(async (id: string) => {
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(id)}`);
      if (!response.ok) throw new Error("Проект не найден или ссылка устарела");
      const data = await response.json();
      setProject(data);
      setParts(data.parts || []);
      setMessage("Проект загружен по публичной ссылке");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Не удалось открыть проект");
    }
  }, []);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("project");
    if (id) void loadProject(id);
  }, [loadProject]);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMessage("Загружаю и обрабатываю модель…");
    setMeasurements([]);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/import", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || data.error || "Ошибка импорта");
      setProject(data);
      setParts(data.parts || []);
      setMessage(data.format === "b3d" ? "B3D обработан серверным декодером" : "Файл загружен");
      window.history.replaceState({}, "", `/?project=${data.id}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Не удалось обработать файл");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  async function togglePart(part: Part) {
    const visible = !part.visible;
    setParts(current => current.map(item => item.id === part.id ? { ...item, visible } : item));
    window.dispatchEvent(new CustomEvent("kabinka3d:visibility", { detail: { id: part.id, visible } }));
  }

  function isolatePart(part: Part) {
    const next = parts.map(item => ({ ...item, visible: item.id === part.id }));
    setParts(next);
    window.dispatchEvent(new CustomEvent("kabinka3d:visibility-all", { detail: { ids: next.filter(p => p.visible).map(p => p.id) } }));
  }

  function exportPdf() {
    if (!project) return;
    const esc = (value: string) => value.replace(/[&<>"']/g, ch => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[ch] || ch));
    const rows = parts.map((part, index) => `<tr><td>${index+1}</td><td>${esc(part.name)}</td><td>${part.size ? part.size.map(v=>Math.round(v)).join(" × ") : "—"}</td></tr>`).join("");
    const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><title>${esc(project.name)} — KABINKA 3D</title><style>body{font:14px Arial,sans-serif;color:#172437;padding:28px}h1{font-size:22px}table{width:100%;border-collapse:collapse;margin-top:22px}th,td{border:1px solid #d9e0e8;padding:8px;text-align:left}th{background:#eef3f8}small{color:#718096}@media print{button{display:none}}</style><h1>KABINKA 3D — отчёт проекта</h1><p><b>Проект:</b> ${esc(project.name)}</p><p><b>Формат:</b> ${esc(project.format.toUpperCase())}</p>${project.bounds ? `<p><b>Габариты:</b> ${project.bounds.map(v=>Math.round(v)).join(" × ")} мм</p>` : ""}<h2>Состав модели</h2><table><thead><tr><th>№</th><th>Деталь</th><th>Габариты, мм</th></tr></thead><tbody>${rows}</tbody></table><p><small>Сформировано KABINKA 3D</small></p><button onclick="window.print()">Сохранить в PDF / Печать</button><script>setTimeout(()=>window.print(),400)<\/script></html>`;
    const popup = window.open("", "_blank");
    if (!popup) { setMessage("Разрешите всплывающие окна для экспорта PDF"); return; }
    popup.document.open(); popup.document.write(html); popup.document.close();
  }

  async function downloadSpec() {
    if (!project?.specUrl) return;
    const response = await fetch(project.specUrl);
    if (!response.ok) { setMessage("Не удалось получить спецификацию"); return; }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `${project.name}_spec.csv`; link.click();
    URL.revokeObjectURL(url);
  }

