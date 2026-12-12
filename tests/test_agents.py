import json
from pathlib import Path
from types import SimpleNamespace

from backend.agents import (
    architecture_agent,
    developer_agent,
    requirement_agent,
    review_agent,
    testing_agent,
)


def _state(project_path=""):
    return {
        "user_input": "Create a CSV cleaner that removes duplicate rows",
        "current_task": "",
        "project_name": "CSV cleaner",
        "requirements": {
            "title": "CSV cleaner",
            "functional_requirements": ["Remove duplicate rows from CSV files"],
        },
        "architecture": {},
        "project_path": project_path,
        "generated_files": [],
        "test_results": {},
        "retry_count": 0,
        "logs": [],
        "degraded": False,
    }


def _fake_llm_response(content):
    return SimpleNamespace(invoke=lambda prompt: SimpleNamespace(content=content))


def _reviewable_state(tmp_path, monkeypatch):
    import backend.tools.file_tools as file_tools

    monkeypatch.setattr(file_tools, "SAFE_ROOT", str(tmp_path))
    project_path = tmp_path / "reviewable-project"
    project_path.mkdir()
    (project_path / "csv_cleaner.py").write_text("def clean(rows): return rows", encoding="utf-8")
    state = _state(str(project_path))
    state["generated_files"] = ["csv_cleaner.py"]
    return state


def test_requirement_agent_records_request_specific_requirements(monkeypatch):
    result = {
        "title": "CSV cleaner",
        "description": "Remove duplicate CSV rows.",
        "user_stories": ["As an analyst, I can remove duplicate rows."],
        "functional_requirements": ["Preserve the first occurrence of each row."],
        "non_functional_requirements": ["Process large files efficiently."],
        "tasks": [{"id": 1, "task": "Implement CSV deduplication", "status": "pending"}],
    }
    monkeypatch.setattr(
        requirement_agent,
        "get_llm",
        lambda **kwargs: _fake_llm_response(json.dumps(result)),
    )

    state = requirement_agent.run_requirement_agent(_state())

    assert state["requirements"]["title"] == "CSV cleaner"
    assert state["tasks"] == result["tasks"]
    assert state["logs"][-1]["agent"] == "Planning Agent"


def test_requirement_agent_keeps_original_request_for_follow_up(monkeypatch):
    result = {
        "title": "SprintBoard",
        "description": "Persistent project and task tracker.",
        "user_stories": ["Create projects", "Manage tasks", "Add health check"],
        "functional_requirements": ["Persist tasks in SQLite", "Expose a health endpoint"],
        "non_functional_requirements": [],
        "tasks": [],
    }
    prompts = []
    monkeypatch.setattr(
        requirement_agent,
        "get_llm",
        lambda **kwargs: SimpleNamespace(
            invoke=lambda prompt: (
                prompts.append(prompt) or SimpleNamespace(content=json.dumps(result))
            )
        ),
    )
    state = _state()
    state["user_input"] = "Build SprintBoard with React, FastAPI, and SQLite."
    state["current_task"] = "Fix the failing task creation endpoint."
    state["requirements"]["functional_requirements"] = ["Persist tasks in SQLite"]

    requirement_agent.run_requirement_agent(state)

    assert "Build SprintBoard with React, FastAPI, and SQLite." in prompts[0]
    assert "Fix the failing task creation endpoint." in prompts[0]
    assert "Persist tasks in SQLite" in prompts[0]


def test_architecture_agent_uses_request_specific_file_structure(monkeypatch):
    result = {
        "stack": {"language": "Python", "testing": "pytest"},
        "structure": ["csv_cleaner.py", "tests/test_csv_cleaner.py"],
        "apis": [],
        "database_schema": [],
    }
    prompts = []

    def fake_llm(**kwargs):
        response = _fake_llm_response(json.dumps(result))
        original_invoke = response.invoke

        def capture(prompt):
            prompts.append(prompt)
            return original_invoke(prompt)

        response.invoke = capture
        return response

    monkeypatch.setattr(architecture_agent, "get_llm", fake_llm)
    state = _state()

    result_state = architecture_agent.run_architecture_agent(state)

    assert result_state["architecture"]["structure"] == result["structure"]
    assert "database.py" not in prompts[0]
    assert "CSV cleaner" in prompts[0]


