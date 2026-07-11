from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import schemas, services
from ..db import get_db


router = APIRouter(tags=["misc"])


@router.get("/api/health")
def health():
    return {"ok": True, "service": "kodikproject-fastapi"}


@router.get("/api/bootstrap", response_model=schemas.BootstrapResponse)
def bootstrap(db: Annotated[Session, Depends(get_db)]):
    return services.bootstrap(db)


@router.get("/api/dashboard", response_model=schemas.DashboardOut)
def dashboard(db: Annotated[Session, Depends(get_db)]):
    return services.build_dashboard(db)


@router.get("/api/search", response_model=schemas.SearchResponse)
def search(q: str = "", db: Annotated[Session, Depends(get_db)] = None):
    return services.search(db, q)


@router.get("/api/activity", response_model=list[schemas.ActivityLogOut])
def activity(db: Annotated[Session, Depends(get_db)]):
    return services.list_activity_logs(db)
