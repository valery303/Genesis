from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import schemas, services, sync_service
from ..db import get_db
from ..dependencies import get_current_user


router = APIRouter(tags=["catalog"])


@router.get("/api/modules", response_model=list[schemas.ModuleOut])
def list_modules(db: Annotated[Session, Depends(get_db)]):
    return services.list_modules(db)


@router.get("/api/files", response_model=list[schemas.FileOut])
def list_files(module: str | None = None, db: Annotated[Session, Depends(get_db)] = None):
    return services.list_files(db, module)


@router.get("/api/files/{file_name}", response_model=schemas.FileOut)
def get_file(file_name: str, db: Annotated[Session, Depends(get_db)]):
    return services.get_file(db, file_name)


@router.get("/api/code", response_model=schemas.CodeFileOut)
def get_code(file: str, db: Annotated[Session, Depends(get_db)] = None):
    return services.get_code(db, file)


@router.post("/api/sync", response_model=schemas.SyncResponse)
def sync_codebase(db: Annotated[Session, Depends(get_db)], user=Depends(get_current_user)):
    return sync_service.sync_codebase(db, user)


@router.get("/api/architecture", response_model=schemas.ArchitectureResponse)
def get_architecture(db: Annotated[Session, Depends(get_db)]):
    return services.build_architecture(db)