def test_architecture_agent_keeps_existing_stack_and_project_scope_for_follow_up(monkeypatch):
    result = {
        "stack": {"language": "Python", "framework": "FastAPI", "testing": "pytest"},
        "structure": ["backend/main.py", "frontend/src/App.tsx"],
        "apis": [{"method": "POST", "path": "/tasks"}],
        "database_schema": [],
    }
    prompts = []
    monkeypatch.setattr(
        architecture_agent,
        "get_llm",
        lambda **kwargs: SimpleNamespace(
            invoke=lambda prompt: (
                prompts.append(prompt) or SimpleNamespace(content=json.dumps(result))
            )
        ),
    )
    state = _state()
    state["user_input"] = "Build a full-stack SprintBoard with React and FastAPI."
    state["current_task"] = "Fix task creation."
    state["architecture"] = {"stack": {"language": "Python", "framework": "FastAPI"}}
    state["generated_files"] = ["backend/main.py", "frontend/src/App.tsx"]

    architecture_agent.run_architecture_agent(state)

    assert "Build a full-stack SprintBoard with React and FastAPI." in prompts[0]
    assert "Fix task creation." in prompts[0]
    assert "backend/main.py" in prompts[0]


def test_developer_agent_writes_only_architecture_files(monkeypatch, tmp_path):
    import backend.tools.file_tools as file_tools

    monkeypatch.setattr(file_tools, "SAFE_ROOT", str(tmp_path))
    project_path = tmp_path / "csv-cleaner"
    files = [
        {"filename": "csv_cleaner.py", "content": "def clean(rows): return rows"},
        {"filename": "tests/test_csv_cleaner.py", "content": "def test_clean(): assert True"},
    ]
    monkeypatch.setattr(
        developer_agent,
        "get_llm",
        lambda **kwargs: _fake_llm_response(json.dumps(files)),
    )
    state = _state(str(project_path))
    state["architecture"] = {"structure": [file["filename"] for file in files]}

    result = developer_agent.run_developer_agent(state)

    assert sorted(path.replace("\\", "/") for path in result["generated_files"]) == sorted(
        file["filename"] for file in files
    )
    assert Path(project_path, "csv_cleaner.py").is_file()
    assert not Path(project_path, "main.py").exists()
    assert result["logs"][-1]["agent"] == "Coding Agent"


def test_developer_agent_does_not_substitute_generic_files_on_failure(monkeypatch, tmp_path):
    import backend.tools.file_tools as file_tools

    monkeypatch.setattr(file_tools, "SAFE_ROOT", str(tmp_path))
    project_path = tmp_path / "failed-project"
    monkeypatch.setattr(
        developer_agent,
        "get_llm",
        lambda **kwargs: (_ for _ in ()).throw(RuntimeError("model unavailable")),
    )
    state = _state(str(project_path))
    state["architecture"] = {"structure": ["main.py"]}

    result = developer_agent.run_developer_agent(state)

    assert result["generated_files"] == []
    assert not project_path.exists()
    assert result["status"] == "DEVELOPMENT_FAILED"
    assert "Coding Agent" == result["logs"][-1]["agent"]


def test_developer_agent_rejects_paths_escaping_project_root(monkeypatch, tmp_path):
    import backend.tools.file_tools as file_tools

    monkeypatch.setattr(file_tools, "SAFE_ROOT", str(tmp_path))
    project_path = tmp_path / "project"
    monkeypatch.setattr(
        developer_agent,
        "get_llm",
        lambda **kwargs: _fake_llm_response(json.dumps([
            {"filename": "../outside.py", "content": "unsafe"},
        ])),
    )
    state = _state(str(project_path))
    state["architecture"] = {"structure": ["outside.py"]}

    result = developer_agent.run_developer_agent(state)

    assert result["status"] == "DEVELOPMENT_FAILED"
    assert not (tmp_path / "outside.py").exists()


