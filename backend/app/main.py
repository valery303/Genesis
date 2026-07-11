import threading

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from .ai import client as ai_client
from .core import config
from .db import Base, SessionLocal, engine
from .routers import ai, auth, catalog, misc, notes, projects, tasks
from .seed import seed_database


def _ensure_schema():
    """Лёгкая миграция без Alembic: добавляет недостающие колонки в существующую SQLite-БД.
    create_all() создаёт только отсутствующие таблицы, но не меняет уже созданные."""
    new_columns = {
        "nickname": "VARCHAR(64)",
        "email": "VARCHAR(255)",
        "specialty": "VARCHAR(64)",
    }
    with engine.begin() as conn:
        existing = {row[1] for row in conn.execute(text("PRAGMA table_info(users)"))}
        for name, coltype in new_columns.items():
            if name not in existing:
                conn.execute(text(f"ALTER TABLE users ADD COLUMN {name} {coltype}"))


app = FastAPI(
    title="KodikProject Backend",
    version="1.0.0",
    description="FastAPI backend for KodikProject with SQLite, JWT auth, roles, CRUD and activity log.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _warm_up_ollama():
    # First real request against a local Ollama model pays for loading it into VRAM
    # (can take minutes) — do that once in the background instead of on a user's request.
    if config.AI_PROVIDER != "ollama":
        return
    try:
        ai_client.generate_chat_reply("You are a warm-up ping.", [], "hi")
    except ai_client.AIError:
        pass


@app.on_event("startup")
def on_startup():
    Base.metadata.create_all(bind=engine)
    _ensure_schema()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    threading.Thread(target=_warm_up_ollama, daemon=True).start()


app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(tasks.router)
app.include_router(tasks.subtasks_router)
app.include_router(notes.router)
app.include_router(catalog.router)
app.include_router(misc.router)
app.include_router(ai.router)


# Serve the built frontend (`vite build` output) so the API and the UI live behind a
# single port/URL — the shape Kodik's hosting (and most PaaS platforms) expect.
FRONTEND_DIST = config.BASE_DIR / "dist"
if FRONTEND_DIST.is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="frontend-assets")

    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        candidate = FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=config.PORT)
