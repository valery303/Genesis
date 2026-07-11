from __future__ import annotations

import json

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import models, repositories, schemas
from .security import create_access_token, hash_password, verify_password


ADMIN_ROLES = {"admin", "backend"}
WRITE_ROLES = {"admin", "backend", "frontend"}


def require_role(user: models.User, allowed_roles: set[str]):
    if user.role not in allowed_roles:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")


def login(db: Session, payload: schemas.LoginRequest) -> schemas.TokenResponse:
    user = repositories.get_user_by_username(db, payload.username)
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return schemas.TokenResponse(access_token=create_access_token(user.username, user.role))


# Специальность по умолчанию выводится из системной роли (совпадает с логикой фронта).
_ROLE_SPECIALTY = {"frontend": "Frontend", "backend": "Backend", "admin": "Fullstack", "viewer": "Fullstack"}


def serialize_user(user: models.User) -> schemas.UserOut:
    return schemas.UserOut(
        username=user.username,
        full_name=user.full_name,
        role=user.role,
        is_active=user.is_active,
        nickname=user.nickname or user.username,
        email=user.email or "",
        specialty=user.specialty or _ROLE_SPECIALTY.get(user.role, "Fullstack"),
    )


def update_profile(db: Session, actor: models.User, payload: schemas.ProfileUpdate) -> schemas.UserOut:
    data = payload.model_dump(exclude_unset=True)
    for field in ("nickname", "email", "specialty"):
        if field in data and data[field] is not None:
            setattr(actor, field, data[field])
    add_activity_log(
        db, actor, get_default_project(db).id,
        "profile.updated", "user", actor.username,
        f"{actor.full_name} обновил профиль (специальность: {actor.specialty or '—'})",
    )
    db.commit()
    db.refresh(actor)
    return serialize_user(actor)


def serialize_subtask(subtask: models.Subtask) -> schemas.SubtaskOut:
    return schemas.SubtaskOut(
        id=subtask.public_id,
        title=subtask.title,
        desc=subtask.description,
        status=subtask.status,
        complexity=subtask.complexity,
        risk=subtask.risk,
        note=subtask.note,
        files=json.loads(subtask.file_links or "[]"),
    )


def serialize_task(task: models.Task) -> schemas.TaskOut:
    return schemas.TaskOut(
        id=task.public_id,
        title=task.title,
        desc=task.description,
        status=task.status,
        priority=task.priority,
        deadline=task.deadline,
        assignee=task.assignee_name,
        mod=task.module_name,
        files=json.loads(task.file_links or "[]"),
        subs=[serialize_subtask(subtask) for subtask in task.subtasks],
    )


def _note_author_role(author: models.User | None) -> str:
    if not author:
        return ""
    return author.specialty or _ROLE_SPECIALTY.get(author.role, "")


def serialize_note(note: models.Note) -> schemas.NoteOut:
    author = note.author
    return schemas.NoteOut(
        id=note.public_id,
        file=note.file_name,
        line=note.line,
        mod=note.module_name,
        text=note.text,
        type=note.type,
        status=note.status,
        author=author.full_name if author else "",
        authorHandle=f"@{author.nickname or author.username}" if author else "",
        authorRole=_note_author_role(author),
        time=note.time_label,
        tasks=json.loads(note.task_links or "[]"),
    )


def serialize_module(module: models.Module) -> schemas.ModuleOut:
    return schemas.ModuleOut(
        name=module.name,
        files=module.files_count,
        tasks=module.tasks_count,
        notes=module.notes_count,
        risk=module.risk,
        changed=module.changed,
        color=module.color,
        bg=module.background,
    )


def serialize_file(file_obj: models.ProjectFile) -> schemas.FileOut:
    return schemas.FileOut(
        name=file_obj.name,
        mod=file_obj.module_name,
        type=file_obj.file_type,
        tasks=file_obj.tasks_count,
        notes=file_obj.notes_count,
        up=file_obj.updated_label,
        risk=file_obj.risk,
        purpose=file_obj.purpose,
        symbols=json.loads(file_obj.symbols_json or "[]"),
        usedIn=json.loads(file_obj.used_in_json or "[]"),
    )