def test_testing_agent_runs_project_test_script_and_reports_its_result(monkeypatch, tmp_path):
    project_path = tmp_path / "js-project"
    project_path.mkdir()
    (project_path / "package.json").write_text(
        json.dumps({"scripts": {"test": "vitest run", "build": "vite build"}}),
        encoding="utf-8",
    )
    commands = []

    def fake_execute(command, cwd, timeout):
        commands.append((command, cwd, timeout))
        return {
            "exit_code": 1,
            "stdout": "2 tests failed",
            "stderr": "",
        }

    monkeypatch.setattr(testing_agent, "execute_command", fake_execute)
    state = _state(str(project_path))

    result = testing_agent.run_testing_agent(state)

    assert commands[0][0] == "npm test"
    assert result["test_results"]["passed"] is False
    assert result["test_results"]["kind"] == "test"
    assert result["logs"][-1]["agent"] == "Testing Agent"


def test_testing_agent_does_not_count_build_only_as_a_passing_test(monkeypatch, tmp_path):
    project_path = tmp_path / "build-only"
    project_path.mkdir()
    (project_path / "package.json").write_text(
        json.dumps({"scripts": {"build": "vite build"}}),
        encoding="utf-8",
    )
    monkeypatch.setattr(
        testing_agent,
        "execute_command",
        lambda command, cwd, timeout: {
            "exit_code": 0,
            "stdout": "",
            "stderr": "",
        },
    )

    result = testing_agent.run_testing_agent(_state(str(project_path)))

    assert result["test_results"]["command_passed"] is True
    assert result["test_results"]["passed"] is False
    assert "no test suite" in result["test_results"]["summary"].lower()


def test_testing_agent_discovers_nested_backend_tests_and_frontend_build(monkeypatch, tmp_path):
    backend_tests = tmp_path / "backend" / "tests"
    frontend = tmp_path / "frontend"
    backend_tests.mkdir(parents=True)
    frontend.mkdir()
    (backend_tests / "test_api.py").write_text("def test_api(): assert True", encoding="utf-8")
    (frontend / "package.json").write_text(
        json.dumps({"scripts": {"build": "vite build"}}),
        encoding="utf-8",
    )
    commands = []

    def fake_execute(command, cwd, timeout):
        commands.append((command, Path(cwd)))
        return {"exit_code": 0, "stdout": "1 passed", "stderr": ""}

    monkeypatch.setattr(testing_agent, "execute_command", fake_execute)

    result = testing_agent.run_testing_agent(_state(str(tmp_path)))

    assert len(commands) == 2
    assert "--rootdir=." in commands[0][0]
    assert "--confcutdir=." in commands[0][0]
    assert "backend/tests/test_api.py" in commands[0][0]
    assert commands[0][1] == tmp_path
    assert commands[1] == ("npm run build", frontend)
    assert result["test_results"]["passed"] is True
    assert "Package build (frontend): passed" in result["test_results"]["summary"]


def test_testing_agent_fails_if_any_discovered_build_fails(monkeypatch, tmp_path):
    tests = tmp_path / "tests"
    frontend = tmp_path / "frontend"
    tests.mkdir()
    frontend.mkdir()
    (tests / "test_app.py").write_text("def test_app(): assert True", encoding="utf-8")
    (frontend / "package.json").write_text(
        json.dumps({"scripts": {"build": "vite build"}}),
        encoding="utf-8",
    )

    def fake_execute(command, cwd, timeout):
        if command == "npm run build":
            return {"exit_code": 1, "stdout": "", "stderr": "index.html missing"}
        return {"exit_code": 0, "stdout": "1 passed", "stderr": ""}

    monkeypatch.setattr(testing_agent, "execute_command", fake_execute)

    result = testing_agent.run_testing_agent(_state(str(tmp_path)))

    assert result["test_results"]["passed"] is False
    assert "index.html missing" in result["test_results"]["stdout"]


