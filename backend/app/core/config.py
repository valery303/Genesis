import os
from pathlib import Path

from dotenv import load_dotenv


BASE_DIR = Path(__file__).resolve().parents[3]
BACKEND_DIR = BASE_DIR / "backend"
DATA_DIR = BACKEND_DIR / "data"
DB_PATH = DATA_DIR / "app.db"
JWT_SECRET = "kodikproject-dev-secret"
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 12

load_dotenv(BACKEND_DIR / ".env")

# Which LLM backend backend/app/ai/client.py talks to: "openrouter" (cloud, needs a key,
# fast and reliable — the default) or "ollama" (free, local, no key, but much slower on
# modest hardware). Set via secrets on the deploy target.
AI_PROVIDER = os.environ.get("AI_PROVIDER", "openrouter")

# OpenRouter key: https://openrouter.ai/keys (OpenAI-compatible).
# qwen3-30b-a3b-instruct-2507 was benchmarked against llama-3.3-70b-instruct and
# mistral-small-3.2-24b-instruct on this project's actual prompts — cheapest of the
# three (~$0.0001-0.0002 per request) and produced the most specific, grounded output.
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = os.environ.get("OPENROUTER_MODEL", "qwen/qwen3-30b-a3b-instruct-2507")
OPENROUTER_TIMEOUT_SECONDS = float(os.environ.get("OPENROUTER_TIMEOUT_SECONDS", "60"))

# Local model served by Ollama (https://ollama.com) — no API key or region restrictions,
# but noticeably slower unless the host has a strong GPU.
OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "qwen2.5:1.5b")
OLLAMA_TIMEOUT_SECONDS = float(os.environ.get("OLLAMA_TIMEOUT_SECONDS", "240"))

CORS_ORIGINS = [origin.strip() for origin in os.environ.get("CORS_ORIGINS", "http://localhost:5173").split(",") if origin.strip()]

# PORT is how most hosting platforms (including Kodik's) tell an app which port to bind.
PORT = int(os.environ.get("PORT", "3001"))

# Drop a real codebase in here (or point this at any folder) — "Sync with IDE" scans it
# for real and replaces the seeded demo files/modules with what it actually finds.
PSEUDO_IDE_DIR = Path(os.environ.get("PSEUDO_IDE_DIR", str(BASE_DIR / "pseudo_ide")))
