import os
import json
import re
from typing import Any


def _configured_key(name: str) -> str:
    value = os.getenv(name, "").strip()
    return "" if value.lower().startswith("your_") else value


def get_llm_provider() -> str | None:
    """Return the configured provider, preserving cloud-provider auto-selection."""
    provider = os.getenv("LLM_PROVIDER", "").strip().lower()
    if provider:
        if provider not in {"openai", "gemini", "groq", "ollama"}:
            raise RuntimeError("LLM_PROVIDER must be openai, gemini, groq, or ollama.")
        return provider
    if _configured_key("OPENAI_API_KEY"):
        return "openai"
    if _configured_key("GEMINI_API_KEY"):
        return "gemini"
    if _configured_key("GROQ_API_KEY"):
        return "groq"
    return None


def get_llm(model_name: str = "gpt-4o-mini", temperature: float = 0.2) -> Any:
    """
    Returns an initialized LLM instance.
    Uses the selected provider, or selects OpenAI/Gemini/Groq from configured keys.
    """
    provider = get_llm_provider()

    if provider == "openai":
        if not _configured_key("OPENAI_API_KEY"):
            raise RuntimeError("LLM_PROVIDER is openai but OPENAI_API_KEY is not configured.")
        from langchain_openai import ChatOpenAI
        return ChatOpenAI(model=model_name, temperature=temperature)
    if provider == "gemini":
        gemini_key = _configured_key("GEMINI_API_KEY")
        if not gemini_key:
            raise RuntimeError("LLM_PROVIDER is gemini but GEMINI_API_KEY is not configured.")
        from langchain_google_genai import ChatGoogleGenerativeAI
        is_coder = model_name == "gpt-4o"
        model = os.getenv(
            "GEMINI_CODER_MODEL" if is_coder else "GEMINI_FAST_MODEL",
            "gemini-2.5-pro" if is_coder else "gemini-2.5-flash",
        )
        return ChatGoogleGenerativeAI(
            model=model,
            google_api_key=gemini_key,
            temperature=temperature,
        )
    if provider == "groq":
        groq_key = _configured_key("GROQ_API_KEY")
        if not groq_key:
            raise RuntimeError("LLM_PROVIDER is groq but GROQ_API_KEY is not configured.")
        from langchain_openai import ChatOpenAI
        is_coder = model_name == "gpt-4o"
        model = os.getenv(
            "GROQ_CODER_MODEL" if is_coder else "GROQ_FAST_MODEL",
            "llama-3.3-70b-versatile" if is_coder else "llama-3.1-8b-instant",
        )
        return ChatOpenAI(
            model=model,
            api_key=groq_key,
            base_url=os.getenv("GROQ_BASE_URL", "https://api.groq.com/openai/v1"),
            temperature=temperature,
        )
    if provider == "ollama":
        from langchain_ollama import ChatOllama
        is_coder = model_name == "gpt-4o"
        model = os.getenv(
            "OLLAMA_CODER_MODEL" if is_coder else "OLLAMA_FAST_MODEL",
            "qwen2.5-coder:7b",
        )
        kwargs: dict[str, Any] = {
            "model": model,
            "base_url": os.getenv("OLLAMA_BASE_URL", "http://localhost:11434"),
            "temperature": temperature,
        }
        if os.getenv("OLLAMA_NUM_CTX", "").strip().isdigit():
            kwargs["num_ctx"] = int(os.getenv("OLLAMA_NUM_CTX").strip())
        if os.getenv("OLLAMA_MAX_TOKENS", "").strip().isdigit():
            kwargs["num_predict"] = int(os.getenv("OLLAMA_MAX_TOKENS").strip())
        return ChatOllama(**kwargs)
    raise RuntimeError(
        "Configure OPENAI_API_KEY, GEMINI_API_KEY, GROQ_API_KEY, or set LLM_PROVIDER=ollama."
    )

def _clean_and_decode(s: str) -> Any:
    # 1. Direct parse with strict=False (allows unescaped control chars in string literals)
    try:
        return json.loads(s, strict=False)
    except (json.JSONDecodeError, UnicodeDecodeError):
        pass

    # 2. Fix invalid escape sequences inside strings (e.g., regex /\s+/, \d+, Windows paths C:\foo)
    result = []
    i = 0
    n = len(s)
    in_string = False
    while i < n:
        c = s[i]
        if not in_string:
            if c == '"':
                in_string = True
            result.append(c)
            i += 1
        else:
            if c == '"':
                in_string = False
                result.append(c)
                i += 1
            elif c == '\\':
                if i + 1 < n:
                    nxt = s[i+1]
                    if nxt in {'"', '\\', '/', 'b', 'f', 'n', 'r', 't'}:
                        # Valid JSON escape
                        result.append(c)
                        result.append(nxt)
                        i += 2
                    elif nxt == 'u' and i + 5 < n and all(ch in '0123456789abcdefABCDEF' for ch in s[i+2:i+6]):
                        result.append(s[i:i+6])
                        i += 6
                    else:
                        # Invalid escape, double the backslash so json.loads accepts it
                        result.append('\\\\')
                        i += 1
                else:
                    result.append('\\\\')
                    i += 1
            else:
                result.append(c)
                i += 1
    sanitized = ''.join(result)

    try:
        return json.loads(sanitized, strict=False)
    except (json.JSONDecodeError, UnicodeDecodeError):
        pass

    # 3. Fix trailing commas before closing braces/brackets (e.g. [1, 2,] or {"a": 1,})
    sanitized_commas = re.sub(r',\s*([\]}])', r'\1', sanitized)
    try:
        return json.loads(sanitized_commas, strict=False)
    except (json.JSONDecodeError, UnicodeDecodeError):
        pass

    raise ValueError("Failed to parse JSON")


def parse_json_response(content: str) -> Any:
    """
    Cleans and parses a JSON response from an LLM call.
    Handles responses wrapped in markdown code blocks like ```json ... ``` or with surrounding text,
    unescaped control characters, invalid backslash escapes, and trailing commas.
    """
    text = content.strip()

    # 1. Try direct parse first
    try:
        return _clean_and_decode(text)
    except ValueError:
        pass

    # 2. Extract markdown code fence blocks if present
    fenced_blocks = re.findall(r"```(?:json)?\s*\n?([\s\S]*?)\n?```", text, re.IGNORECASE)
    for block in fenced_blocks:
        try:
            return _clean_and_decode(block.strip())
        except ValueError:
            pass

    # 3. Extract outermost JSON object {...} or list [...]
    first_brace = text.find("{")
    last_brace = text.rfind("}")
    first_bracket = text.find("[")
    last_bracket = text.rfind("]")

    candidates = []
    if first_bracket != -1 and last_bracket > first_bracket:
        candidates.append(text[first_bracket:last_bracket + 1])
    if first_brace != -1 and last_brace > first_brace:
        if first_brace < first_bracket or first_bracket == -1:
            candidates.insert(0, text[first_brace:last_brace + 1])
        else:
            candidates.append(text[first_brace:last_brace + 1])

    for candidate in candidates:
        try:
            return _clean_and_decode(candidate.strip())
        except ValueError:
            pass

    # 4. If text starts with ```, strip it
    cleaned = text
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()

    if cleaned.startswith("json"):
        cleaned = cleaned[4:].strip()

    try:
        return _clean_and_decode(cleaned)
    except ValueError:
        return json.loads(cleaned)