def test_testing_agent_uses_only_project_tests_not_workspace_pytest_config(monkeypatch, tmp_path):
    test_dir = tmp_path / "backend" / "tests"
    test_dir.mkdir(parents=True)
    (test_dir / "test_generated.py").write_text("def test_generated(): assert True", encoding="utf-8")
    commands = []
    monkeypatch.setattr(
        testing_agent,
        "execute_command",
        lambda command, cwd, timeout: (
            commands.append(command) or {"exit_code": 0, "stdout": "1 passed", "stderr": ""}
        ),
    )

    result = testing_agent.run_testing_agent(_state(str(tmp_path)))

    assert result["test_results"]["passed"] is True
    assert len(commands) == 1
    assert "--rootdir=." in commands[0]
    assert "backend/tests/test_generated.py" in commands[0]
    assert "D:\\\\ai-software-engineering-workspace\\\\tests" not in commands[0]


def test_testing_agent_finds_python_tests_beside_frontend_package_json(monkeypatch, tmp_path):
    frontend = tmp_path / "frontend"
    tests = tmp_path / "backend" / "tests"
    frontend.mkdir()
    tests.mkdir(parents=True)
    (frontend / "package.json").write_text(
        json.dumps({"scripts": {"build": "vite build"}}),
        encoding="utf-8",
    )
    (tests / "test_api.py").write_text("def test_api(): assert True", encoding="utf-8")
    calls = []

    def fake_execute(command, cwd, timeout):
        calls.append((command, Path(cwd)))
        return {"exit_code": 0, "stdout": "2 passed", "stderr": ""}

    monkeypatch.setattr(testing_agent, "execute_command", fake_execute)

    result = testing_agent.run_testing_agent(_state(str(tmp_path)))

    assert result["test_results"]["passed"] is True
    assert len(calls) == 2
    assert "--rootdir=." in calls[0][0]
    assert calls[1] == ("npm run build", frontend)


def test_testing_agent_fails_if_frontend_code_has_no_test_script(monkeypatch, tmp_path):
    frontend = tmp_path / "frontend"
    (frontend / "src").mkdir(parents=True)
    (frontend / "package.json").write_text(
        json.dumps({"scripts": {"build": "vite build"}}),
        encoding="utf-8",
    )
    (tmp_path / "backend" / "tests").mkdir(parents=True)
    (tmp_path / "backend" / "tests" / "test_api.py").write_text(
        "def test_api(): assert True",
        encoding="utf-8",
    )
    monkeypatch.setattr(
        testing_agent,
        "execute_command",
        lambda command, cwd, timeout: {"exit_code": 0, "stdout": "1 passed", "stderr": ""},
    )

    result = testing_agent.run_testing_agent(_state(str(tmp_path)))

    assert result["test_results"]["passed"] is False
    assert "no test script" in result["test_results"]["stdout"].lower()


def test_testing_agent_reports_missing_tests_even_when_frontend_build_succeeds(monkeypatch, tmp_path):
    frontend = tmp_path / "frontend"
    frontend.mkdir()
    (frontend / "package.json").write_text(
        json.dumps({"scripts": {"build": "vite build"}}),
        encoding="utf-8",
    )
    monkeypatch.setattr(
        testing_agent,
        "execute_command",
        lambda command, cwd, timeout: {"exit_code": 0, "stdout": "", "stderr": ""},
    )

    result = testing_agent.run_testing_agent(_state(str(tmp_path)))

    assert result["test_results"]["passed"] is False
    assert "No test suite was found" in result["test_results"]["summary"]


def test_review_agent_does_not_hide_unapproved_findings(monkeypatch, tmp_path):
    review = {
        "score": 55,
        "status": "NEEDS_WORK",
        "issues": [{"severity": "HIGH", "file": "csv_cleaner.py", "line": 1}],
        "summary": "Input validation is missing.",
    }
    monkeypatch.setattr(
        review_agent,
        "get_llm",
        lambda **kwargs: _fake_llm_response(json.dumps(review)),
    )

    result = review_agent.run_review_agent(_reviewable_state(tmp_path, monkeypatch))

    assert result["review_results"]["status"] == "NEEDS_WORK"
    assert result["review_results"]["issues"] == review["issues"]
    assert result["logs"][-1]["agent"] == "Code Review Agent"


