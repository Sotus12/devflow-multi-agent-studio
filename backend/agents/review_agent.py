import json
import os
from typing import Dict, Any
from backend.agents.utils import get_llm, parse_json_response
from backend.tools.file_tools import read_file

def run_review_agent(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Code Review Agent (Person 2):
    Evaluates generated code quality, architecture compliance, security risks,
    and produces structured quality scores and issue recommendations.
    """
    project_path = state.get("project_path", "")
    generated_files = state.get("generated_files", [])

    code_sections = []
    review_errors = []
    for filename in generated_files:
        try:
            full_path = os.path.join(project_path, filename) if project_path else filename
            if os.path.exists(full_path):
                content = read_file(full_path)
                code_sections.append(f"=== {filename} ===\n{content}")
        except (OSError, PermissionError, UnicodeDecodeError) as error:
            review_errors.append(f"{filename}: {error}")

    all_code = "\n\n".join(code_sections) if code_sections else "No source code provided for review."
    if review_errors or not code_sections:
        reason = (
            f"Unable to read generated files for review: {'; '.join(review_errors)}"
            if review_errors
            else "No generated files were available for review."
        )
        state["degraded"] = True
        state["review_results"] = {
            "score": 0,
            "status": "NEEDS_WORK",
            "issues": [],
            "summary": reason,
        }
        state["status"] = "REVIEW_COMPLETED"
        state["logs"].append({"agent": "Code Review Agent", "message": reason})
        return state

    prompt = f"""
You are a senior code reviewer. Carefully audit the generated files for real bugs, broken links/imports, mismatched DOM IDs or API contracts, missing error handling, security issues (XSS/SQLi/traversal), and alignment with the project requirements.

Project Request: {state.get("user_input", "")}

{all_code}

Return a JSON object (cite only real files, line numbers, and issues actually observed in the code above):
{{
    "score": 85,
    "status": "APPROVED",
    "issues": [
        {{
            "severity": "LOW",
            "file": "actual/relative/path.ext",
            "line": 1,
            "recommendation": "Specific actionable improvement for this actual file"
        }}
    ],
    "summary": "Concise technical review summarizing strengths and verified issues."
}}

severity must be: HIGH, MEDIUM, or LOW
status must be: APPROVED or NEEDS_WORK
If there are no genuine issues, return an empty `"issues": []` list.
Return ONLY valid JSON.
"""

    try:
        llm = get_llm(model_name="gpt-4o-mini", temperature=0.1)
        response = llm.invoke(prompt)
        raw_content = response.content if hasattr(response, "content") else str(response)
        parsed = parse_json_response(raw_content)
        if not isinstance(parsed, dict):
            raise ValueError("Review response must be a JSON object.")
        status = str(parsed.get("status", "")).upper()
        if status not in {"APPROVED", "NEEDS_WORK"}:
            raise ValueError("Review response must explicitly approve or request changes.")
        score = parsed.get("score")
        if not isinstance(score, (int, float)) or isinstance(score, bool) or not 0 <= score <= 100:
            raise ValueError("Review response must include a score from 0 to 100.")
        issues = parsed.get("issues")
        if not isinstance(issues, list):
            raise ValueError("Review response must include an issues list.")
        summary = parsed.get("summary")
        if not isinstance(summary, str) or not summary.strip():
            raise ValueError("Review response must include a summary.")

        state["review_results"] = {
            "score": score,
            "status": status,
            "issues": issues,
            "summary": summary
        }
        state["status"] = "REVIEW_COMPLETED"
        state["logs"].append({
            "agent": "Code Review Agent",
            "message": f"Review complete. Score: {state['review_results']['score']}/100. Status: {state['review_results']['status']}. Issues found: {len(state['review_results']['issues'])}"
        })
    except Exception as e:
        state["degraded"] = True
        # Fallback review result
        state["review_results"] = {
            "score": 0,
            "status": "NEEDS_WORK",
            "issues": [],
            "summary": f"Review failed; approval was not assumed: {str(e)}"
        }
        state["status"] = "REVIEW_COMPLETED"
        state["logs"].append({
            "agent": "Code Review Agent",
            "message": state["review_results"]["summary"]
        })

    return state
