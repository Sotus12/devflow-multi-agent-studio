from backend.workflow import graph
from backend.workflow.graph import _completion_status, increment_retry, route_after_testing


def test_failed_tests_route_to_retry_without_mutating_state():
    state = {
        "test_results": {"passed": False},
        "architecture": {"structure": ["src/main.py"]},
        "retry_count": 0,
        "max_retries": 2,
        "logs": [],
    }

    assert route_after_testing(state) == "developer"
    assert state["retry_count"] == 0
    retried = increment_retry(state)
    assert retried["retry_count"] == 1
    assert len(retried["logs"]) == 1
    assert state["logs"] == []


def test_failed_tests_stop_retrying_at_configured_limit():
    state = {
        "test_results": {"passed": False},
        "architecture": {"structure": ["src/main.py"]},
        "retry_count": 2,
        "max_retries": 2,
        "logs": [],
    }

    assert route_after_testing(state) == "review"


def test_missing_architecture_does_not_trigger_repeated_code_retries():
    state = {
        "test_results": {"passed": False},
        "architecture": {},
        "retry_count": 0,
        "max_retries": 3,
        "logs": [],
    }

    assert route_after_testing(state) == "review"


def test_passing_tests_skip_retries():
    state = {
        "test_results": {"passed": True},
        "architecture": {"structure": ["src/main.py"]},
        "retry_count": 0,
        "max_retries": 2,
        "logs": [],
    }

    assert route_after_testing(state) == "review"


def test_workflow_only_reports_completion_after_tests_and_review_pass():
    state = {
        "test_results": {"passed": True},
        "review_results": {"status": "NEEDS_WORK"},
        "degraded": False,
    }

    assert _completion_status(state) == "COMPLETED_WITH_ERRORS"
    state["review_results"]["status"] = "APPROVED"
    assert _completion_status(state) == "COMPLETED"
    state["degraded"] = True
    assert _completion_status(state) == "COMPLETED_WITH_ERRORS"


def test_orchestrator_publishes_phases_and_retries_test_failures(monkeypatch, tmp_path):
    attempts = {"tests": 0, "development": 0}

    def requirement(state):
        state["tasks"] = [{"id": 1, "task": "build", "status": "pending"}]
        state["status"] = "REQUIREMENTS_COMPLETED"
        state["logs"].append({"agent": "RequirementAgent", "message": "Requirements ready"})
        return state

    def architecture(state):
        state["architecture"] = {"structure": ["main.py"]}
        state["degraded"] = True
        state["status"] = "ARCHITECTURE_COMPLETED"
        state["logs"].append({"agent": "ArchitectureAgent", "message": "Architecture ready"})
        return state

    def developer(state):
        attempts["development"] += 1
        state["status"] = "DEVELOPMENT_COMPLETED"
        state["logs"].append({"agent": "DeveloperAgent", "message": "Code ready"})
        return state

    def testing(state):
        attempts["tests"] += 1
        passed = attempts["tests"] > 1
        state["test_results"] = {"passed": passed, "summary": "passed" if passed else "failed"}
        state["status"] = "TESTING_COMPLETED"
        state["logs"].append({"agent": "TestingAgent", "message": f"Tests {passed}"})
        return state

    def review(state):
        state["review_results"] = {"summary": "review complete"}
        state["status"] = "REVIEW_COMPLETED"
        state["logs"].append({"agent": "CodeReviewAgent", "message": "Review complete"})
        return state

    monkeypatch.setattr(graph, "run_requirement_agent", requirement)
    monkeypatch.setattr(graph, "run_architecture_agent", architecture)
    monkeypatch.setattr(graph, "run_developer_agent", developer)
    monkeypatch.setattr(graph, "run_testing_agent", testing)
    monkeypatch.setattr(graph, "run_review_agent", review)
    monkeypatch.setattr(graph, "LANGGRAPH_AVAILABLE", True)
    updates = []
    initial_state = {
        "project_id": "workflowtest",
        "project_name": "Test",
        "user_input": "Build a test project",
        "current_task": "",
        "requirements": {},
        "architecture": {},
        "tasks": [],
        "project_path": str(tmp_path),
        "generated_files": [],
        "test_results": {},
        "review_results": {},
        "retry_count": 0,
        "max_retries": 1,
        "status": "INITIALIZED",
        "workflow_running": True,
        "degraded": False,
        "development_failed": False,
        "logs": [],
        "error_message": None,
    }

    result = graph.run_orchestrator(initial_state, on_update=updates.append)

    assert result["status"] == "COMPLETED_WITH_ERRORS"
    assert result["degraded"] is True
    assert result["retry_count"] == 1
    assert attempts == {"tests": 2, "development": 2}
    assert "REQUIREMENT_RUNNING" in [update["status"] for update in updates]
    assert "REVIEW_RUNNING" in [update["status"] for update in updates]
    assert updates[-1]["workflow_running"] is False