def test_review_agent_does_not_approve_incomplete_model_response(monkeypatch, tmp_path):
    monkeypatch.setattr(
        review_agent,
        "get_llm",
        lambda **kwargs: _fake_llm_response(json.dumps({"score": 90, "issues": []})),
    )

    result = review_agent.run_review_agent(_reviewable_state(tmp_path, monkeypatch))

    assert result["review_results"]["status"] == "NEEDS_WORK"
    assert result["degraded"] is True
    assert "approval was not assumed" in result["review_results"]["summary"]


def test_review_agent_does_not_approve_when_no_files_exist(monkeypatch):
    monkeypatch.setattr(
        review_agent,
        "get_llm",
        lambda **kwargs: (_ for _ in ()).throw(AssertionError("Review should not run")),
    )

    result = review_agent.run_review_agent(_state())

    assert result["review_results"]["status"] == "NEEDS_WORK"
    assert "No generated files" in result["review_results"]["summary"]


def test_testing_agent_validates_connected_static_html_project(tmp_path):
    (tmp_path / "index.html").write_text(
        '<html><head><link rel="stylesheet" href="style.css"></head><body><script src="app.js"></script></body></html>',
        encoding="utf-8",
    )
    (tmp_path / "style.css").write_text("body { color: white; }", encoding="utf-8")
    (tmp_path / "app.js").write_text("console.log('ready');", encoding="utf-8")

    result = testing_agent.run_testing_agent(_state(str(tmp_path)))

    assert result["test_results"]["passed"] is True
    assert "Static web preview: passed" in result["test_results"]["summary"]


def test_testing_agent_rejects_broken_asset_link_or_unbundled_imports(tmp_path):
    (tmp_path / "index.html").write_text(
        '<html><head><link rel="stylesheet" href="missing.css"></head><body></body></html>',
        encoding="utf-8",
    )
    broken = testing_agent.run_testing_agent(_state(str(tmp_path)))
    assert broken["test_results"]["passed"] is False
    assert "missing.css" in broken["test_results"]["stdout"]

    (tmp_path / "index.html").write_text(
        '<html><body><div id="root"></div><script src="app.js"></script></body></html>',
        encoding="utf-8",
    )
    (tmp_path / "app.js").write_text("import React from 'react';", encoding="utf-8")
    unbundled = testing_agent.run_testing_agent(_state(str(tmp_path)))
    assert unbundled["test_results"]["passed"] is False
    assert "bare package imports" in unbundled["test_results"]["stdout"]

    (tmp_path / "index.html").write_text(
        '<html><body><script src="broken.js"></script></body></html>',
        encoding="utf-8",
    )
    (tmp_path / "app.js").unlink()
    (tmp_path / "broken.js").write_text("function oops( {", encoding="utf-8")
    bad_syntax = testing_agent.run_testing_agent(_state(str(tmp_path)))
    assert bad_syntax["test_results"]["passed"] is False
    assert "JavaScript syntax error" in bad_syntax["test_results"]["stdout"]

    (tmp_path / "index.html").write_text(
        '<html><body><div class="timer">25:00</div><script src="mismatch.js"></script></body></html>',
        encoding="utf-8",
    )
    (tmp_path / "broken.js").unlink()
    (tmp_path / "mismatch.js").write_text("document.getElementById('timer').textContent = '25:00';", encoding="utf-8")
    dom_mismatch = testing_agent.run_testing_agent(_state(str(tmp_path)))
    assert dom_mismatch["test_results"]["passed"] is False
    assert "DOM ID mismatch" in dom_mismatch["test_results"]["stdout"]
    assert "timer" in dom_mismatch["test_results"]["stdout"]

    (tmp_path / "index.html").write_text(
        '<html><body><div id="timer">25:00</div><button id="pause" disabled>Pause</button><script src="mismatch.js"></script></body></html>',
        encoding="utf-8",
    )
    disabled_lock = testing_agent.run_testing_agent(_state(str(tmp_path)))
    assert disabled_lock["test_results"]["passed"] is False
    assert "disabled" in disabled_lock["test_results"]["stdout"].lower()