def serialize_code_file(file_obj: models.ProjectFile) -> list[schemas.CodeLineOut]:
    return [schemas.CodeLineOut(**item) for item in json.loads(file_obj.code_lines_json or "[]")]


def add_activity_log(db: Session, actor: models.User | None, project_id: int, event_type: str, entity_type: str, entity_public_id: str, message: str):
    db.add(
        models.ActivityLog(
            event_type=event_type,
            entity_type=entity_type,
            entity_public_id=entity_public_id,
            message=message,
            actor_id=actor.id if actor else None,
            project_id=project_id,
        )
    )


def get_default_project(db: Session) -> models.Project:
    project = repositories.get_project_by_code(db, "KODIK")
    if not project:
        raise HTTPException(status_code=404, detail="Default project not found")
    return project


def list_projects(db: Session):
    return [schemas.ProjectOut.model_validate(project) for project in repositories.list_projects(db)]


def create_project(db: Session, payload: schemas.ProjectCreate, actor: models.User):
    require_role(actor, ADMIN_ROLES)
    existing = repositories.get_project_by_code(db, payload.code)
    if existing:
        raise HTTPException(status_code=409, detail="Project code already exists")
    project = models.Project(code=payload.code, name=payload.name, description=payload.description)
    db.add(project)
    db.flush()
    add_activity_log(db, actor, project.id, "project.created", "project", project.code, f"Создан проект {project.name}")
    db.commit()
    db.refresh(project)
    return schemas.ProjectOut.model_validate(project)


def list_tasks(db: Session, project_code: str | None = None):
    project_id = repositories.get_project_by_code(db, project_code).id if project_code else None
    return [serialize_task(task) for task in repositories.list_tasks(db, project_id)]


