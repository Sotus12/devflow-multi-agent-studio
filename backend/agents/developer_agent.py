import json
import os
from typing import Dict, Any, List
from backend.agents.utils import get_llm, parse_json_response
from backend.tools.file_tools import write_file, create_directory, list_files, read_file


def _batch_priority(path: str) -> tuple[int, str]:
    lower = path.replace("\\", "/").lower()
    name = os.path.basename(lower)
    if "test" in lower or name.startswith("test_") or name.endswith(("_test.py", ".test.js", ".test.ts")):
        return (4, lower)
    if lower.endswith((".py", "requirements.txt", "package.json", ".sql", ".env.example")):
        return (0, lower)
    if lower.endswith(".html"):
        return (1, lower)
    if lower.endswith(".css"):
        return (2, lower)
    return (3, lower)


def _group_structure_batches(file_paths: List[str], batch_size: int = 3) -> List[List[str]]:
    if len(file_paths) <= batch_size:
        return [file_paths]
    ordered = sorted(file_paths, key=_batch_priority)
    return [ordered[i : i + batch_size] for i in range(0, len(ordered), batch_size)]


def _compact_context(files_map: Dict[str, str], max_total_chars: int = 18000) -> str:
    if not files_map:
        return "{}"
    rendered = {}
    total = 0
    for path, content in files_map.items():
        snippet = content if len(content) <= 4500 else content[:4200] + "\n... [truncated]"
        if total + len(snippet) > max_total_chars:
            rendered[path] = content[:800] + "\n... [truncated for context budget]"
        else:
            rendered[path] = snippet
            total += len(snippet)
    return json.dumps(rendered, indent=2)


def _build_developer_prompt(
    state: Dict[str, Any],
    batch_files: List[str],
    context_files: Dict[str, str],
    fix_instruction: str,
    batch_label: str,
) -> str:
    architecture = state.get("architecture", {})
    requirements = state.get("requirements", {})
    apis = json.dumps(architecture.get("apis", []), indent=2)
    schema = json.dumps(architecture.get("database_schema", []), indent=2)

    return f"""
You are a senior software engineer. Generate complete, production-quality, working project files using the languages and frameworks specified by the architecture.

Requirements Summary:
- Functional Requirements: {json.dumps(requirements.get("functional_requirements", []), indent=2)}
- Planned Tasks: {json.dumps(state.get("tasks", []), indent=2)}

Architecture:
- Stack: {json.dumps(architecture.get("stack", {}), indent=2)}
- Complete Project Structure: {architecture.get("structure", [])}
- Files to generate in THIS batch ({batch_label}): {batch_files}
- API endpoints: {apis}
- Database schema: {schema}

Project request: {state.get("current_task") or state.get("user_input", "")}
Original project request: {state.get("user_input", "")}
Current follow-up task: {state.get("current_task") or "(none)"}
Existing / Already-Generated Project Files (align exact DOM element IDs, CSS classes, JS exports/globals, imports, and API paths with these):
{_compact_context(context_files)}

{fix_instruction}

Rules:
- Generate ONLY the files requested in `Files to generate in THIS batch` ({batch_files}) — complete, full implementations with ZERO TODOs, stubs, or placeholders.
- All code must be complete, error-handled, input-validated, and directly runnable.
- Follow the architecture's selected language, framework, and test strategy.
- For web/frontend applications, index.html must be completely self-contained and directly runnable in a browser without any bundler (never output uncompiled React/JSX `import React` unless a complete package.json + build setup exists). If CSS or JS is placed in separate files (e.g., `style.css`, `js/state.js`, `script.js`), `index.html` MUST explicitly connect every file in dependency order with matching relative `<link rel="stylesheet" href="...">` and `<script src="..."></script>` tags.
- Ensure 100% DOM wiring correctness: every `document.getElementById('...')` or `querySelector('#...')` in JS MUST have an exact matching `id="..."` attribute in `index.html`; initialize all numeric/display state variables with concrete initial values before rendering (never leave variables `undefined` resulting in `NaN`); hydrate saved `localStorage` counters/data into the DOM on initial page load; and never mark `<button>` elements `disabled` in HTML unless JS explicitly toggles `.disabled = false` on state changes.
- For hybrid full-stack apps combining a Python FastAPI backend (`main.py`) with a vanilla HTML/JS frontend (`index.html`), initialize `const API_BASE = window.API_BASE_URL || "";` in frontend JS so API requests reach the live FastAPI server, and enable `CORSMiddleware` with `allow_origins=["*"]` in FastAPI.
- For FastAPI + SQLite (`sqlite3`) backends, call `init_db()` immediately at module import time (not solely inside `@app.on_event("startup")`, which is deprecated and skipped by `TestClient(app)` without a context manager) and ensure tables are created before any endpoint executes.
- Use relative project paths, never absolute paths or parent traversal.
- Do not add a dependency manifest unless the project needs it.

Return a JSON array of objects. Each object must contain `filename` set to one of the requested relative paths from this batch and `content` set to that file's complete contents. Do not invent a standard boilerplate file set.
Return ONLY the JSON array, no markdown.
"""