def test_developer_agent_batches_large_structures_with_cross_file_context(monkeypatch, tmp_path):
    import backend.tools.file_tools as file_tools

    monkeypatch.setattr(file_tools, "SAFE_ROOT", str(tmp_path))
    project_path = tmp_path / "complex-app"
    prompts = []
    responses = [
        json.dumps([
            {"filename": "main.py", "content": "from fastapi import FastAPI\napp = FastAPI()"},
            {"filename": "index.html", "content": "<html><head><link rel='stylesheet' href='style.css'></head><body><script src='script.js'></script></body></html>"},
            {"filename": "style.css", "content": "body { margin: 0; }"},
        ]),
        json.dumps([
            {"filename": "script.js", "content": "const API_BASE = window.API_BASE_URL || '';"},
            {"filename": "tests/test_main.py", "content": "def test_ok(): assert True"},
        ]),
    ]

    def fake_llm(prompt):
        prompts.append(prompt)
        return SimpleNamespace(content=responses[len(prompts) - 1])

    monkeypatch.setattr(
        developer_agent,
        "get_llm",
        lambda **kwargs: SimpleNamespace(invoke=fake_llm),
    )
    state = _state(str(project_path))
    state["architecture"] = {
        "stack": {"language": "Python + JS", "framework": "FastAPI"},
        "structure": ["main.py", "index.html", "style.css", "script.js", "tests/test_main.py"],
        "apis": [{"method": "GET", "path": "/api/items"}],
        "database_schema": [],
    }

    result = developer_agent.run_developer_agent(state)

    assert len(prompts) == 2
    assert "main.py" in prompts[1]
    assert "FastAPI()" in prompts[1]
    assert result["development_failed"] is False
    assert len(result["generated_files"]) == 5


def test_developer_agent_retry_targets_only_failing_python_files(monkeypatch, tmp_path):
    import backend.tools.file_tools as file_tools

    monkeypatch.setattr(file_tools, "SAFE_ROOT", str(tmp_path))
    project_path = tmp_path / "retry-target"
    project_path.mkdir()
    (project_path / "main.py").write_text("# broken", encoding="utf-8")
    (project_path / "tests").mkdir()
    (project_path / "tests" / "test_main.py").write_text("def test_x(): assert False", encoding="utf-8")
    (project_path / "index.html").write_text("<html><body>Intact UI</body></html>", encoding="utf-8")
    (project_path / "style.css").write_text("body {}", encoding="utf-8")

    prompts = []
    monkeypatch.setattr(
        developer_agent,
        "get_llm",
        lambda **kwargs: SimpleNamespace(
            invoke=lambda prompt: (
                prompts.append(prompt)
                or SimpleNamespace(content=json.dumps([
                    {"filename": "main.py", "content": "# fixed"},
                    {"filename": "tests/test_main.py", "content": "def test_x(): assert True"},
                ]))
            )
        ),
    )
    state = _state(str(project_path))
    state["retry_count"] = 1
    state["test_results"] = {"passed": False, "summary": "Python tests: failed", "stdout": "AssertionError"}
    state["architecture"] = {"structure": ["main.py", "tests/test_main.py", "index.html", "style.css"]}

    result = developer_agent.run_developer_agent(state)

    batch_line = next(line for line in prompts[0].splitlines() if "Files to generate in THIS batch" in line)
    assert len(prompts) == 1
    assert "main.py" in batch_line
    assert "tests/test_main.py" in batch_line
    assert "index.html" not in batch_line
    assert "style.css" not in batch_line
    assert (project_path / "index.html").read_text(encoding="utf-8") == "<html><body>Intact UI</body></html>"
    assert result["development_failed"] is False
