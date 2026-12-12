from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend import main


@pytest.fixture
def api_client(tmp_path, monkeypatch):
    projects_dir = tmp_path / "projects"
    state_dir = tmp_path / "state"
    projects_dir.mkdir()
    state_dir.mkdir()
    monkeypatch.setattr(main.settings, "PROJECTS_DIR", str(projects_dir))
    monkeypatch.setattr(main.settings, "PROJECT_STATE_DIR", str(state_dir))
    monkeypatch.setattr(main, "PROJECT_STORE", {})
    with TestClient(main.app) as client:
        yield client


def test_create_project_persists_workflow_and_serves_generated_files(api_client, monkeypatch):
    def fake_workflow(state, on_update=None):
        Path(state["project_path"], "src").mkdir()
        Path(state["project_path"], "src", "app.py").write_text("print('real source')", encoding="utf-8")
        state["project_name"] = "Example project"
        state["generated_files"] = ["src/app.py"]
        state["status"] = "COMPLETED"
        state["workflow_running"] = False
        if on_update:
            on_update(state)
        return state

    monkeypatch.setattr(main, "run_orchestrator", fake_workflow)
    created = api_client.post(
        "/api/project/create",
        json={"user_input": "Build an example project"},
    )
    assert created.status_code == 200
    project_id = created.json()["project_id"]

    status = api_client.get(f"/api/project/{project_id}/status")
    assert status.status_code == 200
    assert status.json()["status"] == "COMPLETED"
    assert "project_path" not in status.json()

    file_response = api_client.get(
        f"/api/project/{project_id}/file",
        params={"path": "src/app.py"},
    )
    assert file_response.json()["content"] == "print('real source')"
    assert api_client.get("/api/projects").json()[0]["project_name"] == "Example project"


def test_follow_up_task_updates_existing_project_and_state_survives_reload(api_client, monkeypatch):
    def fake_workflow(state, on_update=None):
        state["status"] = "COMPLETED"
        state["workflow_running"] = False
        if state.get("current_task"):
            state["logs"].append({"agent": "DeveloperAgent", "message": state["current_task"]})
        if on_update:
            on_update(state)
        return state

    monkeypatch.setattr(main, "run_orchestrator", fake_workflow)
    created = api_client.post("/api/project/create", json={"user_input": "Build a small API"})
    project_id = created.json()["project_id"]

    follow_up = api_client.post(
        f"/api/project/{project_id}/task",
        json={"user_input": "Add pagination to the list endpoint"},
    )
    assert follow_up.status_code == 200
    assert follow_up.json()["project_id"] == project_id
    assert main.PROJECT_STORE[project_id]["current_task"] == "Add pagination to the list endpoint"

    main.PROJECT_STORE.clear()
    main._load_projects()
    assert main.PROJECT_STORE[project_id]["status"] == "COMPLETED"


def test_project_file_endpoint_rejects_traversal(api_client, monkeypatch):
    def fake_workflow(state, on_update=None):
        state["status"] = "COMPLETED"
        state["workflow_running"] = False
        if on_update:
            on_update(state)
        return state

    monkeypatch.setattr(main, "run_orchestrator", fake_workflow)
    project_id = api_client.post(
        "/api/project/create",
        json={"user_input": "Build a small API"},
    ).json()["project_id"]
    response = api_client.get(
        f"/api/project/{project_id}/file",
        params={"path": "../../.env"},
    )
    assert response.status_code == 404


