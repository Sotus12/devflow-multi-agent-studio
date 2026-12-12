import json
from typing import Dict, Any
from backend.agents.utils import get_llm, parse_json_response

def run_architecture_agent(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Architecture Agent (Person 2):
    Designs system architecture including tech stack, directory layout, REST APIs,
    and database schema based on requirements.
    """
    requirements = state.get("requirements", {})
    original_request = state.get("user_input", "")
    current_task = state.get("current_task", "")
    existing_architecture = state.get("architecture", {})
    existing_files = state.get("generated_files", [])

    prompt = f"""
You are a software architect. Design the system architecture for this project.

Original project request:
{original_request}

Current follow-up request (empty for a new project):
{current_task or "(none)"}

Cumulative requirements:
{json.dumps(requirements, indent=2)}

Existing architecture:
{json.dumps(existing_architecture, indent=2)}

Existing project file paths:
{json.dumps(existing_files, indent=2)}

Design an architecture specifically for the requirements above. Return a JSON
object with exactly these keys:
{{
    "stack": {{
        "language": "language selected for this project",
        "framework": "framework selected when useful",
        "database": "database selected when persistence is required",
        "testing": "test framework suited to the selected stack"
    }},
    "structure": ["requirements-specific source and configuration paths"],
    "apis": [],
    "database_schema": []
}}

Choose technologies and files that fit the requested product and user preferences.
Do not include a database, API, frontend, or boilerplate file unless the
requirements call for it. Include a relevant test file or test directory when tests apply.
- For frontend-only or rich interactive web apps (dashboards, trackers, editors, games, multi-view tools), select standalone HTML5/CSS3/JavaScript organized modularly when complex (e.g. `index.html`, `styles.css`, and modular scripts such as `js/state.js`, `js/ui.js`, `script.js` loaded in order via `<script>` tags in `index.html`, using `localStorage` if persistence is needed and zero bundler/React/JSX/npm unless Vite/Node is explicitly requested).
- For Python CLI tools, APIs, or full-stack backends, place Python modules cleanly at the project root (`main.py`, `config.py`, `weather.py`) and tests under `tests/test_main.py` (avoid deep `src/` nesting that breaks `from main import ...` under pytest). Use FastAPI (`app = FastAPI(...)`, `CORSMiddleware`) + Python stdlib `sqlite3` or JSON persistence when persistence is needed, paired with `tests/test_main.py` (FastAPI `TestClient` + pytest) and standalone HTML/CSS/JS (`index.html`, `style.css`, `script.js`) calling `const API_BASE = window.API_BASE_URL || "";`.
- Document concrete REST API routes (`method`, `path`, `description`) in `apis` and data models/tables in `database_schema` whenever a backend or stateful data store is designed.
For follow-ups, evolve the existing architecture and preserve its stack and
working components unless the requested change requires otherwise. Include all
existing files that remain part of the complete project structure. The
descriptive values above are type hints only; replace them with concrete,
requirements-specific values and never return the placeholder text literally.
Return ONLY valid JSON.
"""

    try:
        llm = get_llm(model_name="gpt-4o-mini", temperature=0.2)
        response = llm.invoke(prompt)
        raw_content = response.content if hasattr(response, "content") else str(response)
        parsed = parse_json_response(raw_content)
        if not isinstance(parsed, dict):
            raise ValueError("Architecture response must be a JSON object.")
        if not isinstance(parsed.get("stack"), dict):
            raise ValueError("Architecture response must define a stack object.")
        structure = parsed.get("structure")
        if not isinstance(structure, list) or not all(isinstance(path, str) and path for path in structure):
            raise ValueError("Architecture response must define a list of project file paths.")
        if not isinstance(parsed.get("apis"), list) or not isinstance(parsed.get("database_schema"), list):
            raise ValueError("Architecture response must define API and database schema lists.")

        state["architecture"] = parsed
        state["status"] = "ARCHITECTURE_COMPLETED"
        state["logs"].append({
            "agent": "Architecture Agent",
            "message": f"Designed architecture with {len(parsed.get('apis', []))} API endpoints and {len(parsed.get('structure', []))} files."
        })
    except Exception as e:
        state["degraded"] = True
        state["architecture"] = {}
        state["status"] = "ARCHITECTURE_FAILED"
        state["logs"].append({
            "agent": "Architecture Agent",
            "message": f"Architecture failed; no generic architecture was substituted: {str(e)}"
        })

    return state