def _write_batch_files(project_path: str, files: Any, written: List[str]) -> None:
    if not isinstance(files, list) or not files:
        raise ValueError("Developer response must be a non-empty JSON array of files.")
    create_directory(project_path)
    project_root = os.path.realpath(project_path)
    for file_info in files:
        if not isinstance(file_info, dict):
            raise ValueError("Each generated file must be a JSON object.")
        filename = file_info.get("filename", "")
        content = file_info.get("content", "")
        if not isinstance(filename, str) or not filename.strip():
            raise ValueError("Each generated file must have a non-empty filename.")
        if not isinstance(content, str):
            raise ValueError(f"Generated file content must be text: {filename}")
        full_path = os.path.join(project_path, filename)
        resolved_path = os.path.realpath(full_path)
        if os.path.commonpath([project_root, resolved_path]) != project_root:
            raise ValueError(f"Generated file path escapes the project directory: {filename}")
        write_file(full_path, content)
        if filename not in written:
            written.append(filename)


def _select_retry_files(
    file_entries: List[str],
    project_path: str,
    test_results: Dict[str, Any],
) -> List[str]:
    missing = [p for p in file_entries if not os.path.isfile(os.path.join(project_path, p))]
    summary = str(test_results.get("summary", "") or "").lower()
    if "python tests" in summary and "static web" not in summary and "package" not in summary:
        targeted = [p for p in file_entries if p.lower().endswith(".py") or p in missing]
        if targeted:
            return targeted
    if "static web" in summary and "python tests" not in summary and "package" not in summary:
        targeted = [
            p for p in file_entries
            if p.lower().endswith((".html", ".css", ".js", ".jsx", ".ts", ".tsx")) or p in missing
        ]
        if targeted:
            return targeted
    return file_entries


def run_developer_agent(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Coding Agent:
    Generates runnable code files based on system architecture (batched automatically
    for detailed multi-file projects), writes them to disk, and incorporates test
    execution failure feedback during retry loops.
    """
    architecture = state.get("architecture", {})
    project_path = state.get("project_path", "")
    retry_count = state.get("retry_count", 0)
    test_results = state.get("test_results", {})

    if retry_count > 0 and not test_results.get("passed", True):
        error_info = (test_results.get("stdout", "") or "") + "\n" + (test_results.get("stderr", "") or "")
        summary_info = test_results.get("summary", "")
        fix_instruction = f"""
The previous code had test failures. Fix the broken parts carefully while preserving working behavior.

Test summary: {summary_info}
Test output details:
{error_info}

Return complete updated contents for the files in this batch in the same JSON format.
"""
    else:
        fix_instruction = ""

    existing_files: Dict[str, str] = {}
    if project_path and os.path.isdir(project_path):
        for filename in list_files(project_path):
            try:
                existing_files[filename] = read_file(os.path.join(project_path, filename))
            except (UnicodeDecodeError, OSError):
                continue

    written: List[str] = []
    try:
        structure = architecture.get("structure")
        if not isinstance(structure, list) or not structure:
            raise ValueError("A valid architecture with project file paths is required before coding.")
        if not project_path:
            raise ValueError("No project path was provided for generated files.")

        dir_entries = [p for p in structure if p.endswith(("/", "\\"))]
        file_entries = [p for p in structure if not p.endswith(("/", "\\"))]
        target_files = (
            _select_retry_files(file_entries, project_path, test_results)
            if retry_count > 0 and not test_results.get("passed", True)
            else file_entries
        )
        batches = _group_structure_batches(target_files, batch_size=3) if target_files else [structure]

        llm = get_llm(model_name="gpt-4o", temperature=0.1)
        context_files = dict(existing_files)

        for idx, batch_files in enumerate(batches, start=1):
            label = f"{idx}/{len(batches)}"
            prompt = _build_developer_prompt(state, batch_files, context_files, fix_instruction, label)
            response = llm.invoke(prompt)
            raw_content = response.content if hasattr(response, "content") else str(response)
            files = parse_json_response(raw_content)
            _write_batch_files(project_path, files, written)

            for file_info in files:
                fname = file_info.get("filename", "")
                if fname and isinstance(file_info.get("content"), str):
                    context_files[fname] = file_info["content"]

        for path in dir_entries:
            create_directory(os.path.join(project_path, path))

        missing_files = [
            path for path in file_entries
            if not os.path.isfile(os.path.join(project_path, path))
        ]
        # Targeted catch-up pass if a multi-file batch omitted any planned file
        if missing_files and len(file_entries) > len(missing_files):
            catchup_prompt = _build_developer_prompt(
                state,
                missing_files[:3],
                context_files,
                fix_instruction,
                "catch-up",
            )
            response = llm.invoke(catchup_prompt)
            raw_content = response.content if hasattr(response, "content") else str(response)
            catchup_files = parse_json_response(raw_content)
            _write_batch_files(project_path, catchup_files, written)

        missing_paths = [
            path for path in structure
            if not os.path.isfile(os.path.join(project_path, path))
            and not os.path.isdir(os.path.join(project_path, path))
        ]
        if missing_paths:
            raise ValueError(f"Architecture files or directories were not generated: {missing_paths}")

        state["generated_files"] = sorted(set(list_files(project_path)))
        state["development_failed"] = False
        state["status"] = "DEVELOPMENT_COMPLETED"
        state["logs"].append({
            "agent": "Coding Agent",
            "message": f"{'Fixed and regenerated' if retry_count > 0 else 'Generated'} {len(written)} files: {written}"
        })
    except Exception as e:
        state["degraded"] = True
        state["development_failed"] = True
        state["generated_files"] = (
            sorted(set(list_files(project_path)))
            if project_path and os.path.isdir(project_path)
            else []
        )
        state["status"] = "DEVELOPMENT_FAILED"
        state["logs"].append({
            "agent": "Coding Agent",
            "message": f"Code generation failed; no generic project files were substituted: {str(e)}"
        })

    return state
