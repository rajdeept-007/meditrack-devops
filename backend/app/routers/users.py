from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..schemas.user import UserCreate, UserUpdate, UserProfileUpdate, UserPasswordUpdate, UserResponse
from ..services.auth import get_current_user, require_roles
from ..services import user as user_service

router = APIRouter(prefix="/api/users", tags=["Users"])

@router.put("/me/profile", response_model=UserResponse)
async def update_my_profile(
    profile_in: UserProfileUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return await user_service.update_my_profile(db, current_user, profile_in)

@router.put("/me/password")
async def update_my_password(
    pw_in: UserPasswordUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    msg = await user_service.update_my_password(db, current_user, pw_in)
    return {"message": msg}

@router.get("/", response_model=List[UserResponse])
async def list_users(
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles(["admin"]))
):
    return await user_service.list_users(db)

@router.post("/", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user(
    user_in: UserCreate,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles(["admin"]))
):
    return await user_service.create_user(db, user_in)

@router.put("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: str,
    user_in: UserUpdate,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles(["admin"]))
):
    user = await user_service.update_user(db, user_id, user_in)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@router.delete("/{user_id}")
async def deactivate_user(
    user_id: str,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles(["admin"]))
):
    user = await user_service.get_user(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    await user_service.delete_user(db, user_id)
    return {"message": f"User {user.email} deactivated successfully"}
