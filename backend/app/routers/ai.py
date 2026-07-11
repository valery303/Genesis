from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import schemas
from ..ai import service as ai_service
from ..db import get_db
from ..dependencies import get_current_user


router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/breakdown", response_model=schemas.AIBreakdownResponse)
def breakdown(
    payload: schemas.AIBreakdownRequest,
    db: Annotated[Session, Depends(get_db)],
    user=Depends(get_current_user),
):
    return ai_service.breakdown_task(db, payload)


@router.post("/chat", response_model=schemas.AIChatResponse)
def chat(
    payload: schemas.AIChatRequest,
    db: Annotated[Session, Depends(get_db)],
    user=Depends(get_current_user),
):
    return ai_service.chat_reply(db, payload)


@router.get("/search", response_model=schemas.AISearchResponse)
def search(
    q: str,
    db: Annotated[Session, Depends(get_db)],
    user=Depends(get_current_user),
):
    return ai_service.ai_search(db, q)
