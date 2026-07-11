from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import schemas, services
from ..db import get_db
from ..dependencies import get_current_user


router = APIRouter(prefix="/api/projects", tags=["projects"])


@router.get("", response_model=list[schemas.ProjectOut])
def list_projects(db: Annotated[Session, Depends(get_db)]):
    return services.list_projects(db)


@router.post("", response_model=schemas.ProjectOut)
def create_project(payload: schemas.ProjectCreate, db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return services.create_project(db, payload, user)