def get_task(db: Session, public_id: str):
    task = repositories.get_task_by_public_id(db, public_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return serialize_task(task)


def _next_public_id(db: Session, model, prefix: str) -> str:
    existing = db.scalars(select(model.public_id)).all()
    max_id = 0
    for public_id in existing:
        if public_id.startswith(prefix):
            try:
                max_id = max(max_id, int(public_id.replace(prefix, "")))
            except ValueError:
                pass
    return f"{prefix}{max_id + 1:03d}" if prefix != "ST-" else f"{prefix}{max_id + 1:02d}"


def create_task(db: Session, payload: schemas.TaskCreate, actor: models.User):
    require_role(actor, WRITE_ROLES)
    project = repositories.get_project_by_code(db, payload.project_code) or get_default_project(db)
    task = models.Task(
        public_id=_next_public_id(db, models.Task, "T-"),
        title=payload.title,
        description=payload.desc,
        status=payload.status,
        priority=payload.priority,
        deadline=payload.deadline,
        assignee_name=payload.assignee or actor.full_name,
        module_name=payload.mod,
        file_links=json.dumps(payload.files, ensure_ascii=False),
        project_id=project.id,
        owner_id=actor.id,
    )
    db.add(task)
    db.flush()
    for sub in payload.subs:
        db.add(
            models.Subtask(
                public_id=_next_public_id(db, models.Subtask, "ST-"),
                title=sub.title,
                description=sub.desc,
                status=sub.status,
                complexity=sub.complexity,
                risk=sub.risk,
                note=sub.note,
                file_links=json.dumps(sub.files, ensure_ascii=False),
                task_id=task.id,
            )
        )
    add_activity_log(db, actor, project.id, "task.created", "task", task.public_id, f"Создана задача {task.title}")
    db.commit()
    return get_task(db, task.public_id)


def update_task(db: Session, public_id: str, payload: schemas.TaskUpdate, actor: models.User):
    require_role(actor, WRITE_ROLES)
    task = repositories.get_task_by_public_id(db, public_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    data = payload.model_dump(exclude_unset=True)
    if "desc" in data:
        task.description = data.pop("desc")
    if "assignee" in data:
        task.assignee_name = data.pop("assignee")
    if "mod" in data:
        task.module_name = data.pop("mod")
    if "files" in data:
        task.file_links = json.dumps(data.pop("files"), ensure_ascii=False)
    for field, value in data.items():
        setattr(task, field, value)
    add_activity_log(db, actor, task.project_id, "task.updated", "task", task.public_id, f"Обновлена задача {task.title}")
    db.commit()
    return get_task(db, task.public_id)


def delete_task(db: Session, public_id: str, actor: models.User):
    require_role(actor, ADMIN_ROLES)
    task = repositories.get_task_by_public_id(db, public_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    add_activity_log(db, actor, task.project_id, "task.deleted", "task", task.public_id, f"Удалена задача {task.title}")
    db.delete(task)
    db.commit()


def create_subtask(db: Session, task_public_id: str, payload: schemas.SubtaskCreate, actor: models.User):
    require_role(actor, WRITE_ROLES)
    task = repositories.get_task_by_public_id(db, task_public_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    subtask = models.Subtask(
        public_id=_next_public_id(db, models.Subtask, "ST-"),
        title=payload.title,
        description=payload.desc,
        status=payload.status,
        complexity=payload.complexity,
        risk=payload.risk,
        note=payload.note,
        file_links=json.dumps(payload.files, ensure_ascii=False),
        task_id=task.id,
    )
    db.add(subtask)
    add_activity_log(db, actor, task.project_id, "subtask.created", "subtask", subtask.public_id, f"Добавлена подзадача {subtask.title}")
    db.commit()
    return serialize_subtask(subtask)


def update_subtask(db: Session, public_id: str, payload: schemas.SubtaskUpdate, actor: models.User):
    require_role(actor, WRITE_ROLES)
    subtask = repositories.get_subtask_by_public_id(db, public_id)
    if not subtask:
        raise HTTPException(status_code=404, detail="Subtask not found")
    data = payload.model_dump(exclude_unset=True)
    if "desc" in data:
        subtask.description = data.pop("desc")
    if "files" in data:
        subtask.file_links = json.dumps(data.pop("files"), ensure_ascii=False)
    for field, value in data.items():
        setattr(subtask, field, value)
    add_activity_log(db, actor, subtask.task.project_id, "subtask.updated", "subtask", subtask.public_id, f"Обновлена подзадача {subtask.title}")
    db.commit()
    return serialize_subtask(subtask)


def delete_subtask(db: Session, public_id: str, actor: models.User):
    require_role(actor, ADMIN_ROLES)
    subtask = repositories.get_subtask_by_public_id(db, public_id)
    if not subtask:
        raise HTTPException(status_code=404, detail="Subtask not found")
    add_activity_log(db, actor, subtask.task.project_id, "subtask.deleted", "subtask", subtask.public_id, f"Удалена подзадача {subtask.title}")
    db.delete(subtask)
    db.commit()


def list_notes(db: Session, project_code: str | None = None):
    project_id = repositories.get_project_by_code(db, project_code).id if project_code else None
    return [serialize_note(note) for note in repositories.list_notes(db, project_id)]


def get_note(db: Session, public_id: str):
    note = repositories.get_note_by_public_id(db, public_id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    return serialize_note(note)


def create_note(db: Session, payload: schemas.NoteCreate, actor: models.User):
    require_role(actor, WRITE_ROLES)
    project = repositories.get_project_by_code(db, payload.project_code) or get_default_project(db)
    note = models.Note(
        public_id=_next_public_id(db, models.Note, "N-"),
        file_name=payload.file,
        line=payload.line,
        module_name=payload.mod,
        text=payload.text,
        type=payload.type,
        status=payload.status,
        time_label=payload.time,
        task_links=json.dumps(payload.tasks, ensure_ascii=False),
        project_id=project.id,
        author_id=actor.id,
    )
    db.add(note)
    add_activity_log(db, actor, project.id, "note.created", "note", note.public_id, f"Создана заметка {note.public_id}")
    db.commit()
    return get_note(db, note.public_id)


def update_note(db: Session, public_id: str, payload: schemas.NoteUpdate, actor: models.User):
    require_role(actor, WRITE_ROLES)
    note = repositories.get_note_by_public_id(db, public_id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    data = payload.model_dump(exclude_unset=True)
    mapping = {"file": "file_name", "mod": "module_name", "time": "time_label", "tasks": "task_links"}
    for field, value in data.items():
        target = mapping.get(field, field)
        if field == "tasks":
            value = json.dumps(value, ensure_ascii=False)
        setattr(note, target, value)
    add_activity_log(db, actor, note.project_id, "note.updated", "note", note.public_id, f"Обновлена заметка {note.public_id}")
    db.commit()
    return get_note(db, note.public_id)


def delete_note(db: Session, public_id: str, actor: models.User):
    require_role(actor, ADMIN_ROLES)
    note = repositories.get_note_by_public_id(db, public_id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    add_activity_log(db, actor, note.project_id, "note.deleted", "note", note.public_id, f"Удалена заметка {note.public_id}")
    db.delete(note)
    db.commit()


def list_modules(db: Session):
    project = get_default_project(db)
    return [serialize_module(module) for module in repositories.list_modules(db, project.id)]


def list_files(db: Session, module_name: str | None = None):
    project = get_default_project(db)
    return [serialize_file(file_obj) for file_obj in repositories.list_files(db, project.id, module_name)]


def build_architecture(db: Session) -> schemas.ArchitectureResponse:
    """Derive a module dependency graph from real cross-file references (ProjectFile.used_in_json),
    instead of a fixed hand-drawn diagram — recomputed fresh on every sync."""
    project = get_default_project(db)
    modules = repositories.list_modules(db, project.id)
    files = repositories.list_files(db, project.id)

    module_by_file = {file_obj.name: file_obj.module_name for file_obj in files}
    edge_weights: dict[tuple[str, str], int] = {}
    for file_obj in files:
        target_module = file_obj.module_name
        for user_file_name in json.loads(file_obj.used_in_json or "[]"):
            source_module = module_by_file.get(user_file_name)
            if not source_module or source_module == target_module:
                continue
            key = (source_module, target_module)
            edge_weights[key] = edge_weights.get(key, 0) + 1

    edges = [
        schemas.ArchitectureEdgeOut(source=source, target=target, weight=weight)
        for (source, target), weight in edge_weights.items()
    ]
    return schemas.ArchitectureResponse(
        modules=[serialize_module(module) for module in modules],
        edges=edges,
    )


def get_file(db: Session, name: str):
    file_obj = repositories.get_file_by_name(db, name)
    if not file_obj:
        raise HTTPException(status_code=404, detail="File not found")
    return serialize_file(file_obj)


def get_code(db: Session, file_name: str):
    file_obj = repositories.get_file_by_name(db, file_name)
    if not file_obj:
        raise HTTPException(status_code=404, detail="File not found")
    return schemas.CodeFileOut(file=file_name, lines=serialize_code_file(file_obj))


def build_dashboard(db: Session):
    project = get_default_project(db)
    tasks = repositories.list_tasks(db, project.id)
    notes = repositories.list_notes(db, project.id)
    modules = repositories.list_modules(db, project.id)
    last_sync = next(
        (log for log in repositories.list_activity_logs(db, project.id) if log.event_type == "project.synced"),
        None,
    )
    dashboard = schemas.DashboardOut(
        stats=schemas.DashboardStats(
            totalTasks=len(tasks),
            totalNotes=len(notes),
            activeTasks=len([task for task in tasks if task.status != "done"]),
            highRiskModules=len([module for module in modules if module.risk == "high"]),
            filesIndexed=len(repositories.list_files(db, project.id)),
        ),
        topTasks=[serialize_task(task) for task in tasks[:3]],
        latestNotes=[serialize_note(note) for note in notes[:3]],
        summary=f"В проекте {len([task for task in tasks if task.status != 'done'])} активных задач, {len(notes)} заметок и {len([module for module in modules if module.risk == 'high'])} high-risk модулей.",
        lastSyncedAt=last_sync.created_at if last_sync else None,
    )
    return dashboard


def bootstrap(db: Session):
    project = get_default_project(db)
    files = repositories.list_files(db, project.id)
    return schemas.BootstrapResponse(
        tasks=[serialize_task(task) for task in repositories.list_tasks(db, project.id)],
        notes=[serialize_note(note) for note in repositories.list_notes(db, project.id)],
        modules=[serialize_module(module) for module in repositories.list_modules(db, project.id)],
        files=[serialize_file(file_obj) for file_obj in files],
        codeFiles={file_obj.name: serialize_code_file(file_obj) for file_obj in files if json.loads(file_obj.code_lines_json or "[]")},
        aiSubtasks=[
            "Найти текущую инфраструктуру уведомлений",
            "Добавить хранение push token",
            "Отправить push token на бэкенд",
            "Обработать входящие уведомления",
            "Добавить экран настроек уведомлений",
            "Проверить permissions и edge cases",
        ],
        dashboard=build_dashboard(db),
    )


def search(db: Session, query: str):
    q = query.strip().lower()
    if not q:
        return schemas.SearchResponse(query=query, items=[])

    task_items = [
        schemas.SearchItemOut(type="task", id=item.public_id, title=item.title, meta=item.module_name)
        for item in repositories.list_tasks(db)
        if q in " ".join([item.public_id, item.title, item.description, item.module_name]).lower()
    ]
    note_items = [
        schemas.SearchItemOut(type="note", id=item.public_id, title=f"{item.file_name}:{item.line}", meta=item.text)
        for item in repositories.list_notes(db)
        if q in " ".join([item.public_id, item.file_name, item.module_name, item.text]).lower()
    ]
    file_items = [
        schemas.SearchItemOut(type="file", id=item.name, title=item.name, meta=item.purpose)
        for item in repositories.list_files(db, get_default_project(db).id)
        if q in " ".join([item.name, item.module_name, item.file_type, item.purpose]).lower()
    ]
    return schemas.SearchResponse(query=query, items=(task_items + note_items + file_items)[:50])


def list_activity_logs(db: Session):
    items = []
    for log in repositories.list_activity_logs(db, get_default_project(db).id):
        items.append(
            schemas.ActivityLogOut(
                id=log.id,
                event_type=log.event_type,
                entity_type=log.entity_type,
                entity_public_id=log.entity_public_id,
                message=log.message,
                created_at=log.created_at,
                actor_username=log.actor.username if log.actor else None,
            )
        )
    return items


def seed_initial_users(db: Session):
    if db.scalar(select(func.count(models.User.id))) > 0:
        return
    users = [
        models.User(username="admin", full_name="Admin User", role="admin", password_hash=hash_password("admin123"),
                    nickname="admin", email="admin@planify.io", specialty="Fullstack"),
        models.User(username="backend", full_name="Backend Developer", role="backend", password_hash=hash_password("backend123"),
                    nickname="backend_dev", email="backend@planify.io", specialty="Backend"),
        models.User(username="frontend", full_name="Frontend Developer", role="frontend", password_hash=hash_password("frontend123"),
                    nickname="frontend_dev", email="frontend@planify.io", specialty="Frontend"),
        models.User(username="viewer", full_name="Viewer User", role="viewer", password_hash=hash_password("viewer123"),
                    nickname="viewer", email="viewer@planify.io", specialty="Analyst"),
    ]
    db.add_all(users)
