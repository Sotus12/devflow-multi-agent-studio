# DevFlow AI — Multi-Agent Engineering Workspace

DevFlow AI turns a natural-language project brief into a generated code workspace. The home page lists saved projects; a project dashboard shows the actual requirement, architecture, developer, testing, and review workflow, generated files, run output, and follow-up tasks.

## Run locally

Requirements: Python 3.10+, Node.js 22.12+ (or 20.19+), and either an OpenAI/Gemini API key or Ollama with a local model for real model output.

1. Choose a model provider:
   - **Cloud:** create `.env` from `.env.example` and add an OpenAI or Gemini API key. If both keys are set, OpenAI is used unless `LLM_PROVIDER` is explicitly set.
   - **Local:** install [Ollama](https://ollama.com), then download a model in PowerShell:

     ```powershell
     ollama pull qwen2.5-coder:7b
     ```

     Set `LLM_PROVIDER=ollama` in `.env`. Ollama must be running at `http://localhost:11434`; set `OLLAMA_BASE_URL` if it uses another address. The default model is used for all agent roles; `OLLAMA_FAST_MODEL` and `OLLAMA_CODER_MODEL` can be changed to models already downloaded in Ollama. Local inference needs sufficient RAM/VRAM and may be slower than cloud models.
2. Install and start the backend:

   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r backend\requirements.txt
   python -m uvicorn backend.main:app --reload --port 8000
   ```

3. In a second terminal, install and start the frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

4. Open the Vite URL shown in the terminal (normally `http://localhost:5173`). Backend API documentation is at `http://localhost:8000/docs`.

Generated workspaces are saved under `backend/projects`; project status and recent-project metadata are saved under the ignored `backend/.project_state` directory. Follow-up prompts run against the existing project files and retain the same project.

## Agents and model configuration

The workflow runs requirements → architecture → development → tests (with bounded retries) → code review. OpenAI uses `gpt-4o-mini` for planning, architecture, and review, and `gpt-4o` for code generation. Gemini models can be configured with `GEMINI_FAST_MODEL` and `GEMINI_CODER_MODEL`; Ollama models with `OLLAMA_FAST_MODEL` and `OLLAMA_CODER_MODEL`. Set `LLM_PROVIDER` to `openai`, `gemini`, or `ollama` to select explicitly. The dashboard reports the configured provider; fallback output is marked as an errored/degraded run instead of being presented as a clean completion.

The architecture and developer prompts can generate multiple project stacks. The test agent recognizes Python/pytest, npm test/build, Go, and Rust. It does not automatically install generated project dependencies; install required packages in the generated project before rerunning tests. Project test commands execute locally, so only run prompts and generated code you trust. This development server is bound to localhost by default; it is not an authenticated multi-user service and should not be exposed to a network as-is.

## Tests

Run the backend tests from the repository root:

```powershell
python -m pytest -q
```

Run frontend type-checking and production build:

```powershell
cd frontend
npm run build
```
