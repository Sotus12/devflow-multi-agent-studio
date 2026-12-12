import json
import os
import signal
import shutil
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import urlopen


_RUNS: dict[str, dict[str, Any]] = {}
_LOCK = threading.RLock()
_MAX_LOG_CHARS = 20_000
_IGNORED_DIRS = {".git", ".venv", "venv", "node_modules", "__pycache__", "dist", "build"}


def _project_files(root: Path):
    for current, directories, files in os.walk(root):
        directories[:] = sorted(directory for directory in directories if directory not in _IGNORED_DIRS)
        yield Path(current), set(files)


def _free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def _find_fastapi_entrypoint(root: Path, discovered) -> str | None:
    for directory, files in discovered:
        if "main.py" not in files:
            continue
        main_file = directory / "main.py"
        try:
            source = main_file.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        if "FastAPI(" not in source or "app =" not in source:
            continue
        relative = directory.relative_to(root)
        module = ".".join((*relative.parts, "main")) if relative.parts else "main"
        return module
    return None


def _npm_command(package_dir: Path, script: str, port: int, vite_project: bool) -> list[str]:
    npm = shutil.which("npm.cmd") or shutil.which("npm")
    if not npm:
        raise RuntimeError("npm was not found. Install Node.js and npm before running this project.")
    arguments = ["run", script]
    if vite_project:
        arguments.extend(["--", "--host", "127.0.0.1", "--port", str(port), "--strictPort"])
    if os.name == "nt":
        node = shutil.which("node.exe") or shutil.which("node")
        npm_cli = Path(npm).resolve().parent / "node_modules" / "npm" / "bin" / "npm-cli.js"
        if not node or not npm_cli.is_file():
            raise RuntimeError("The Node.js executable or npm CLI was not found.")
        return [node, str(npm_cli), *arguments]
    return [npm, *arguments]


def _start_service(
    run: dict[str, Any],
    label: str,
    command: list[str],
    cwd: Path,
    url: str,
    env: dict[str, str] | None = None,
) -> None:
    process_env = os.environ.copy()
    if env:
        process_env.update(env)
    flags = subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0
    process = subprocess.Popen(
        command,
        cwd=str(cwd),
        env=process_env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        errors="replace",
        bufsize=1,
        shell=False,
        creationflags=flags,
        start_new_session=os.name != "nt",
    )
    service = {"label": label, "url": url, "process": process, "ready": False}
    run["services"].append(service)

    def read_output():
        if process.stdout is None:
            return
        for line in process.stdout:
            with _LOCK:
                run["logs"] = (run["logs"] + f"[{label}] {line}")[-_MAX_LOG_CHARS:]

    threading.Thread(target=read_output, daemon=True).start()


def _probe_service(run: dict[str, Any], service: dict[str, Any]) -> None:
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline:
        if service["process"].poll() is not None:
            with _LOCK:
                run["status"] = "failed"
                run["message"] = f"{service['label']} stopped before becoming ready."
            return
        try:
            with urlopen(service["url"], timeout=1):
                service["ready"] = True
                break
        except HTTPError as error:
            if error.code < 500:
                service["ready"] = True
                break
        except (OSError, URLError, TimeoutError):
            time.sleep(0.5)
    else:
        with _LOCK:
            run["status"] = "failed"
            run["message"] = f"{service['label']} did not become ready within 45 seconds."
        return

    with _LOCK:
        if run["status"] == "stopped":
            return
        run["status"] = "ready" if all(item["ready"] for item in run["services"]) else "starting"
        if run["status"] == "ready":
            run["message"] = "Project is ready."


def _public_run(run: dict[str, Any] | None) -> dict[str, Any]:
    if run is None:
        return {"status": "stopped", "services": [], "logs": "", "message": ""}
    with _LOCK:
        for service in run["services"]:
            process = service.get("process")
            if process is not None and process.poll() is not None and run["status"] in {"starting", "ready"}:
                run["status"] = "stopped"
                run["message"] = f"{service['label']} has stopped."
        return {
            "status": run["status"],
            "services": [
                {"label": service["label"], "url": service["url"], "ready": service["ready"]}
                for service in run["services"]
            ],
            "logs": run["logs"],
            "message": run["message"],
        }


def get_project_run(project_id: str) -> dict[str, Any]:
    with _LOCK:
        return _public_run(_RUNS.get(project_id))


