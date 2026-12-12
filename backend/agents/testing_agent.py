import json
import os
from pathlib import Path
import re
import shutil
import sys
from typing import Dict, Any
from backend.tools.terminal_tools import execute_command

def _extract_pytest_summary(output: str) -> str:
    """Extract the final summary line from pytest output."""
    if not output:
        return ""
    for line in reversed(output.splitlines()):
        line_clean = line.strip()
        if ("passed" in line_clean or "failed" in line_clean or "error" in line_clean):
            return line_clean
    return ""


def _project_files(project_root: Path):
    ignored = {".git", ".venv", ".pytest_cache", "venv", "node_modules", "__pycache__", "dist", "build"}
    for root, directories, files in os.walk(project_root):
        directories[:] = sorted(directory for directory in directories if directory not in ignored)
        yield Path(root), set(files)


def _find_html_entrypoint(project_root: Path) -> Path | None:
    for relative_path in (
        "index.html",
        "dist/index.html",
        "build/index.html",
        "out/index.html",
        "public/index.html",
        "src/index.html",
    ):
        candidate = project_root / relative_path
        if candidate.is_file():
            return candidate
    for file in sorted(project_root.rglob("*.html")):
        if file.is_file() and "node_modules" not in file.parts:
            return file
    return None


def _validate_static_web_project(project_root: Path, discovered) -> dict[str, Any] | None:
    entrypoint = _find_html_entrypoint(project_root)
    if entrypoint is None:
        return None
    try:
        html = entrypoint.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as error:
        return {"exit_code": -1, "stdout": "", "stderr": f"Unable to read HTML entrypoint: {error}"}

    if not html.strip():
        return {"exit_code": -1, "stdout": "", "stderr": f"{entrypoint.relative_to(project_root)} is empty."}

    missing_assets = []
    linked_files = set()
    for match in re.finditer(r"""(?:src|href)\s*=\s*["']([^"']+)["']""", html, flags=re.IGNORECASE):
        raw_ref = match.group(1).strip()
        if not raw_ref or raw_ref.startswith(("#", "http://", "https://", "//", "data:", "blob:", "mailto:", "javascript:")):
            continue
        clean_ref = raw_ref.split("?", 1)[0].split("#", 1)[0].lstrip("/")
        if not clean_ref:
            continue
        rel_candidate = (entrypoint.parent / clean_ref).resolve()
        root_candidate = (project_root / clean_ref).resolve()
        project_resolved = project_root.resolve()
        matched_path = None
        for candidate in (rel_candidate, root_candidate):
            try:
                if os.path.commonpath([str(project_resolved), str(candidate)]) == str(project_resolved) and candidate.is_file():
                    matched_path = candidate
                    break
            except ValueError:
                continue
        if matched_path is None:
            missing_assets.append(raw_ref)
        else:
            linked_files.add(matched_path)

    if missing_assets:
        return {
            "exit_code": -1,
            "stdout": "",
            "stderr": f"HTML references missing local asset(s): {', '.join(missing_assets)}",
        }

    # Check if unbundled React JSX or bare ES module imports exist without a bundler
    unbundled_issues = []
    unlinked_assets = []
    for directory, filenames in discovered:
        for filename in sorted(filenames):
            if not filename.endswith((".js", ".jsx", ".ts", ".tsx", ".css")):
                continue
            if "test" in filename.lower() or "spec" in filename.lower() or "tests" in directory.parts:
                continue
            full_path = (directory / filename).resolve()
            if filename.endswith((".js", ".jsx", ".ts", ".tsx")):
                try:
                    code = full_path.read_text(encoding="utf-8", errors="ignore")
                except OSError:
                    code = ""
                if re.search(r"""^\s*import\s+.+\s+from\s+['"][^./]""", code, flags=re.MULTILINE):
                    unbundled_issues.append(full_path.relative_to(project_root.resolve()).as_posix())
            if full_path not in linked_files and filename.endswith((".js", ".css")):
                unlinked_assets.append(full_path.relative_to(project_root.resolve()).as_posix())

    if unbundled_issues:
        return {
            "exit_code": -1,
            "stdout": "",
            "stderr": (
                "Static web project has bare package imports (e.g. 'react') without package.json/bundler in: "
                f"{', '.join(unbundled_issues)}. Rewrite as plain browser HTML/CSS/JavaScript."
            ),
        }

    if unlinked_assets and "<script" not in html.lower():
        return {
            "exit_code": -1,
            "stdout": "",
            "stderr": (
                f"{entrypoint.relative_to(project_root)} does not link or execute generated frontend file(s): "
                f"{', '.join(unlinked_assets)}."
            ),
        }

    # Syntax-check generated JavaScript files and validate DOM/button wiring
    all_js_code = "\n".join(re.findall(r"<script\b[^>]*>([\s\S]*?)</script>", html, flags=re.IGNORECASE))
    node_bin = shutil.which("node") or shutil.which("node.exe")
    for directory, filenames in discovered:
        for filename in sorted(filenames):
            if not filename.endswith(".js") or "test" in filename.lower() or "tests" in directory.parts:
                continue
            js_path = (directory / filename).resolve()
            rel_js = js_path.relative_to(project_root.resolve()).as_posix()
            try:
                all_js_code += "\n" + js_path.read_text(encoding="utf-8", errors="ignore")
            except OSError:
                pass
            if node_bin:
                check = execute_command(f'"{node_bin}" --check "{rel_js}"', cwd=str(project_root), timeout=15)
                if check.get("exit_code", 0) != 0:
                    return {
                        "exit_code": -1,
                        "stdout": check.get("stdout", ""),
                        "stderr": f"JavaScript syntax error in {rel_js}:\n{check.get('stderr', '')}",
                    }

    # Check DOM ID consistency between HTML and JS selectors
    defined_ids = set(re.findall(r"""\bid\s*=\s*["']([^"']+)["']""", html, flags=re.IGNORECASE))
    defined_ids.update(re.findall(r"""\bid\s*=\s*\\?["']([^"']+)\\?["']""", all_js_code, flags=re.IGNORECASE))
    defined_ids.update(re.findall(r"""\.id\s*=\s*["']([^"']+)["']""", all_js_code))
    queried_ids = set(re.findall(r"""getElementById\(\s*["']([^"']+)["']\s*\)""", all_js_code))
    queried_ids.update(re.findall(r"""querySelector\(\s*["']#([A-Za-z_][A-Za-z0-9_-]*)["']\s*\)""", all_js_code))
    missing_dom_ids = sorted(qid for qid in queried_ids if qid not in defined_ids)
    if missing_dom_ids:
        return {
            "exit_code": -1,
            "stdout": "",
            "stderr": (
                f"DOM ID mismatch: JavaScript queries missing ID(s) {missing_dom_ids} not found in HTML "
                f"(defined IDs: {sorted(defined_ids)}). Add matching id='...' attributes or fix JS selectors."
            ),
        }

    # Check disabled buttons in HTML are actually managed in JS
    if re.search(r"<button\b[^>]*\bdisabled\b", html, flags=re.IGNORECASE):
        if ".disabled" not in all_js_code and "removeAttribute" not in all_js_code:
            return {
                "exit_code": -1,
                "stdout": "",
                "stderr": (
                    "HTML marks <button> elements as disabled, but JavaScript never modifies `.disabled` "
                    "or calls `removeAttribute('disabled')`, leaving controls permanently unclickable."
                ),
            }

    return {
        "exit_code": 0,
        "stdout": f"Validated static HTML application ({entrypoint.relative_to(project_root).as_posix()}) and all connected assets.",
        "stderr": "",
    }


