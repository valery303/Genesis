import json

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from . import models


def get_user_by_username(db: Session, username: str):
    return db.scalar(select(models.User).where(models.User.username == username))


def list_projects(db: Session):
    return db.scalars(select(models.Project).order_by(models.Project.id)).all()


def get_project_by_code(db: Session, code: str):
    return db.scalar(select(models.Project).where(models.Project.code == code))


def list_tasks(db: Session, project_id: int | None = None):
    stmt = select(models.Task).options(joinedload(models.Task.subtasks)).order_by(models.Task.id)
    if project_id is not None:
        stmt = stmt.where(models.Task.project_id == project_id)
    return db.scalars(stmt).unique().all()


def get_task_by_public_id(db: Session, public_id: str):
    stmt = select(models.Task).options(joinedload(models.Task.subtasks)).where(models.Task.public_id == public_id)
    return db.scalar(stmt)


def list_notes(db: Session, project_id: int | None = None):
    stmt = select(models.Note).order_by(models.Note.id)
    if project_id is not None:
        stmt = stmt.where(models.Note.project_id == project_id)
    return db.scalars(stmt).all()


def get_note_by_public_id(db: Session, public_id: str):
    return db.scalar(select(models.Note).where(models.Note.public_id == public_id))


def get_subtask_by_public_id(db: Session, public_id: str):
    return db.scalar(select(models.Subtask).where(models.Subtask.public_id == public_id))


def list_modules(db: Session, project_id: int):
    return db.scalars(select(models.Module).where(models.Module.project_id == project_id).order_by(models.Module.id)).all()


def list_files(db: Session, project_id: int, module_name: str | None = None):
    stmt = select(models.ProjectFile).where(models.ProjectFile.project_id == project_id).order_by(models.ProjectFile.id)
    if module_name:
        stmt = stmt.where(models.ProjectFile.module_name == module_name)
    return db.scalars(stmt).all()


def get_file_by_name(db: Session, name: str):
    return db.scalar(select(models.ProjectFile).where(models.ProjectFile.name == name))


def list_activity_logs(db: Session, project_id: int | None = None):
    stmt = select(models.ActivityLog).options(joinedload(models.ActivityLog.actor)).order_by(models.ActivityLog.id.desc())
    if project_id is not None:
        stmt = stmt.where(models.ActivityLog.project_id == project_id)
    return db.scalars(stmt).all()


def decode_json_array(raw_value: str):
    return json.loads(raw_value or "[]")
