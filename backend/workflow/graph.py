from copy import deepcopy
from typing import Dict, Any, Callable, Optional
try:
    from langgraph.graph import StateGraph, START, END
    LANGGRAPH_AVAILABLE = True
except ImportError:
    LANGGRAPH_AVAILABLE = False
    StateGraph = None
    START = None
    END = None

from backend.workflow.state import ProjectState
from backend.agents import (
    run_requirement_agent,
    run_architecture_agent,
    run_developer_agent,
    run_testing_agent,
    run_review_agent
)

PHASE_MESSAGES = {
    "requirement": ("Planning Agent", "Started breaking down the project request."),
    "architecture": ("Architecture Agent", "Started designing the project stack and structure."),
    "developer": ("Coding Agent", "Started generating or updating project files."),
    "testing": ("Testing Agent", "Started running the project test suite."),
    "review": ("Code Review Agent", "Started reviewing generated project code."),
}


def run_agent_phase(
    name: str,
    agent: Callable[[ProjectState], ProjectState],
    state: ProjectState,
    on_update: Optional[Callable[[ProjectState], None]],
) -> ProjectState:
    running_state = dict(state)
    running_state["logs"] = list(state.get("logs", []))
    running_state["status"] = f"{name.upper()}_RUNNING"
    agent_name, message = PHASE_MESSAGES[name]
    running_state["logs"].append({"agent": agent_name, "message": message})
    if on_update:
        on_update(deepcopy(running_state))
    result = agent(running_state)
    if on_update:
        on_update(deepcopy(result))
    return result


def route_after_testing(state: ProjectState) -> str:
    """
    Conditional Router defined by Person 1:
    Routes flow back to Developer Agent if tests fail and retry limit is not exceeded.
    Otherwise forwards to Code Review Agent.
    """
    test_results = state.get("test_results", {})
    passed = test_results.get("passed", False)
    if not state.get("architecture", {}).get("structure"):
        return "review"
    retry_count = state.get("retry_count", 0)
    max_retries = state.get("max_retries", 3)

    if passed or retry_count >= max_retries:
        return "review"
    else:
        return "developer"


def increment_retry(state: ProjectState) -> ProjectState:
    updated_state = dict(state)
    updated_state["logs"] = list(state.get("logs", []))
    updated_state["retry_count"] = state.get("retry_count", 0) + 1
    updated_state["logs"].append(
        {
            "agent": "Orchestrator",
            "message": f"Retrying after test failure ({updated_state['retry_count']}).",
        }
    )
    return updated_state


def _completion_status(state: ProjectState) -> str:
    checks_passed = (
        state.get("test_results", {}).get("passed", False)
        and state.get("review_results", {}).get("status") == "APPROVED"
        and not state.get("degraded", False)
    )
    return "COMPLETED" if checks_passed else "COMPLETED_WITH_ERRORS"


def build_orchestrator(on_update: Optional[Callable[[ProjectState], None]] = None):
    """
    Builds and compiles the multi-agent LangGraph workflow.
    """
    if not LANGGRAPH_AVAILABLE or StateGraph is None:
        return None

    builder = StateGraph(ProjectState)

    agents = {
        "requirement": run_requirement_agent,
        "architecture": run_architecture_agent,
        "developer": run_developer_agent,
        "testing": run_testing_agent,
        "review": run_review_agent,
    }

    def make_node(name: str, agent):
        def run(state: ProjectState) -> ProjectState:
            return run_agent_phase(name, agent, state, on_update)
        return run

    for name, agent in agents.items():
        builder.add_node(name, make_node(name, agent))
    builder.add_node("retry", increment_retry)

    # Define linear edge sequence
    builder.add_edge(START, "requirement")
    builder.add_edge("requirement", "architecture")
    builder.add_edge("architecture", "developer")
    builder.add_edge("developer", "testing")

    # Define conditional feedback loop
    builder.add_conditional_edges(
        "testing",
        route_after_testing,
        {
            "review": "review",
            "developer": "retry"
        }
    )
    builder.add_edge("retry", "developer")
    builder.add_edge("review", END)

    return builder.compile()

def run_orchestrator(
    initial_state: ProjectState,
    on_update: Optional[Callable[[ProjectState], None]] = None,
) -> ProjectState:
    """
    Executes the multi-agent workflow for a given project state.
    """
    state = dict(initial_state)
    
    if LANGGRAPH_AVAILABLE:
        app = build_orchestrator(on_update)
        if app is not None:
            final_state = app.invoke(state)
            final_state["status"] = _completion_status(final_state)
            final_state["workflow_running"] = False
            if on_update:
                on_update(final_state)
            return final_state
            
    # Sequential fallback execution loop when LangGraph module is loading
    for name, agent in (
        ("requirement", run_requirement_agent),
        ("architecture", run_architecture_agent),
    ):
        state = run_agent_phase(name, agent, state, on_update)
    
    while True:
        for name, agent in (("developer", run_developer_agent), ("testing", run_testing_agent)):
            state = run_agent_phase(name, agent, state, on_update)
        
        next_node = route_after_testing(state)
        if next_node == "review":
            break
        state = increment_retry(state)
            
    state = run_agent_phase("review", run_review_agent, state, on_update)
    state["status"] = _completion_status(state)
    state["workflow_running"] = False
    if on_update:
        on_update(state)
    return state
