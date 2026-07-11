from __future__ import annotations

import json
from collections import Counter
from datetime import datetime

from sqlalchemy.orm import Session

from . import models, repositories, schemas, services
from .core import config
from .scanner import scan_directory


_MODULE_PALETTE = [
    ("text-[#60a5fa]", "bg-[#3b82f6]/6 border-[#3b82f6]/18"),
    ("text-[#a78bfa]", "bg-[#8b5cf6]/6 border-[#8b5cf6]/18"),
    ("text-[#00e676]", "bg-[#00e676]/6 border-[#00e676]/22"),
    ("text-[#f59e0b]", "bg-[#f59e0b]/6 border-[#f59e0b]/18"),
    ("text-[#34d399]", "bg-[#34d399]/6 border-[#34d399]/18"),
    ("text-[#4ade80]", "bg-[#4ade80]/6 border-[#4ade80]/18"),
    ("text-[#fb923c]", "bg-[#fb923c]/6 border-[#fb923c]/18"),
    ("text-[#94a3b8]", "bg-[#94a3b8]/6 border-[#94a3b8]/18"),
]

_RISK_RANK = {"High": 2, "Medium": 1, "Low": 0}


def sync_codebase(db: Session, actor: models.User) -> schemas.SyncResponse:
    services.require_role(actor, services.WRITE_ROLES)
    project = services.get_default_project(db)

    scanned = scan_directory(config.PSEUDO_IDE_DIR)

    task_file_counts: Counter[str] = Counter()
    note_file_counts: Counter[str] = Counter()
    for task in repositories.list_tasks(db, project.id):
        for file_name in json.loads(task.file_links or "[]"):
            task_file_counts[file_name] += 1
    for note in repositories.list_notes(db, project.id):
        note_file_counts[note.file_name] += 1

    db.query(models.ProjectFile).filter(models.ProjectFile.project_id == project.id).delete()
    db.query(models.Module).filter(models.Module.project_id == project.id).delete()
    db.flush()

    module_names = sorted({f.module for f in scanned})
    module_risk: dict[str, str] = {}
    module_changed: dict[str, bool] = {}
    module_task_count: Counter[str] = Counter()
    module_note_count: Counter[str] = Counter()
    module_file_count: Counter[str] = Counter()

    for f in scanned:
        module_file_count[f.module] += 1
        module_task_count[f.module] += task_file_counts.get(f.name, 0)
        module_note_count[f.module] += note_file_counts.get(f.name, 0)
        if _RISK_RANK[f.risk] > _RISK_RANK.get(module_risk.get(f.module, "Low"), 0):
            module_risk[f.module] = f.risk
        if f.changed_recently:
            module_changed[f.module] = True

    for i, name in enumerate(module_names):
        color, background = _MODULE_PALETTE[i % len(_MODULE_PALETTE)]
        db.add(
            models.Module(
                name=name,
                files_count=module_file_count[name],
                tasks_count=module_task_count[name],
                notes_count=module_note_count[name],
                risk=module_risk.get(name, "Low").lower(),
                changed=module_changed.get(name, False),
                color=color,
                background=background,
                project_id=project.id,
            )
        )

    high_risk_files = 0
    for f in scanned:
        if f.risk == "High":
            high_risk_files += 1
        db.add(
            models.ProjectFile(
                name=f.name,
                module_name=f.module,
                file_type=f.file_type,
                tasks_count=task_file_counts.get(f.name, 0),
                notes_count=note_file_counts.get(f.name, 0),
                updated_label=f.updated_label,
                risk=f.risk,
                purpose=f.purpose,
                symbols_json=json.dumps(f.symbols, ensure_ascii=False),
                used_in_json=json.dumps(f.used_in, ensure_ascii=False),
                code_lines_json=json.dumps(f.code_lines, ensure_ascii=False),
                project_id=project.id,
            )
        )

    synced_at = datetime.utcnow()
    services.add_activity_log(
        db, actor, project.id, "project.synced", "project", project.code,
        f"Синхронизация с IDE: проиндексировано {len(scanned)} файлов, {len(module_names)} модулей",
    )
    db.commit()

    return schemas.SyncResponse(
        filesIndexed=len(scanned),
        modulesCount=len(module_names),
        highRiskFiles=high_risk_files,
        scannedDir=str(config.PSEUDO_IDE_DIR),
        syncedAt=synced_at,
    )
