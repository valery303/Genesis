from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from .. import schemas, services
from ..db import get_db
from ..dependencies import get_current_user


router = APIRouter(prefix="/api/tasks", tags=["tasks"])
subtasks_router = APIRouter(prefix="/api/subtasks", tags=["subtasks"])


@router.get("", response_model=list[schemas.TaskOut])
def list_tasks(project_code: str | None = None, db: Annotated[Session, Depends(get_db)] = None):
    return services.list_tasks(db, project_code)


@router.get("/{task_id}", response_model=schemas.TaskOut)
def get_task(task_id: str, db: Annotated[Session, Depends(get_db)]):
    return services.get_task(db, task_id)


@router.post("", response_model=schemas.TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(payload: schemas.TaskCreate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.create_task(db, payload, user)


@router.patch("/{task_id}", response_model=schemas.TaskOut)
def update_task(task_id: str, payload: schemas.TaskUpdate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.update_task(db, task_id, payload, user)


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: str, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    services.delete_task(db, task_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/{task_id}/status", response_model=schemas.TaskOut)
def update_task_status(task_id: str, payload: schemas.TaskUpdate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.update_task(db, task_id, schemas.TaskUpdate(status=payload.status), user)


@router.patch("/{task_id}/priority", response_model=schemas.TaskOut)
def update_task_priority(task_id: str, payload: schemas.TaskUpdate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.update_task(db, task_id, schemas.TaskUpdate(priority=payload.priority), user)


@router.post("/{task_id}/subtasks", response_model=schemas.SubtaskOut, status_code=status.HTTP_201_CREATED)
def create_subtask(task_id: str, payload: schemas.SubtaskCreate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.create_subtask(db, task_id, payload, user)


@subtasks_router.patch("/{subtask_id}", response_model=schemas.SubtaskOut)
def update_subtask(subtask_id: str, payload: schemas.SubtaskUpdate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.update_subtask(db, subtask_id, payload, user)


@subtasks_router.delete("/{subtask_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subtask(subtask_id: str, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    services.delete_subtask(db, subtask_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
