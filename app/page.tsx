"use client";

import { ChangeEvent, useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { QRCodeSVG } from "qrcode.react";
import { jsPDF } from "jspdf";

const ModelViewer = dynamic(() => import("../components/ModelViewer"), { ssr: false });

type Part = { id: string; name: string; visible: boolean; size?: [number, number, number] };
type Project = { id: string; name: string; modelUrl: string; format: string; parts?: Part[]; bounds?: [number, number, number] };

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
    const pdf = new jsPDF();
    pdf.setFontSize(18);
    pdf.text("KABINKA 3D — отчет проекта", 14, 18);
    pdf.setFontSize(11);
    pdf.text(`Проект: ${project.name}`, 14, 29);
    pdf.text(`Формат: ${project.format.toUpperCase()}`, 14, 36);
    if (project.bounds) pdf.text(`Габариты (мм): ${project.bounds.map(v => Math.round(v)).join(" × ")}`, 14, 43);
    pdf.text("Состав модели:", 14, 55);
    let y = 63;
    parts.forEach((part, index) => {
      const dims = part.size ? part.size.map(v => Math.round(v)).join(" × ") : "—";
      const line = `${index + 1}. ${part.name} | ${dims} мм`;
      if (y > 275) { pdf.addPage(); y = 18; }
      pdf.text(line.slice(0, 110), 14, y);
      y += 7;
    });
    measurements.forEach((item, index) => {
      if (y > 275) { pdf.addPage(); y = 18; }
      pdf.text(`Измерение ${index + 1}: ${item}`, 14, y);
      y += 7;
    });
    pdf.save(`${project.name.replace(/[^a-z0-9а-яё_-]/gi, "_")}_KABINKA3D.pdf`);
  }

  return (
    <main className="workspace">
      <header className="topbar">
        <a className="brand" href="/"><span className="brand-mark">K</span><span>KABINKA <b>3D</b></span></a>
        <span className="topbar-note">Онлайн-просмотр проектов БАЗИС-Мебельщик</span>
        <span className="status"><i /> {busy ? "Обработка" : "Рабочая среда"}</span>
      </header>

      <section className="intro">
        <div><p className="eyebrow">3D WORKSPACE</p><h1>Проект в объёме</h1><p className="subtitle">B3D · VRML · OBJ · STL · GLTF/GLB — просмотр, детали, размеры и документы.</p></div>
        <label className="upload-button"><input type="file" accept=".b3d,.fr3d,.wrl,.vrml,.obj,.stl,.glb,.gltf" onChange={upload} disabled={busy} />{busy ? "Обработка…" : "＋ Загрузить проект"}</label>
      </section>

      <div className="status-line">{message}</div>
      <section className="content-grid">
        <div className="viewer-panel">
          <div className="panel-heading"><div><span className="panel-kicker">3D ПРОСМОТР</span><h2>{project?.name || "Ожидание модели"}</h2></div><span className="view-tag">{project?.format.toUpperCase() || "NO MODEL"}</span></div>
          <ModelViewer modelUrl={project?.modelUrl || null} format={project?.format || ""} measureMode={measureMode} onParts={handleParts} onMeasure={handleMeasure} />
          <div className="toolbar">
            <button className={measureMode ? "tool active" : "tool"} onClick={() => setMeasureMode(v => !v)}>⌁ Измерить</button>
            <button className="tool" onClick={() => window.dispatchEvent(new Event("kabinka3d:fit"))}>Вписать модель</button>
            <button className="tool" onClick={() => window.dispatchEvent(new Event("kabinka3d:reset"))}>Сбросить вид</button>
            <span className="toolbar-hint">{measureMode ? "Выберите две точки на модели" : "ЛКМ — вращение · колесо — масштаб · ПКМ — панорама"}</span>
          </div>
          {measurements.length > 0 && <div className="measure-list"><b>Измерения</b>{measurements.map((m,i)=><span key={i}>{i+1}. {m}</span>)}<button onClick={()=>setMeasurements([])}>Очистить</button></div>}
        </div>

        <aside className="sidebar">
          <div className="side-card"><span className="panel-kicker">СТРУКТУРА</span><h3>Детали модели <small>{parts.length}</small></h3>
            {parts.length ? <div className="parts-list">{parts.map(part=><div className={selected===part.id?"part selected":"part"} key={part.id}>
              <button className="part-name" onClick={()=>{setSelected(part.id);window.dispatchEvent(new CustomEvent("kabinka3d:select",{detail:{id:part.id}}));}}>{part.name}</button>
              <button title={part.visible?"Скрыть":"Показать"} onClick={()=>void togglePart(part)}>{part.visible?"◉":"○"}</button>
              <button title="Изолировать" onClick={()=>isolatePart(part)}>◎</button>
            </div>)}</div> : <div className="empty-state"><span className="empty-icon">▤</span><b>Детали появятся после импорта</b><p>Выбирайте элементы, скрывайте и изолируйте их.</p></div>}
          </div>
          <div className="side-card"><span className="panel-kicker">ДОКУМЕНТЫ</span><h3>Экспорт и доступ</h3>
            <button className="wide-action" disabled={!project} onClick={exportPdf}>⇩ Скачать PDF-отчёт</button>
            <button className="wide-action" disabled={!project} onClick={()=>setShowQr(v=>!v)}>▦ QR-код / ссылка</button>
            {showQr && project && <div className="qr-panel"><QRCodeSVG value={shareUrl} size={148} /><button onClick={()=>navigator.clipboard.writeText(shareUrl)}>Копировать ссылку</button><small>Ссылка откроет сохранённый проект на этом сервере.</small></div>}
          </div>
          <div className="side-card"><span className="panel-kicker">ИНФОРМАЦИЯ</span><h3>Габариты</h3>
            {project?.bounds ? <div className="bounds">{project.bounds.map((v,i)=><span key={i}><b>{["X","Y","Z"][i]}</b>{Math.round(v)} мм</span>)}</div> : <p className="muted">Появятся после загрузки геометрии.</p>}
          </div>
        </aside>
      </section>
      <footer>© KABINKA.UZ · KABINKA 3D</footer>
    </main>
  );
}
