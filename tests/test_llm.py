import sys
from types import SimpleNamespace

import pytest

from backend.agents.utils import get_llm, get_llm_provider, parse_json_response


def test_ollama_provider_uses_local_role_models(monkeypatch):
    calls = []

    def fake_chat_ollama(**kwargs):
        calls.append(kwargs)
        return kwargs

    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    monkeypatch.setenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
    monkeypatch.setenv("OLLAMA_FAST_MODEL", "local-fast")
    monkeypatch.setenv("OLLAMA_CODER_MODEL", "local-coder")
    monkeypatch.delenv("OLLAMA_NUM_CTX", raising=False)
    monkeypatch.delenv("OLLAMA_MAX_TOKENS", raising=False)
    monkeypatch.setitem(
        sys.modules,
        "langchain_ollama",
        SimpleNamespace(ChatOllama=fake_chat_ollama),
    )

    assert get_llm_provider() == "ollama"
    assert get_llm("gpt-4o-mini", temperature=0.2) == {
        "model": "local-fast",
        "base_url": "http://127.0.0.1:11434",
        "temperature": 0.2,
    }
    assert get_llm("gpt-4o", temperature=0.1)["model"] == "local-coder"
    monkeypatch.setenv("OLLAMA_NUM_CTX", "16384")
    assert get_llm("gpt-4o", temperature=0.1)["num_ctx"] == 16384
    assert len(calls) == 3


def test_explicit_ollama_selection_does_not_require_cloud_keys(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "ollama")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    assert get_llm_provider() == "ollama"


def test_groq_provider_uses_openai_compatible_endpoint(monkeypatch):
    calls = []

    def fake_chat_openai(**kwargs):
        calls.append(kwargs)
        return kwargs

    monkeypatch.setenv("LLM_PROVIDER", "groq")
    monkeypatch.setenv("GROQ_API_KEY", "gsk_test_key_12345")
    monkeypatch.setenv("GROQ_FAST_MODEL", "groq-fast")
    monkeypatch.setenv("GROQ_CODER_MODEL", "groq-coder")
    monkeypatch.setitem(
        sys.modules,
        "langchain_openai",
        SimpleNamespace(ChatOpenAI=fake_chat_openai),
    )

    assert get_llm_provider() == "groq"
    assert get_llm("gpt-4o-mini", temperature=0.2) == {
        "model": "groq-fast",
        "api_key": "gsk_test_key_12345",
        "base_url": "https://api.groq.com/openai/v1",
        "temperature": 0.2,
    }
    assert get_llm("gpt-4o", temperature=0.1)["model"] == "groq-coder"
    assert len(calls) == 2


def test_invalid_provider_is_reported(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "unknown")

    with pytest.raises(RuntimeError, match="LLM_PROVIDER must be"):
        get_llm_provider()


def test_parse_json_response_handles_invalid_escapes_and_newlines():
    raw = r"""```json
    [
        {"filename": "app.js", "content": "const re = /\s+/;\nconst d = /\d+/; const dot = /\./;"},
        {"filename": "path.js", "content": "const p = 'C:\Users\Satyam\test';"}
    ]
    ```"""
    parsed = parse_json_response(raw)
    assert len(parsed) == 2
    assert parsed[0]["filename"] == "app.js"
    assert r"/\s+/" in parsed[0]["content"]
    assert parsed[1]["filename"] == "path.js"


def test_parse_json_response_handles_trailing_commas_and_fences():
    raw = """Here is the architecture:
    ```
    {
        "stack": {"language": "Python",},
        "structure": ["main.py", "test_main.py",],
        "apis": [],
        "database_schema": [],
    }
    ```
    Good luck!"""
    parsed = parse_json_response(raw)
    assert parsed["stack"]["language"] == "Python"
    assert parsed["structure"] == ["main.py", "test_main.py"]

