import json
import mimetypes
import os
import copy
import re
import shutil
import subprocess
import threading
import time
import urllib.request
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

from fastapi import BackgroundTasks, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, RedirectResponse
from pydantic import BaseModel, Field, field_validator

from backend.agents.utils import get_llm_provider
from backend.config import settings
from backend.tools.project_runner import (
    get_project_run,
    start_project_run,
    stop_all_project_runs,
    stop_project_run,
)
from backend.workflow.graph import run_orchestrator

@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    stop_all_project_runs()


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Multi-agent software engineering workspace API",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


PROJECT_STORE: Dict[str, Dict[str, Any]] = {}
PROJECT_LOCK = threading.RLock()
os.makedirs(settings.PROJECTS_DIR, exist_ok=True)
os.makedirs(settings.PROJECT_STATE_DIR, exist_ok=True)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _state_file(project_id: str) -> Path:
    return Path(settings.PROJECT_STATE_DIR) / f"{project_id}.json"


def _persist_project(state: Dict[str, Any]) -> None:
    state["updated_at"] = _now()
    for entry in state.get("logs", []):
        entry.setdefault("timestamp", state["updated_at"])
    target = _state_file(state["project_id"])
    temporary = target.with_name(f"{state['project_id']}.{uuid.uuid4().hex[:6]}.tmp")
    try:
        with temporary.open("w", encoding="utf-8") as file:
            json.dump(state, file, ensure_ascii=False)
        for attempt in range(5):
            try:
                os.replace(temporary, target)
                return
            except PermissionError:
                if attempt == 4:
                    raise
                time.sleep(0.05)
    finally:
        if temporary.exists():
            try:
                temporary.unlink()
            except OSError:
                pass


def _update_project(state: Dict[str, Any]) -> None:
    snapshot = copy.deepcopy(state)
    with PROJECT_LOCK:
        _persist_project(snapshot)
        PROJECT_STORE[snapshot["project_id"]] = snapshot


def _load_projects() -> None:
    for path in Path(settings.PROJECT_STATE_DIR).glob("*.json"):
        try:
            state = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(state, dict) and state.get("project_id"):
                if state.get("workflow_running"):
                    state["workflow_running"] = False
                    state["status"] = "FAILED"
                    state["error_message"] = "The server restarted before this workflow finished."
                    state.setdefault("logs", []).append(
                        {
                            "agent": "Orchestrator",
                            "message": "Workflow stopped because the backend restarted.",
                            "timestamp": _now(),
                        }
                    )
                    _persist_project(state)
                PROJECT_STORE[state["project_id"]] = state
        except (OSError, json.JSONDecodeError):
            continue


_load_projects()