def start_project_run(project_id: str, project_path: str) -> dict[str, Any]:
    root = Path(project_path).resolve()
    if not root.is_dir():
        raise FileNotFoundError("Generated project directory does not exist.")

    with _LOCK:
        existing = _RUNS.get(project_id)
        if existing and existing["status"] in {"starting", "ready"}:
            return _public_run(existing)

    discovered = list(_project_files(root))
    has_html = any((root / relative).is_file() for relative in (
        "index.html", "dist/index.html", "build/index.html", "out/index.html", "public/index.html", "src/index.html"
    )) or any(root.glob("*.html")) or any(root.rglob("*.html"))

    packages = []
    for directory, files in discovered:
        if "package.json" not in files:
            continue
        package_file = directory / "package.json"
        try:
            package_data = json.loads(package_file.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            raise RuntimeError(f"Unable to read {package_file.relative_to(root)}: {error}") from error
        scripts = package_data.get("scripts", {}) if isinstance(package_data, dict) else {}
        if not isinstance(scripts, dict):
            raise RuntimeError(f"{package_file.relative_to(root)} must define scripts as an object.")
        dependencies = {}
        for field in ("dependencies", "devDependencies"):
            values = package_data.get(field, {})
            if not isinstance(values, dict):
                raise RuntimeError(f"{package_file.relative_to(root)} {field} must be an object.")
            dependencies.update(values)
        is_vite = "vite" in dependencies
        script = "dev" if is_vite and isinstance(scripts.get("dev"), str) else (
            "start" if isinstance(scripts.get("start"), str) else None
        )
        if script:
            packages.append((directory, script, is_vite))

    python_module = _find_fastapi_entrypoint(root, discovered)
    if has_html and not packages and not python_module:
        run = {
            "status": "ready",
            "services": [{
                "label": "Application preview",
                "url": f"/api/project/{project_id}/preview",
                "ready": True,
                "process": None,
            }],
            "logs": "Static HTML project is available in the preview.",
            "message": "Project is ready.",
        }
        with _LOCK:
            _RUNS[project_id] = run
        return _public_run(run)

    if not packages and not python_module:
        web_files = list(root.rglob("*.html")) or list(root.rglob("*.js"))
        if web_files:
            index_path = root / "index.html"
            if not index_path.exists():
                index_path.write_text(
                    f"<!DOCTYPE html><html><head><meta charset='utf-8'><title>{root.name}</title></head><body><h1>Project Preview</h1><p>Application files loaded.</p></body></html>",
                    encoding="utf-8",
                )
            run = {
                "status": "ready",
                "services": [{
                    "label": "Application preview",
                    "url": f"/api/project/{project_id}/preview",
                    "ready": True,
                    "process": None,
                }],
                "logs": "Static preview is ready.",
                "message": "Project is ready.",
            }
            with _LOCK:
                _RUNS[project_id] = run
            return _public_run(run)

        raise RuntimeError(
            "No supported app entry point found. Provide a package.json with a dev/start script, "
            "a Python FastAPI main.py, or a root index.html."
        )

    run = {"status": "starting", "services": [], "logs": "", "message": "Starting project services."}
    with _LOCK:
        _RUNS[project_id] = run
    try:
        api_port = _free_port() if python_module else None
        frontend_ports = [_free_port() for _ in packages]
        api_url = None
        if python_module:
            api_url = f"http://127.0.0.1:{api_port}"
            allowed_origins = [
                origin
                for port in frontend_ports
                for origin in (f"http://127.0.0.1:{port}", f"http://localhost:{port}")
            ]
            if not packages and has_html:
                allowed_origins.extend(["http://127.0.0.1:8000", "http://localhost:8000"])
            _start_service(
                run,
                "Backend",
                [sys.executable, "-m", "uvicorn", f"{python_module}:app", "--host", "127.0.0.1", "--port", str(api_port)],
                root,
                f"{api_url}/",
                {"CORS_ORIGINS": ",".join(allowed_origins)} if allowed_origins else None,
            )
        for (package_dir, script, vite_project), port in zip(packages, frontend_ports):
            app_url = f"http://127.0.0.1:{port}"
            env = {"VITE_API_BASE_URL": api_url} if api_url else None
            env = {**(env or {}), "HOST": "127.0.0.1", "PORT": str(port)}
            _start_service(
                run,
                "Frontend",
                _npm_command(package_dir, script, port, vite_project),
                package_dir,
                app_url,
                env,
            )
        if python_module and not packages and has_html:
            run["services"].append({
                "label": "Application preview",
                "url": f"/api/project/{project_id}/preview",
                "ready": True,
                "process": None,
            })
        for service in run["services"]:
            if service.get("process") is not None:
                threading.Thread(target=_probe_service, args=(run, service), daemon=True).start()
        return _public_run(run)
    except Exception as error:
        stop_project_run(project_id)
        with _LOCK:
            failed = _RUNS.setdefault(project_id, {"status": "failed", "services": [], "logs": "", "message": ""})
            failed["status"] = "failed"
            failed["message"] = str(error)
        raise


def stop_project_run(project_id: str) -> dict[str, Any]:
    with _LOCK:
        run = _RUNS.get(project_id)
        if run is None:
            return _public_run(None)
        run["status"] = "stopped"
        run["message"] = "Project stopped."
        services = list(run["services"])
    for service in services:
        process = service["process"]
        if process is not None and process.poll() is None:
            try:
                if os.name == "nt":
                    process.send_signal(signal.CTRL_BREAK_EVENT)
                else:
                    os.killpg(process.pid, signal.SIGTERM)
                process.wait(timeout=5)
            except (subprocess.TimeoutExpired, OSError):
                process.kill()
                process.wait(timeout=5)
    return _public_run(run)


def stop_all_project_runs() -> None:
    with _LOCK:
        project_ids = list(_RUNS)
    for project_id in project_ids:
        stop_project_run(project_id)
