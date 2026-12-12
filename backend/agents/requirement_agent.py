import json
import os
from typing import Dict, Any
from backend.agents.utils import get_llm, parse_json_response

def run_requirement_agent(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Requirement Agent (Person 2):
    Analyzes raw user input and generates structured project requirements, user stories,
    functional/non-functional requirements, and an actionable task list.
    """
    user_input = state.get("user_input", "")
    current_task = state.get("current_task", "")
    existing_requirements = state.get("requirements", {})

    prompt = f"""
You are a senior software engineer analyzing a project requirement.

Original project request:
{user_input}

Follow-up request (empty for a new project):
{current_task or "(none)"}

Existing cumulative requirements:
{json.dumps(existing_requirements, indent=2)}

For a follow-up, preserve the original product and every still-relevant existing
requirement. Treat the follow-up as an incremental change, not a replacement
project. Return the complete cumulative requirements and tasks after applying
the follow-up. For a new project, derive them from the original project request.

Produce a comprehensive, actionable JSON specification capturing all requested features, UI views, data entities, validations, and edge cases with exactly these keys:
{{
    "title": "short project title",
    "description": "concise technical overview",
    "user_stories": ["As a user, I want...", ...],
    "functional_requirements": ["The system must...", ...],
    "non_functional_requirements": ["The system should be fast...", ...],
    "tasks": [
        {{"id": 1, "task": "concrete engineering task description", "status": "pending"}},
        ...
    ]
}}

Return ONLY valid JSON, no markdown, no explanation.
"""

    try:
        llm = get_llm(model_name="gpt-4o-mini", temperature=0.2)
        response = llm.invoke(prompt)
        raw_content = response.content if hasattr(response, "content") else str(response)
        parsed = parse_json_response(raw_content)

        state["requirements"] = {
            "title": parsed.get("title", "Project Specification"),
            "description": parsed.get("description", user_input),
            "user_stories": parsed.get("user_stories", []),
            "functional_requirements": parsed.get("functional_requirements", []),
            "non_functional_requirements": parsed.get("non_functional_requirements", [])
        }
        if not state.get("current_task"):
            state["project_name"] = state["requirements"]["title"]
        state["tasks"] = parsed.get("tasks", [])
        state["status"] = "REQUIREMENTS_COMPLETED"
        state["logs"].append({
            "agent": "Planning Agent",
            "message": f"Generated {len(state['requirements']['user_stories'])} user stories and {len(state['tasks'])} tasks."
        })
    except Exception as e:
        state["degraded"] = True
        state["requirements"] = {
            "title": state.get("project_name", "Project requirements"),
            "description": user_input + (f"\n\nFollow-up request: {current_task}" if current_task else ""),
            "user_stories": [],
            "functional_requirements": [],
            "non_functional_requirements": []
        }
        state["tasks"] = []
        state["status"] = "REQUIREMENTS_FAILED"
        state["logs"].append({
            "agent": "Planning Agent",
            "message": f"Requirements analysis failed; no generic requirements were substituted: {str(e)}"
        })

    return state
