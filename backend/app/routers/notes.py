from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from .. import schemas, services
from ..db import get_db
from ..dependencies import get_current_user


router = APIRouter(prefix="/api/notes", tags=["notes"])


@router.get("", response_model=list[schemas.NoteOut])
def list_notes(project_code: str | None = None, db: Annotated[Session, Depends(get_db)] = None):
    return services.list_notes(db, project_code)


@router.get("/{note_id}", response_model=schemas.NoteOut)
def get_note(note_id: str, db: Annotated[Session, Depends(get_db)]):
    return services.get_note(db, note_id)


@router.post("", response_model=schemas.NoteOut, status_code=status.HTTP_201_CREATED)
def create_note(payload: schemas.NoteCreate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.create_note(db, payload, user)


@router.patch("/{note_id}", response_model=schemas.NoteOut)
def update_note(note_id: str, payload: schemas.NoteUpdate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.update_note(db, note_id, payload, user)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_note(note_id: str, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    services.delete_note(db, note_id, user)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/{note_id}/status", response_model=schemas.NoteOut)
def update_note_status(note_id: str, payload: schemas.NoteUpdate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.update_note(db, note_id, schemas.NoteUpdate(status=payload.status), user)
