import csv
import io
import os
import re
import subprocess
import uuid
from pathlib import Path

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

DATA = Path(os.getenv("DATA_DIR", "/data"))
DATA.mkdir(parents=True, exist_ok=True)
BIN = os.getenv("B3D_CONVERTER", "/usr/local/bin/kabinka-b3d")
MAX_BYTES = 250 * 1024 * 1024
app = FastAPI(title="KABINKA 3D parser", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=["*"])
app.mount("/files", StaticFiles(directory=str(DATA)), name="files")


def inspect_obj(path: Path):
    vertices = []
    groups = []
    current = {"name": "Деталь 1", "vertices": []}
    try:
        with path.open("r", encoding="utf-8", errors="replace") as stream:
            for line in stream:
                if line.startswith(("o ", "g ")):
                    if current["vertices"]:
                        groups.append(current)
                    name = line[2:].strip() or f"Деталь {len(groups)+1}"
                    current = {"name": name[:180], "vertices": []}
                elif line.startswith("v "):
                    values = line.split()
                    if len(values) >= 4:
                        point = tuple(float(x) for x in values[1:4])
                        vertices.append(point)
                        current["vertices"].append(point)
        if current["vertices"]:
            groups.append(current)
    except (OSError, ValueError):
        raise HTTPException(422, "Не удалось прочитать OBJ после конвертации")

    if not vertices:
        raise HTTPException(422, "В модели не найдена геометрия")
    mins = [min(p[i] for p in vertices) for i in range(3)]
    maxs = [max(p[i] for p in vertices) for i in range(3)]
    parts = []
    for index, group in enumerate(groups[:3000]):
        pts = group["vertices"]
        if pts:
            lo = [min(p[i] for p in pts) for i in range(3)]
            hi = [max(p[i] for p in pts) for i in range(3)]
            size = [round(hi[i]-lo[i], 2) for i in range(3)]
        else:
            size = None
        parts.append({"id": f"part-{index}", "name": group["name"], "visible": True, "size": size})
    return [round(maxs[i]-mins[i], 2) for i in range(3)], parts


@app.get("/health")
def health():
    return {"ok": True, "converter": Path(BIN).exists()}


@app.post("/import")
async def import_file(file: UploadFile = File(...)):
    name = Path(file.filename or "model").name
    suffix = Path(name).suffix.lower()
    allowed = {".b3d", ".fr3d", ".wrl", ".vrml", ".obj", ".stl", ".glb", ".gltf"}
    if suffix not in allowed:
        raise HTTPException(415, "Формат не поддерживается")
    content = await file.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise HTTPException(413, "Файл больше 250 МБ")
    if not content:
        raise HTTPException(400, "Пустой файл")

    project_id = uuid.uuid4().hex
    folder = DATA / project_id
    folder.mkdir(parents=True)
    source = folder / f"source{suffix}"
    source.write_bytes(content)
    fmt = suffix.lstrip(".")
    warnings = []
    if suffix in {".b3d", ".fr3d"}:
        if suffix == ".fr3d":
            raise HTTPException(415, "Импорт FR3D пока не включён; используйте экспорт модели из БАЗИС в B3D или WRL")
        if not Path(BIN).exists():
            raise HTTPException(503, "B3D-декодер не установлен на сервере")
        model = folder / "model.obj"
        spec_file = folder / "spec.csv"
        result = subprocess.run([BIN, str(source), str(model), str(spec_file)], capture_output=True, text=True, timeout=180)
        if result.returncode != 0 or not model.exists():
            detail = (result.stderr or result.stdout or "Ошибка декодирования B3D")[-1500:]
            raise HTTPException(422, detail)
        fmt = "b3d"
        warnings = [line for line in result.stderr.splitlines() if line.startswith(("skipped_panels:", "lost_holes:"))]
    else:
        model = folder / f"model{suffix}"
        model.write_bytes(content)

    bounds = None
    parts = []
    if model.suffix.lower() == ".obj":
        bounds, parts = inspect_obj(model)
    metadata = {
        "id": project_id, "name": Path(name).stem, "format": fmt,
        "modelUrl": f"/api/models/{project_id}", "bounds": bounds,
        "parts": parts, "warnings": warnings, "specUrl": f"/api/spec/{project_id}" if (folder / "spec.csv").exists() else None, "sourceName": name
    }
    (folder / "project.json").write_text(__import__("json").dumps(metadata, ensure_ascii=False), encoding="utf-8")
    return metadata


@app.get("/projects/{project_id}")
def get_project(project_id: str):
    if not re.fullmatch(r"[a-f0-9]{32}", project_id):
        raise HTTPException(400, "Некорректный ID")
    file = DATA / project_id / "project.json"
    if not file.exists():
        raise HTTPException(404, "Проект не найден")
    return __import__("json").loads(file.read_text(encoding="utf-8"))


@app.get("/models/{project_id}")
def get_model(project_id: str):
    if not re.fullmatch(r"[a-f0-9]{32}", project_id):
        raise HTTPException(400, "Некорректный ID")
    folder = DATA / project_id
    candidates = [p for p in folder.glob("model.*") if p.is_file()]
    if not candidates:
        raise HTTPException(404, "Файл модели не найден")
    return FileResponse(candidates[0], filename=candidates[0].name)



@app.get("/spec/{project_id}")
def get_spec(project_id: str):
    if not re.fullmatch(r"[a-f0-9]{32}", project_id):
        raise HTTPException(400, "Некорректный ID")
    file = DATA / project_id / "spec.csv"
    if not file.exists():
        raise HTTPException(404, "Спецификация не найдена")
    return FileResponse(file, filename="spec.csv", media_type="text/csv; charset=utf-8")
