import uuid
from datetime import datetime
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from ..models.user import User
from ..schemas.user import UserCreate, UserUpdate, UserProfileUpdate, UserPasswordUpdate
from .auth import get_password_hash, verify_password


async def create_user(db: AsyncSession, user_in: UserCreate):
    existing = await db.execute(select(User).where(User.email == user_in.email))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email already exists"
        )

    hashed = get_password_hash(user_in.password)
    db_user = User(
        id=str(uuid.uuid4()),
        name=user_in.name,
        email=user_in.email,
        password_hash=hashed,
        role=user_in.role,
        department=user_in.department,
        phone=user_in.phone,
        employee_id=user_in.employee_id,
        date_of_birth=user_in.date_of_birth,
        address=user_in.address,
        email_notifications=user_in.email_notifications,
        is_active=True,
        created_at=datetime.utcnow(),
    )
    db.add(db_user)
    await db.commit()
    await db.refresh(db_user)
    return db_user


async def get_user(db: AsyncSession, user_id: str):
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


async def list_users(db: AsyncSession):
    result = await db.execute(select(User).order_by(User.name))
    return result.scalars().all()


async def update_user(db: AsyncSession, user_id: str, user_in: UserUpdate):
    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalar_one_or_none()
    if not user:
        return None

    update_data = user_in.model_dump(exclude_unset=True)

    # Validate email uniqueness before updating when email is provided and changed
    new_email = update_data.get("email")
    if new_email and new_email != user.email:
        dup_res = await db.execute(
            select(User).where(User.email == new_email, User.id != user_id)
        )
        if dup_res.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email is already registered to another user"
            )

    if "password" in update_data:
        raw_pw = update_data.pop("password")
        if raw_pw:
            update_data["password_hash"] = get_password_hash(raw_pw)

    for key, value in update_data.items():
        setattr(user, key, value)

    await db.commit()
    await db.refresh(user)
    return user


async def update_my_profile(db: AsyncSession, current_user: User, profile_in: UserProfileUpdate) -> User:
    data = profile_in.model_dump(exclude_unset=True)
    new_name = data.pop("full_name", None) or data.pop("name", None)
    if new_name is not None and new_name.strip():
        current_user.name = new_name.strip()

    for key in ("phone", "date_of_birth", "address", "email_notifications"):
        if key in data and data[key] is not None:
            setattr(current_user, key, data[key])

    await db.commit()
    await db.refresh(current_user)
    return current_user


async def update_my_password(db: AsyncSession, current_user: User, pw_in: UserPasswordUpdate) -> str:
    if not verify_password(pw_in.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect"
        )
    current_user.password_hash = get_password_hash(pw_in.new_password)
    await db.commit()
    return "Password updated successfully"


async def delete_user(db: AsyncSession, user_id: str) -> bool:
    stmt = select(User).where(User.id == user_id)
    res = await db.execute(stmt)
    user = res.scalar_one_or_none()
    if not user:
        return False
    user.is_active = False
    await db.commit()
    return True