def test_generated_html_project_can_be_opened_and_serves_assets(api_client, monkeypatch):
    def fake_workflow(state, on_update=None):
        output = Path(state["project_path"], "dist")
        (output / "assets").mkdir(parents=True)
        (output / "index.html").write_text(
            '<html><script src="/assets/app.js"></script></html>',
            encoding="utf-8",
        )
        (output / "assets" / "app.js").write_text(
            "document.body.dataset.ready = 'true';",
            encoding="utf-8",
        )
        state["generated_files"] = ["dist/index.html", "dist/assets/app.js"]
        state["status"] = "COMPLETED"
        state["workflow_running"] = False
        if on_update:
            on_update(state)
        return state

    monkeypatch.setattr(main, "run_orchestrator", fake_workflow)
    project_id = api_client.post(
        "/api/project/create",
        json={"user_input": "Build an HTML application"},
    ).json()["project_id"]

    status = api_client.get(f"/api/project/{project_id}/status")
    assert status.json()["preview_available"] is True

    preview = api_client.get(f"/api/project/{project_id}/preview")
    assert preview.status_code == 200
    assert "<html>" in preview.text
    assert f"/api/project/{project_id}/preview/dist/assets/app.js" in preview.text
    assert preview.headers["content-security-policy"].startswith("sandbox allow-scripts")

    asset = api_client.get(f"/api/project/{project_id}/preview/dist/assets/app.js")
    assert asset.text == "document.body.dataset.ready = 'true';"


def test_preview_is_unavailable_for_non_html_projects(api_client, monkeypatch):
    def fake_workflow(state, on_update=None):
        state["status"] = "COMPLETED"
        state["workflow_running"] = False
        if on_update:
            on_update(state)
        return state

    monkeypatch.setattr(main, "run_orchestrator", fake_workflow)
    project_id = api_client.post(
        "/api/project/create",
        json={"user_input": "Build a command line tool"},
    ).json()["project_id"]

    assert api_client.get(f"/api/project/{project_id}/status").json()["preview_available"] is False
    response = api_client.get(f"/api/project/{project_id}/preview")
    assert response.status_code == 404


def test_preview_rejects_assets_outside_the_generated_app(api_client, monkeypatch):
    def fake_workflow(state, on_update=None):
        output = Path(state["project_path"], "dist")
        output.mkdir()
        (output / "index.html").write_text("<html></html>", encoding="utf-8")
        state["status"] = "COMPLETED"
        state["workflow_running"] = False
        if on_update:
            on_update(state)
        return state

    monkeypatch.setattr(main, "run_orchestrator", fake_workflow)
    project_id = api_client.post(
        "/api/project/create",
        json={"user_input": "Build a static page"},
    ).json()["project_id"]

    response = api_client.get(f"/api/project/{project_id}/preview/../../../../.env")
    assert response.status_code == 404


def test_project_run_endpoints_delegate_runtime_and_require_finished_workflow(api_client, monkeypatch):
    monkeypatch.setattr(
        main,
        "run_orchestrator",
        lambda state, on_update=None: {
            **state,
            "workflow_running": False,
            "status": "COMPLETED",
        },
    )
    created = api_client.post(
        "/api/project/create",
        json={"user_input": "Build a small web app"},
    )
    project_id = created.json()["project_id"]
    state = main.PROJECT_STORE[project_id]
    state["workflow_running"] = False
    expected = {
        "status": "ready",
        "message": "Project is ready.",
        "logs": "",
        "services": [{"label": "Frontend", "url": "http://127.0.0.1:49152", "ready": True}],
    }
    calls = []
    monkeypatch.setattr(main, "start_project_run", lambda pid, path: calls.append((pid, path)) or expected)
    monkeypatch.setattr(main, "get_project_run", lambda pid: expected)
    monkeypatch.setattr(main, "stop_project_run", lambda pid: {"status": "stopped"})

    assert api_client.post(f"/api/project/{project_id}/run").json() == expected
    assert calls == [(project_id, state["project_path"])]
    assert api_client.get(f"/api/project/{project_id}/run").json() == expected
    assert api_client.post(f"/api/project/{project_id}/stop").json() == {"status": "stopped"}


def test_project_run_rejects_running_workflow_and_unsupported_project(api_client, monkeypatch):
    monkeypatch.setattr(
        main,
        "run_orchestrator",
        lambda state, on_update=None: {
            **state,
            "workflow_running": False,
            "status": "COMPLETED",
        },
    )
    created = api_client.post(
        "/api/project/create",
        json={"user_input": "Build a small web app"},
    )
    project_id = created.json()["project_id"]
    main.PROJECT_STORE[project_id]["workflow_running"] = True
    response = api_client.post(f"/api/project/{project_id}/run")
    assert response.status_code == 409

    main.PROJECT_STORE[project_id]["workflow_running"] = False
    monkeypatch.setattr(
        main,
        "start_project_run",
        lambda pid, path: (_ for _ in ()).throw(RuntimeError("No supported app entry point found.")),
    )
    response = api_client.post(f"/api/project/{project_id}/run")
    assert response.status_code == 422
    assert "No supported app entry point" in response.json()["detail"]


