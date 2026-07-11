from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..dependencies import get_current_user
from .. import schemas, services


router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=schemas.TokenResponse)
def login(payload: schemas.LoginRequest, db: Annotated[Session, Depends(get_db)]):
    return services.login(db, payload)


@router.get("/me", response_model=schemas.UserOut)
def me(user=Depends(get_current_user)):
    return services.serialize_user(user)


@router.patch("/me", response_model=schemas.UserOut)
def update_me(
    payload: schemas.ProfileUpdate,
    db: Annotated[Session, Depends(get_db)],
    user=Depends(get_current_user),
):
    return services.update_profile(db, user, payload)
