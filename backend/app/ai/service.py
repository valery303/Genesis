from __future__ import annotations

import json

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from .. import repositories, schemas, services
from . import client


BREAKDOWN_SYSTEM_PROMPT = """Ты — AI-планировщик для разработчиков внутри продукта "AI Planner".
Тебе дают большую задачу разработчика и срез проекта (модули и файлы с их назначением и риском).
Разбей задачу на 4-7 конкретных, выполнимых подзадач в порядке, в котором их разумно делать.
Для каждой подзадачи укажи файлы, которые она затронет — бери имена ТОЛЬКО из предоставленного списка файлов, если там есть подходящие.
Оцени сложность (Low/Medium/High) и риск (Low/Medium/High) каждой подзадачи.
Отвечай на языке заголовка задачи.
Верни строго JSON без markdown-разметки, по схеме:
{"subtasks": [{"title": str, "description": str, "complexity": "Low"|"Medium"|"High", "risk": "Low"|"Medium"|"High", "files": [str]}],
 "suggested_files": [str],
 "priority": "low"|"medium"|"high"|"critical",
 "starting_point": str}"""

CHAT_SYSTEM_PROMPT_TEMPLATE = """Ты — AI Assistant, встроенный в правую панель продукта "AI Planner для разработчиков".
Ты видишь срез текущего проекта: модули, активные задачи и заметки к коду.
Отвечай кратко и по делу, ссылайся на конкретные файлы/задачи/заметки из среза, когда это уместно.
Если вопрос выходит за рамки среза — честно предупреди об этом, не выдумывай несуществующие файлы или задачи.
Отвечай на языке пользователя (по умолчанию — русский).
Текущий экран пользователя: {context}

Срез проекта (JSON):
{snapshot}"""

SEARCH_SYSTEM_PROMPT = """Ты — семантический поиск по кодовой базе, задачам и заметкам внутри продукта "AI Planner".
Тебе дают запрос на естественном языке и каталог проекта (файлы, задачи, заметки) с их id.
Выбери до 8 наиболее релевантных элементов каталога — используй ТОЛЬКО id из каталога, не придумывай новые.
Затем в одном абзаце объясни, где искать нужную логику.
Верни строго JSON без markdown-разметки, по схеме:
{"answer": str, "items": [{"type": "file"|"task"|"note", "id": str, "reason": str}]}"""


def _modules_snapshot(db: Session, project) -> list[dict]:
    return [
        {"name": m.name, "risk": m.risk, "files": m.files_count, "tasks": m.tasks_count}
        for m in repositories.list_modules(db, project.id)
    ]


def _files_snapshot(db: Session, project, limit: int = 60) -> list[dict]:
    return [
        {"name": f.name, "mod": f.module_name, "type": f.file_type, "risk": f.risk, "purpose": f.purpose}
        for f in repositories.list_files(db, project.id)[:limit]
    ]


def _tasks_snapshot(db: Session, project, limit: int = 30) -> list[dict]:
    return [
        {"id": t.public_id, "title": t.title, "status": t.status, "priority": t.priority, "mod": t.module_name}
        for t in repositories.list_tasks(db, project.id)[:limit]
    ]


def _notes_snapshot(db: Session, project, limit: int = 30) -> list[dict]:
    return [
        {"id": n.public_id, "file": n.file_name, "line": n.line, "type": n.type, "status": n.status, "text": n.text}
        for n in repositories.list_notes(db, project.id)[:limit]
    ]


def breakdown_task(db: Session, payload: schemas.AIBreakdownRequest) -> schemas.AIBreakdownResponse:
    project = repositories.get_project_by_code(db, payload.project_code) or services.get_default_project(db)
    user_prompt = json.dumps(
        {
            "task": {"title": payload.title, "description": payload.desc, "module": payload.mod},
            "modules": _modules_snapshot(db, project),
            "files": _files_snapshot(db, project),
        },
        ensure_ascii=False,
    )
    try:
        raw = client.generate_json(BREAKDOWN_SYSTEM_PROMPT, user_prompt)
        subtasks = [schemas.AISubtaskSuggestion(**item) for item in raw.get("subtasks", [])]
        if not subtasks:
            raise client.AIError("Model returned no subtasks")
        return schemas.AIBreakdownResponse(
            subtasks=subtasks,
            suggested_files=raw.get("suggested_files", []),
            priority=raw.get("priority", "medium"),
            starting_point=raw.get("starting_point", ""),
            source="ai",
        )
    except (client.AIError, ValueError) as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=f"AI недоступен: {exc}") from exc


def chat_reply(db: Session, payload: schemas.AIChatRequest) -> schemas.AIChatResponse:
    project = services.get_default_project(db)
    snapshot = json.dumps(
        {
            "modules": _modules_snapshot(db, project),
            "tasks": _tasks_snapshot(db, project),
            "notes": _notes_snapshot(db, project),
        },
        ensure_ascii=False,
    )
    system_prompt = CHAT_SYSTEM_PROMPT_TEMPLATE.format(context=payload.context or "неизвестен", snapshot=snapshot)
    history = [{"role": m.role, "text": m.text} for m in payload.history]
    try:
        reply = client.generate_chat_reply(system_prompt, history, payload.message)
    except client.AIError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=f"AI недоступен: {exc}") from exc
    return schemas.AIChatResponse(reply=reply)


def ai_search(db: Session, query: str) -> schemas.AISearchResponse:
    query = query.strip()
    if not query:
        return schemas.AISearchResponse(query=query, answer="", items=[], source="ai")

    project = services.get_default_project(db)
    files = repositories.list_files(db, project.id)
    tasks = repositories.list_tasks(db, project.id)
    notes = repositories.list_notes(db, project.id)

    catalog = {
        "files": [{"id": f.name, "mod": f.module_name, "purpose": f.purpose, "risk": f.risk} for f in files],
        "tasks": [{"id": t.public_id, "title": t.title, "status": t.status, "mod": t.module_name} for t in tasks],
        "notes": [{"id": n.public_id, "file": n.file_name, "line": n.line, "text": n.text} for n in notes],
    }
    known_items: dict[tuple[str, str], schemas.SearchItemOut] = {}
    for f in files:
        known_items[("file", f.name)] = schemas.SearchItemOut(type="file", id=f.name, title=f.name, meta=f.purpose)
    for t in tasks:
        known_items[("task", t.public_id)] = schemas.SearchItemOut(type="task", id=t.public_id, title=t.title, meta=t.module_name)
    for n in notes:
        known_items[("note", n.public_id)] = schemas.SearchItemOut(
            type="note", id=n.public_id, title=f"{n.file_name}:{n.line}", meta=n.text
        )

    user_prompt = json.dumps({"query": query, "catalog": catalog}, ensure_ascii=False)
    try:
        raw = client.generate_json(SEARCH_SYSTEM_PROMPT, user_prompt)
        items = []
        for entry in raw.get("items", []):
            base = known_items.get((entry.get("type"), entry.get("id")))
            if not base:
                continue
            items.append(schemas.AISearchItemOut(**base.model_dump(), reason=entry.get("reason", "")))
        return schemas.AISearchResponse(query=query, answer=raw.get("answer", ""), items=items, source="ai")
    except (client.AIError, ValueError) as exc:
        fallback = services.search(db, query)
        return schemas.AISearchResponse(
            query=query,
            answer=f"AI-поиск недоступен ({exc}), показаны результаты обычного поиска по совпадению текста.",
            items=[schemas.AISearchItemOut(**item.model_dump(), reason="") for item in fallback.items],
            source="fallback",
        )