def run_testing_agent(state: Dict[str, Any]) -> Dict[str, Any]:
    """
    Testing Agent (Person 2):
    Executes automated tests in the generated project directory using pytest via terminal tools.
    """
    project_path = state.get("project_path", "")
    results = []
    try:
        if project_path and os.path.isdir(project_path):
            project_root = Path(project_path)
            discovered = list(_project_files(project_root))
            python_tests = sorted({
                (root / filename).relative_to(project_root).as_posix()
                for root, filenames in discovered
                for filename in filenames
                if (filename.startswith("test_") and filename.endswith(".py"))
                or filename.endswith("_test.py")
            })

            if python_tests:
                test_files = " ".join(f'"{filename}"' for filename in python_tests)
                command = (
                    f'"{sys.executable}" -m pytest -v --tb=short '
                    f'--rootdir=. --confcutdir=. {test_files}'
                )
                results.append((
                    "test",
                    "Python tests",
                    execute_command(command, cwd=project_path, timeout=120),
                ))

            for package_dir, filenames in discovered:
                relative_dir = package_dir.relative_to(project_root).as_posix() or "."
                if "package.json" in filenames:
                    package_json = package_dir / "package.json"
                    package_data = json.loads(package_json.read_text(encoding="utf-8"))
                    if not isinstance(package_data, dict):
                        raise ValueError(f"{package_json} must contain a JSON object.")
                    scripts = package_data.get("scripts", {})
                    if not isinstance(scripts, dict):
                        raise ValueError(f"{package_json} scripts must be an object.")
                    if "test" in scripts:
                        results.append((
                            "test",
                            f"Package tests ({relative_dir})",
                            execute_command("npm test", cwd=str(package_dir), timeout=120),
                        ))
                    elif (package_dir / "src").is_dir():
                        results.append((
                            "test",
                            f"Package tests ({relative_dir})",
                            {
                                "exit_code": -1,
                                "stdout": "",
                                "stderr": "Frontend source exists but package.json has no test script.",
                            },
                        ))
                    if "build" in scripts:
                        results.append((
                            "build",
                            f"Package build ({relative_dir})",
                            execute_command("npm run build", cwd=str(package_dir), timeout=120),
                        ))

                if "go.mod" in filenames:
                    results.append((
                        "test",
                        f"Go tests ({relative_dir})",
                        execute_command("go test ./...", cwd=str(package_dir), timeout=120),
                    ))
                if "Cargo.toml" in filenames:
                    results.append((
                        "test",
                        f"Rust tests ({relative_dir})",
                        execute_command("cargo test", cwd=str(package_dir), timeout=120),
                    ))

            if not results:
                static_validation = _validate_static_web_project(project_root, discovered)
                if static_validation is not None:
                    results.append(("test", "Static web preview", static_validation))
                else:
                    results.append((
                        "test",
                        "Project tests",
                        {
                            "exit_code": -1,
                            "stdout": "",
                            "stderr": "No supported test suite or build script was found in the generated project.",
                        },
                    ))
        else:
            results.append((
                "test",
                "Project tests",
                {
                    "exit_code": -1,
                    "stdout": "",
                    "stderr": "No project path was provided; generated-project tests were not run.",
                },
            ))
    except (OSError, ValueError, json.JSONDecodeError) as error:
        results.append((
            "test",
            "Project validation",
            {"exit_code": -1, "stdout": "", "stderr": f"Unable to run project validation: {error}"},
        ))

    tests = [result for kind, _, result in results if kind == "test"]
    builds = [result for kind, _, result in results if kind == "build"]
    tests_passed = bool(tests) and all(result.get("exit_code", -1) == 0 for result in tests)
    builds_passed = all(result.get("exit_code", -1) == 0 for result in builds)
    passed = tests_passed and builds_passed
    command_passed = all(result.get("exit_code", -1) == 0 for _, _, result in results)
    details = []
    summaries = []
    for kind, label, result in results:
        output = "\n".join(filter(None, (result.get("stdout", ""), result.get("stderr", ""))))
        success = result.get("exit_code", -1) == 0
        details.append(
            f"=== {label}: {'PASSED' if success else 'FAILED'} ===\n{output or '(no output)'}"
        )
        extracted = _extract_pytest_summary(output) if kind == "test" else ""
        summaries.append(f"{label}: {extracted or ('passed' if success else 'failed')}")
    stdout = "\n\n".join(details)
    summary = "; ".join(summaries)
    if not tests:
        summary = f"No test suite was found; build-only success does not count as passing tests. {summary}"
    exit_code = 0 if passed else next(
        (result.get("exit_code", -1) for _, _, result in results if result.get("exit_code", -1) != 0),
        -1,
    )

    state["test_results"] = {
        "passed": passed,
        "command_passed": command_passed,
        "kind": "test",
        "stdout": stdout,
        "stderr": "",
        "exit_code": exit_code,
        "summary": summary
    }

    state["status"] = "TESTING_COMPLETED"
    state["logs"].append({
        "agent": "Testing Agent",
        "message": f"Validation {'PASSED' if passed else 'FAILED'}: {summary}"
    })

    return state
