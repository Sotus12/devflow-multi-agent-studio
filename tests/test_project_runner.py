import json
import os
from pathlib import Path

import pytest

from backend.tools import project_runner


def mock_npm_installation(monkeypatch, tmp_path):
    node = tmp_path / "node.exe"
    npm = tmp_path / "npm.cmd"
    npm_cli = tmp_path / "node_modules" / "npm" / "bin" / "npm-cli.js"
    npm_cli.parent.mkdir(parents=True)
    npm_cli.write_text("", encoding="utf-8")
    paths = {"npm.cmd": str(npm), "node.exe": str(node), "node": str(node)}
    monkeypatch.setattr(project_runner.shutil, "which", lambda name: paths.get(name))
    return node, npm_cli


@pytest.fixture(autouse=True)
def clear_project_runs():
    with project_runner._LOCK:
        project_runner._RUNS.clear()
    yield
    with project_runner._LOCK:
        runs = list(project_runner._RUNS)
    for project_id in runs:
        project_runner.stop_project_run(project_id)
    with project_runner._LOCK:
        project_runner._RUNS.clear()


def test_static_html_project_is_available_as_preview(tmp_path):
    (tmp_path / "dist").mkdir()
    (tmp_path / "dist" / "index.html").write_text("<html></html>", encoding="utf-8")

    result = project_runner.start_project_run("static-project", str(tmp_path))

    assert result["status"] == "ready"
    assert result["services"][0]["url"] == "/api/project/static-project/preview"
    assert project_runner.get_project_run("static-project")["status"] == "ready"
    assert project_runner.stop_project_run("static-project")["status"] == "stopped"


def test_unsupported_project_is_not_executed(tmp_path):
    (tmp_path / "script.py").write_text("print('hello')", encoding="utf-8")

    with pytest.raises(RuntimeError, match="No supported app entry point"):
        project_runner.start_project_run("unsupported", str(tmp_path))


def test_vite_project_uses_allowlisted_npm_script_and_loopback(monkeypatch, tmp_path):
    (tmp_path / "package.json").write_text(
        json.dumps({
            "scripts": {"dev": "vite"},
            "devDependencies": {"vite": "^6.0.0"},
        }),
        encoding="utf-8",
    )
    commands = []

    class FakeProcess:
        stdout = None

        def __init__(self, command, **kwargs):
            commands.append((command, kwargs))

        def poll(self):
            return None

        def send_signal(self, signal):
            return None

        def kill(self):
            return None

        def wait(self, timeout=None):
            return 0

    node, npm_cli = mock_npm_installation(monkeypatch, tmp_path)
    monkeypatch.setattr(project_runner.subprocess, "Popen", FakeProcess)
    monkeypatch.setattr(project_runner, "_free_port", lambda: 43210)
    monkeypatch.setattr(project_runner, "_probe_service", lambda run, service: None)

    result = project_runner.start_project_run("vite-project", str(tmp_path))

    command, options = commands[0]
    assert command[:2] == [str(node), str(npm_cli)]
    assert command[2:] == ["run", "dev", "--", "--host", "127.0.0.1", "--port", "43210", "--strictPort"]
    assert options["cwd"] == str(tmp_path)
    assert options["shell"] is False
    assert result["status"] == "starting"
    assert result["services"][0]["url"] == "http://127.0.0.1:43210"


def test_fastapi_and_vite_are_started_as_separate_services(monkeypatch, tmp_path):
    frontend = tmp_path / "frontend"
    backend = tmp_path / "backend"
    frontend.mkdir()
    backend.mkdir()
    (frontend / "package.json").write_text(
        json.dumps({"scripts": {"dev": "vite"}, "dependencies": {"vite": "^6"}}),
        encoding="utf-8",
    )
    (backend / "main.py").write_text(
        "from fastapi import FastAPI\napp = FastAPI()\n",
        encoding="utf-8",
    )
    commands = []

    class FakeProcess:
        stdout = None

        def __init__(self, command, **kwargs):
            self.command = command
            commands.append((command, kwargs))

        def poll(self):
            return None

        def send_signal(self, signal):
            return None

        def kill(self):
            return None

        def wait(self, timeout=None):
            return 0

    ports = iter([41001, 41002])
    node, npm_cli = mock_npm_installation(monkeypatch, tmp_path)
    monkeypatch.setattr(project_runner.subprocess, "Popen", FakeProcess)
    monkeypatch.setattr(project_runner, "_free_port", lambda: next(ports))
    monkeypatch.setattr(project_runner, "_probe_service", lambda run, service: None)

    result = project_runner.start_project_run("full-stack", str(tmp_path))

    assert [service["label"] for service in result["services"]] == ["Backend", "Frontend"]
    assert commands[0][0][1:5] == ["-m", "uvicorn", "backend.main:app", "--host"]
    assert commands[0][1]["cwd"] == str(tmp_path)
    assert commands[0][1]["env"]["CORS_ORIGINS"] == (
        "http://127.0.0.1:41002,http://localhost:41002"
    )
    frontend_env = commands[1][1]["env"]
    assert commands[1][0][:2] == [str(node), str(npm_cli)]
    assert commands[1][0][2:4] == ["run", "dev"]
    assert frontend_env["VITE_API_BASE_URL"] == "http://127.0.0.1:41001"
    assert frontend_env["HOST"] == "127.0.0.1"
    assert frontend_env["PORT"] == "41002"


def test_hybrid_fastapi_and_static_html_starts_backend_and_preview(monkeypatch, tmp_path):
    (tmp_path / "main.py").write_text("from fastapi import FastAPI\napp = FastAPI()\n", encoding="utf-8")
    (tmp_path / "index.html").write_text("<html><body>Hybrid App</body></html>", encoding="utf-8")
    commands = []

    class FakeProcess:
        stdout = None

        def __init__(self, command, **kwargs):
            commands.append((command, kwargs))

        def poll(self):
            return None

        def send_signal(self, signal):
            return None

        def kill(self):
            return None

        def wait(self, timeout=None):
            return 0

    monkeypatch.setattr(project_runner.subprocess, "Popen", FakeProcess)
    monkeypatch.setattr(project_runner, "_free_port", lambda: 42001)
    monkeypatch.setattr(project_runner, "_probe_service", lambda run, service: None)

    result = project_runner.start_project_run("hybrid-app", str(tmp_path))

    assert [s["label"] for s in result["services"]] == ["Backend", "Application preview"]
    assert result["services"][0]["url"] == "http://127.0.0.1:42001/"
    assert result["services"][1]["url"] == "/api/project/hybrid-app/preview"
    assert "http://127.0.0.1:8000" in commands[0][1]["env"]["CORS_ORIGINS"]