def test_health_reports_ollama_as_configured_without_cloud_keys(api_client, monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    health = api_client.get("/")

    assert health.status_code == 200
    assert health.json()["llm_configured"] is True
    assert health.json()["llm_provider"] == "Ollama"


def test_preview_allows_same_origin_and_sibling_assets_inside_project(api_client, monkeypatch):
    def fake_workflow(state, on_update=None):
        public_dir = Path(state["project_path"], "public")
        src_dir = Path(state["project_path"], "src")
        public_dir.mkdir(parents=True)
        src_dir.mkdir(parents=True)
        (public_dir / "index.html").write_text(
            '<html><head><link rel="stylesheet" href="/src/style.css"></head>'
            '<body><script src="../src/app.js"></script></body></html>',
            encoding="utf-8",
        )
        (src_dir / "style.css").write_text("body { background: #111; }", encoding="utf-8")
        (src_dir / "app.js").write_text("console.log('connected');", encoding="utf-8")
        state["status"] = "COMPLETED"
        state["workflow_running"] = False
        if on_update:
            on_update(state)
        return state

    monkeypatch.setattr(main, "run_orchestrator", fake_workflow)
    project_id = api_client.post(
        "/api/project/create",
        json={"user_input": "Build a multi-file web app"},
    ).json()["project_id"]

    preview = api_client.get(f"/api/project/{project_id}/preview")
    assert preview.status_code == 200
    assert "allow-same-origin" in preview.headers["content-security-policy"]
    assert f"/api/project/{project_id}/preview/src/style.css" in preview.text

    css = api_client.get(f"/api/project/{project_id}/preview/src/style.css")
    assert css.status_code == 200
    assert "background: #111" in css.text

    js = api_client.get(f"/api/project/{project_id}/preview/src/app.js")
    assert js.status_code == 200
    assert "connected" in js.text


def test_preview_injects_backend_api_base_url_for_hybrid_projects(api_client, monkeypatch):
    def fake_workflow(state, on_update=None):
        Path(state["project_path"]).mkdir(parents=True, exist_ok=True)
        Path(state["project_path"], "index.html").write_text(
            "<html><head><title>Hybrid</title></head><body>Hi</body></html>",
            encoding="utf-8",
        )
        state["status"] = "COMPLETED"
        state["workflow_running"] = False
        if on_update:
            on_update(state)
        return state

    monkeypatch.setattr(main, "run_orchestrator", fake_workflow)
    monkeypatch.setattr(
        main,
        "get_project_run",
        lambda pid: {
            "status": "ready",
            "services": [{"label": "Backend", "url": "http://127.0.0.1:45555/", "ready": True}],
        },
    )
    project_id = api_client.post(
        "/api/project/create",
        json={"user_input": "Build a hybrid FastAPI and HTML app"},
    ).json()["project_id"]

    preview = api_client.get(f"/api/project/{project_id}/preview")
    assert preview.status_code == 200
    assert 'window.API_BASE_URL = "http://127.0.0.1:45555"' in preview.text


def test_persist_project_retries_transient_permission_error(api_client, monkeypatch):
    calls = {"attempts": 0}
    real_replace = main.os.replace

    def flaky_replace(src, dst):
        calls["attempts"] += 1
        if calls["attempts"] == 1:
            raise PermissionError("simulated Windows lock")
        return real_replace(src, dst)

    monkeypatch.setattr(main.os, "replace", flaky_replace)
    state = {"project_id": "retrylock", "status": "INITIALIZED", "logs": []}
    main._persist_project(state)
    assert calls["attempts"] == 2
    assert main._state_file("retrylock").is_file()
