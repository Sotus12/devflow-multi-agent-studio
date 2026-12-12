import os
from pathlib import Path
from dotenv import load_dotenv

REPOSITORY_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(REPOSITORY_ROOT / ".env")

class Settings:
    PROJECT_NAME: str = "AI-Powered Multi-Agent Software Engineering Workspace"
    HOST: str = os.getenv("HOST", "127.0.0.1")
    PORT: int = int(os.getenv("PORT", "8000"))
    MAX_RETRIES: int = int(os.getenv("MAX_RETRIES", "3"))
    PROJECTS_DIR: str = str(
        Path(os.getenv("PROJECTS_DIR", "backend/projects")).resolve()
        if Path(os.getenv("PROJECTS_DIR", "backend/projects")).is_absolute()
        else (REPOSITORY_ROOT / os.getenv("PROJECTS_DIR", "backend/projects")).resolve()
    )
    PROJECT_STATE_DIR: str = str(REPOSITORY_ROOT / "backend" / ".project_state")
    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

settings = Settings()
