from __future__ import annotations

import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from . import models, services
from .core.config import DATA_DIR


STORE_PATH = DATA_DIR / "store.json"
CATALOG_PATH = DATA_DIR / "catalog.json"


# Команда для «Визуализации истории заметок» — соответствует авторам из макета Figma.
TEAM_MEMBERS = [
    {"username": "alex_be", "full_name": "Alex Belov", "role": "backend", "specialty": "Backend"},
    {"username": "kate_qa", "full_name": "Kate Ivanova", "role": "viewer", "specialty": "QA"},
    {"username": "max_lead", "full_name": "Max Orlov", "role": "admin", "specialty": "Fullstack"},
    {"username": "nina_fe", "full_name": "Nina Fedorova", "role": "frontend", "specialty": "Frontend"},
    {"username": "olga_ba", "full_name": "Olga Baranova", "role": "viewer", "specialty": "Analyst"},
]

# Кто оставил какую заметку (ключ — путь файла из store.json).
NOTE_AUTHOR_BY_FILE = {
    "auth/token_interceptor.py": "alex_be",
    "notifications/notification_service.py": "kate_qa",
    "payments/payment_repository.py": "alex_be",
    "auth/auth_service.py": "max_lead",
    "auth/session_manager.py": "nina_fe",
}


def _read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def seed_database(db: Session):
    services.seed_initial_users(db)
    db.flush()

    if db.scalar(select(models.Project).where(models.Project.code == "KODIK")):
        db.commit()
        return

    store = _read_json(STORE_PATH)
    catalog = _read_json(CATALOG_PATH)
    backend_user = db.scalar(select(models.User).where(models.User.username == "backend"))

    # Досеваем команду (не для логина — для авторства заметок и истории).
    team: dict[str, models.User] = {}
    for member in TEAM_MEMBERS:
        user = models.User(
            username=member["username"],
            full_name=member["full_name"],
            role=member["role"],
            password_hash=services.hash_password("team123"),
            nickname=member["username"],
            email=f"{member['username']}@planify.io",
            specialty=member["specialty"],
        )
        db.add(user)
        team[member["username"]] = user
    db.flush()

    project = models.Project(code="KODIK", name="Kodik Project", description="Planning backend for KodikProject demo")
    db.add(project)
    db.flush()

    for module in catalog["modules"]:
        db.add(
            models.Module(
                name=module["name"],
                files_count=module["files"],
                tasks_count=module["tasks"],
                notes_count=module["notes"],
                risk=module["risk"],
                changed=module["changed"],
                color=module["color"],
                background=module["bg"],
                project_id=project.id,
            )
        )

    code_files = catalog.get("codeFiles", {})
    for file_item in catalog["files"]:
        db.add(
            models.ProjectFile(
                name=file_item["name"],
                module_name=file_item["mod"],
                file_type=file_item["type"],
                tasks_count=file_item["tasks"],
                notes_count=file_item["notes"],
                updated_label=file_item["up"],
                risk=file_item["risk"],
                purpose=file_item["purpose"],
                symbols_json=json.dumps(file_item["symbols"], ensure_ascii=False),
                used_in_json=json.dumps(file_item["usedIn"], ensure_ascii=False),
                code_lines_json=json.dumps(code_files.get(file_item["name"], []), ensure_ascii=False),
                project_id=project.id,
            )
        )

    for task_item in store["tasks"]:
        task = models.Task(
            public_id=task_item["id"],
            title=task_item["title"],
            description=task_item["desc"],
            status=task_item["status"],
            priority=task_item["priority"],
            deadline=task_item["deadline"],
            assignee_name=task_item.get("assignee", ""),
            module_name=task_item["mod"],
            file_links=json.dumps(task_item["files"], ensure_ascii=False),
            project_id=project.id,
            owner_id=backend_user.id if backend_user else None,
        )
        db.add(task)
        db.flush()
        for sub_item in task_item["subs"]:
            db.add(
                models.Subtask(
                    public_id=sub_item["id"],
                    title=sub_item["title"],
                    description=sub_item.get("desc", ""),
                    status=sub_item["status"],
                    complexity=sub_item.get("complexity", "Medium"),
                    risk=sub_item.get("risk", "Medium"),
                    note=sub_item.get("note"),
                    file_links=json.dumps(sub_item.get("files", []), ensure_ascii=False),
                    task_id=task.id,
                )
            )
        db.add(
            models.ActivityLog(
                event_type="task.seeded",
                entity_type="task",
                entity_public_id=task.public_id,
                message=f"Импортирована задача {task.title}",
                actor_id=backend_user.id if backend_user else None,
                project_id=project.id,
            )
        )

    for note_item in store["notes"]:
        author = team.get(NOTE_AUTHOR_BY_FILE.get(note_item["file"], "")) or backend_user
        note = models.Note(
            public_id=note_item["id"],
            file_name=note_item["file"],
            line=note_item["line"],
            module_name=note_item["mod"],
            text=note_item["text"],
            type=note_item["type"],
            status=note_item["status"],
            time_label=note_item["time"],
            task_links=json.dumps(note_item["tasks"], ensure_ascii=False),
            project_id=project.id,
            author_id=author.id if author else None,
        )
        db.add(note)
        db.add(
            models.ActivityLog(
                event_type="note.seeded",
                entity_type="note",
                entity_public_id=note.public_id,
                message=f"{author.full_name if author else 'Система'} оставил заметку {note.public_id} в {note_item['file']}",
                actor_id=author.id if author else None,
                project_id=project.id,
            )
        )

    db.commit()