class ProjectRequest(BaseModel):
    user_input: str = Field(min_length=1, max_length=20_000)
    max_retries: int = Field(default=min(max(settings.MAX_RETRIES, 0), 5), ge=0, le=5)

    @field_validator("user_input")
    @classmethod
    def reject_blank_user_input(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Project description cannot be blank.")
        return value


class ProjectResponse(BaseModel):
    project_id: str
    status: str
    message: str


def _preview_entrypoint(project_path: str) -> Path | None:
    if not project_path:
        return None
    root = Path(project_path)
    for relative_path in (
        "index.html",
        "dist/index.html",
        "build/index.html",
        "out/index.html",
        "public/index.html",
        "src/index.html",
    ):
        candidate = root / relative_path
        if candidate.is_file():
            return candidate
    for file in root.glob("*.html"):
        if file.is_file():
            return file
    for file in root.rglob("*.html"):
        if file.is_file():
            return file
    return None


def _public_state(state: Dict[str, Any]) -> Dict[str, Any]:
    public_state = copy.deepcopy(state)
    public_state.pop("project_path", None)
    public_state["preview_available"] = bool(_preview_entrypoint(state.get("project_path", "")))
    return public_state


def _ensure_ollama_ready() -> None:
    if os.getenv("PYTEST_CURRENT_TEST") or get_llm_provider() != "ollama":
        return
    base_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
    health_url = f"{base_url}/api/tags"
    try:
        with urllib.request.urlopen(health_url, timeout=1.5):
            return
    except OSError:
        pass

    ollama_exe = shutil.which("ollama") or str(
        Path(os.getenv("LOCALAPPDATA", "")) / "Programs" / "Ollama" / "ollama.exe"
    )
    if os.path.isfile(ollama_exe) and ("localhost" in base_url or "127.0.0.1" in base_url):
        flags = (
            getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0) | getattr(subprocess, "DETACHED_PROCESS", 0)
            if os.name == "nt"
            else 0
        )
        subprocess.Popen(
            [ollama_exe, "serve"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=flags,
            start_new_session=os.name != "nt",
        )
        for _ in range(12):
            time.sleep(0.5)
            try:
                with urllib.request.urlopen(health_url, timeout=1.5):
                    return
            except OSError:
                continue

    raise RuntimeError(
        f"Cannot connect to Ollama at {base_url}. Open the Ollama app or configure a cloud key in .env."
    )


def _run_project(project_id: str, state: Dict[str, Any]) -> None:
    try:
        _ensure_ollama_ready()
        final_state = run_orchestrator(
            state,
            on_update=lambda snapshot: _update_project(dict(snapshot)),
        )
        final_state["workflow_running"] = False
        _update_project(final_state)
    except Exception as error:
        failed_state = copy.deepcopy(PROJECT_STORE.get(project_id, state))
        failed_state["status"] = "FAILED"
        failed_state["workflow_running"] = False
        failed_state["error_message"] = str(error)
        failed_state.setdefault("logs", []).append(
            {"agent": "Orchestrator", "message": f"Workflow failed: {error}"}
        )
        _update_project(failed_state)


@app.get("/")
def read_root():
    provider = get_llm_provider()
    return {
        "status": "online",
        "app_name": settings.PROJECT_NAME,
        "version": "1.0.0",
        "llm_configured": provider is not None,
        "llm_provider": provider.title() if provider else None,
    }


@app.post("/api/project/create", response_model=ProjectResponse)
def create_project(request: ProjectRequest, background_tasks: BackgroundTasks):
    project_id = uuid.uuid4().hex[:12]
    project_path = os.path.join(settings.PROJECTS_DIR, project_id)
    os.makedirs(project_path, exist_ok=True)
    now = _now()
    initial_state: Dict[str, Any] = {
        "project_id": project_id,
        "project_name": request.user_input.strip()[:48],
        "user_input": request.user_input.strip(),
        "current_task": "",
        "requirements": {},
        "architecture": {},
        "tasks": [],
        "project_path": project_path,
        "generated_files": [],
        "test_results": {},
        "review_results": {},
        "retry_count": 0,
        "max_retries": request.max_retries,
        "status": "INITIALIZED",
        "workflow_running": True,
        "degraded": False,
        "development_failed": False,
        "logs": [{"agent": "Orchestrator", "message": "Project initialized.", "timestamp": now}],
        "error_message": None,
        "created_at": now,
        "updated_at": now,
    }
    _update_project(initial_state)
    background_tasks.add_task(_run_project, project_id, dict(initial_state))
    return ProjectResponse(
        project_id=project_id,
        status="INITIALIZED",
        message="Project workflow started.",
    )


@app.post("/api/project/{project_id}/task", response_model=ProjectResponse)
def create_follow_up_task(
    project_id: str,
    request: ProjectRequest,
    background_tasks: BackgroundTasks,
):
    with PROJECT_LOCK:
        existing = PROJECT_STORE.get(project_id)
        if existing is None:
            raise HTTPException(status_code=404, detail="Project ID not found")
        if existing.get("workflow_running") or existing.get("status") == "INITIALIZED":
            raise HTTPException(status_code=409, detail="This project already has a task running")
        state = copy.deepcopy(existing)

    state["current_task"] = request.user_input.strip()
    state["retry_count"] = 0
    state["max_retries"] = request.max_retries
    state["test_results"] = {}
    state["review_results"] = {}
    state["error_message"] = None
    state["development_failed"] = False
    state["status"] = "INITIALIZED"
    state["workflow_running"] = True
    state.setdefault("logs", []).append(
        {
            "agent": "You (Manager)",
            "message": request.user_input.strip(),
            "timestamp": _now(),
        }
    )
    _update_project(state)
    background_tasks.add_task(_run_project, project_id, dict(state))
    return ProjectResponse(
        project_id=project_id,
        status="INITIALIZED",
        message="Follow-up task started.",
    )


@app.get("/api/project/{project_id}/status")
def get_project_status(project_id: str):
    with PROJECT_LOCK:
        state = PROJECT_STORE.get(project_id)
        if state is None:
            raise HTTPException(status_code=404, detail="Project ID not found")
        public_state = _public_state(state)
    public_state["runtime"] = get_project_run(project_id)
    return public_state


@app.get("/api/project/{project_id}/run")
def get_project_runtime(project_id: str):
    with PROJECT_LOCK:
        state = PROJECT_STORE.get(project_id)
        if state is None:
            raise HTTPException(status_code=404, detail="Project ID not found")
    return get_project_run(project_id)


@app.post("/api/project/{project_id}/run")
def run_generated_project(project_id: str):
    with PROJECT_LOCK:
        state = PROJECT_STORE.get(project_id)
        if state is None:
            raise HTTPException(status_code=404, detail="Project ID not found")
        if state.get("workflow_running"):
            raise HTTPException(status_code=409, detail="Wait for project generation to finish before running it.")
        project_path = state.get("project_path", "")
    try:
        return start_project_run(project_id, project_path)
    except (FileNotFoundError, RuntimeError, OSError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@app.post("/api/project/{project_id}/stop")
def stop_generated_project(project_id: str):
    with PROJECT_LOCK:
        if project_id not in PROJECT_STORE:
            raise HTTPException(status_code=404, detail="Project ID not found")
    return stop_project_run(project_id)


@app.get("/api/project/{project_id}/file")
def get_project_file(project_id: str, path: str):
    with PROJECT_LOCK:
        state = PROJECT_STORE.get(project_id)
        if state is None:
            raise HTTPException(status_code=404, detail="Project ID not found")
        project_path = os.path.realpath(state["project_path"])

    if os.path.isabs(path):
        raise HTTPException(status_code=400, detail="File path must be relative to the project")
    file_path = os.path.realpath(os.path.join(project_path, path))
    try:
        inside_project = os.path.commonpath([project_path, file_path]) == project_path
    except ValueError:
        inside_project = False
    if not inside_project or not os.path.isfile(file_path):
        raise HTTPException(status_code=404, detail="Project file not found")
    try:
        content = Path(file_path).read_text(encoding="utf-8")
    except UnicodeDecodeError as error:
        raise HTTPException(status_code=415, detail="This project file is not text") from error
    return {"path": path, "content": content}


@app.get("/api/project/{project_id}/preview")
def open_project_preview(project_id: str):
    with PROJECT_LOCK:
        state = PROJECT_STORE.get(project_id)
        if state is None:
            raise HTTPException(status_code=404, detail="Project ID not found")
        entrypoint = _preview_entrypoint(state.get("project_path", ""))
        project_path = state.get("project_path", "")
    if entrypoint is None:
        raise HTTPException(status_code=404, detail="No generated HTML application is available to preview")

    relative_path = entrypoint.relative_to(Path(project_path)).as_posix()
    return RedirectResponse(
        url=f"/api/project/{project_id}/preview/{relative_path}",
        status_code=307,
    )


@app.get("/api/project/{project_id}/preview/{asset_path:path}")
def get_project_preview_asset(project_id: str, asset_path: str):
    with PROJECT_LOCK:
        state = PROJECT_STORE.get(project_id)
        if state is None:
            raise HTTPException(status_code=404, detail="Project ID not found")
        entrypoint = _preview_entrypoint(state.get("project_path", ""))
    if entrypoint is None:
        raise HTTPException(status_code=404, detail="No generated HTML application is available to preview")

    project_root = os.path.realpath(state["project_path"])
    preview_root = os.path.realpath(entrypoint.parent)
    file_path = os.path.realpath(os.path.join(project_root, asset_path))
    try:
        inside_preview = os.path.commonpath([project_root, file_path]) == project_root
    except ValueError:
        inside_preview = False
    if not inside_preview or not os.path.isfile(file_path):
        # Fallback if HTML in a subfolder (e.g., public/index.html) linked a sibling asset via relative path
        candidate_in_preview = os.path.realpath(os.path.join(preview_root, asset_path))
        if (
            os.path.commonpath([project_root, candidate_in_preview]) == project_root
            and os.path.isfile(candidate_in_preview)
        ):
            file_path = candidate_in_preview
        else:
            raise HTTPException(status_code=404, detail="Preview asset not found")

    csp_header = (
        "sandbox allow-scripts allow-same-origin allow-forms allow-modals; "
        "default-src 'self' https: data: blob:; "
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; "
        "style-src 'self' 'unsafe-inline' https:; "
        "connect-src 'self' http://127.0.0.1:* http://localhost:* https:;"
    )

    if file_path == os.path.realpath(entrypoint):
        try:
            content = Path(file_path).read_text(encoding="utf-8")
        except UnicodeDecodeError as error:
            raise HTTPException(status_code=415, detail="Preview HTML is not valid UTF-8") from error
        runtime_info = get_project_run(project_id)
        backend_service = next(
            (svc for svc in runtime_info.get("services", []) if svc.get("label") == "Backend" and svc.get("url")),
            None,
        )
        if backend_service:
            api_base = backend_service["url"].rstrip("/")
            inject_script = f"<script>window.API_BASE_URL = {json.dumps(api_base)};</script>"
            if "<head>" in content.lower():
                content = re.sub(r"(<head[^>]*>)", rf"\1\n  {inject_script}", content, count=1, flags=re.IGNORECASE)
            else:
                content = f"{inject_script}\n{content}"
        relative_directory = entrypoint.parent.relative_to(Path(state["project_path"])).as_posix()
        root_preview_base = f"/api/project/{project_id}/preview"
        preview_base = root_preview_base if relative_directory == "." else f"{root_preview_base}/{relative_directory}"

        def _rewrite_root_relative(match: re.Match[str]) -> str:
            attr_prefix = match.group(1)
            rel_target = match.group(2).lstrip("/")
            if os.path.isfile(os.path.join(preview_root, rel_target)):
                return f"{attr_prefix}{preview_base}/{rel_target}"
            if os.path.isfile(os.path.join(project_root, rel_target)):
                return f"{attr_prefix}{root_preview_base}/{rel_target}"
            return f"{attr_prefix}{preview_base}/{rel_target}"

        content = re.sub(
            r"""((?:src|href)\s*=\s*["'])/(?!/)([^"']*)""",
            _rewrite_root_relative,
            content,
            flags=re.IGNORECASE,
        )
        return HTMLResponse(
            content,
            headers={
                "Content-Security-Policy": csp_header,
                "X-Content-Type-Options": "nosniff",
            },
        )
    media_type = mimetypes.guess_type(file_path)[0] or "application/octet-stream"
    return FileResponse(
        file_path,
        media_type=media_type,
        headers={
            "Content-Security-Policy": csp_header,
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.get("/api/projects")
def list_projects():
    with PROJECT_LOCK:
        states = list(PROJECT_STORE.values())
    states.sort(key=lambda state: state.get("updated_at", ""), reverse=True)
    return [
        {
            "project_id": state["project_id"],
            "project_name": state.get("project_name") or state.get("user_input", "New project")[:48],
            "status": state.get("status", "INITIALIZED"),
            "user_input": state.get("user_input", ""),
            "updated_at": state.get("updated_at"),
            "generated_file_count": len(state.get("generated_files", [])),
        }
        for state in states
    ]


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host=settings.HOST, port=settings.PORT, reload=True)
