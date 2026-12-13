"use client";

import { useState } from "react";
import ModelViewer from "../components/ModelViewer";

export default function Home() {
  const [fileName, setFileName] = useState("");

  function handleFile(file?: File) {
    if (!file) return;
    setFileName(file.name);
  }

  return (
    <main className="workspace">
      <header className="topbar">
        <a className="brand" href="/" aria-label="KABINKA 3D">
          <span className="brand-mark">K</span>
          <span>KABINKA <b>3D</b></span>
        </a>
        <span className="topbar-note">Онлайн-просмотр проектов БАЗИС</span>
        <span className="status"><i /> Рабочая среда</span>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">3D WORKSPACE</p>
          <h1>Ваш проект — в объёме</h1>
          <p className="subtitle">Загрузите модель, чтобы подготовить её к просмотру и проверке.</p>
        </div>
        <label className="upload-button">
          <input
            type="file"
            accept=".b3d,.wrl,.glb,.gltf,.obj,.stl"
            onChange={(event) => handleFile(event.target.files?.[0])}
          />
          <span>＋ Загрузить проект</span>
        </label>
      </section>

      <section className="content-grid">
        <div className="viewer-panel">
          <div className="panel-heading">
            <div>
              <span className="panel-kicker">ПРОСМОТР</span>
              <h2>{fileName || "Демонстрационная сцена"}</h2>
            </div>
            <span className="view-tag">3D VIEW</span>
          </div>
          <ModelViewer />
          {fileName && (
            <p className="notice">
              Файл «{fileName}» выбран. Подключение декодера B3D/импортёра формата — следующий этап разработки.
            </p>
          )}
        </div>

        <aside className="sidebar">
          <div className="side-card">
            <span className="panel-kicker">ИНСТРУМЕНТЫ</span>
            <h3>Состав проекта</h3>
            <div className="empty-state">
              <span className="empty-icon">▤</span>
              <b>Дерево деталей</b>
              <p>Появится после подключения импорта модели.</p>
            </div>
          </div>
          <div className="side-card">
            <span className="panel-kicker">ПЛАН РАЗРАБОТКИ</span>
            <ul className="roadmap">
              <li className="done">Веб-оболочка проекта</li>
              <li className="done">Базовая 3D-сцена</li>
              <li>Импорт BAZIS B3D</li>
              <li>Выбор и скрытие деталей</li>
              <li>Измерения и спецификация</li>
              <li>QR-ссылка и PDF</li>
            </ul>
          </div>
        </aside>
      </section>

      <footer>© KABINKA.UZ · KABINKA 3D</footer>
    </main>
  );
}
