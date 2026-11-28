import os
import sys
import uuid
import pytest
import pytest_asyncio
import tempfile
from pathlib import Path
from typing import AsyncGenerator
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession

# Ensure backend root is in Python path
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.database import Base, get_db
from app.models.user import User
from app.services.auth import get_password_hash, create_access_token
from app.main import app

# Unique temporary SQLite database for testing
TEST_DB_FILE = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
TEST_DB_FILE.close()
TEST_DB_PATH = TEST_DB_FILE.name
TEST_DATABASE_URL = f"sqlite+aiosqlite:///{TEST_DB_PATH}"

test_engine = create_async_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    future=True
)

TestingSessionLocal = async_sessionmaker(
    bind=test_engine,
    class_=AsyncSession,
    expire_on_commit=False
)

async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
    async with TestingSessionLocal() as session:
        try:
            yield session
        finally:
            await session.close()

app.dependency_overrides[get_db] = override_get_db

@pytest_asyncio.fixture(scope="session", autouse=True)
async def setup_test_database():
    # Create all tables in test database
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Seed test users
    async with TestingSessionLocal() as session:
        admin = User(
            id=str(uuid.uuid4()),
            name="Test Admin",
            email="admin@test.com",
            password_hash=get_password_hash("AdminPass123!"),
            role="admin",
            department="Administration",
            is_active=True
        )
        pharm = User(
            id=str(uuid.uuid4()),
            name="Test Pharmacist",
            email="pharm@test.com",
            password_hash=get_password_hash("PharmPass123!"),
            role="pharmacist",
            department="Pharmacy",
            is_active=True
        )
        viewer = User(
            id=str(uuid.uuid4()),
            name="Test Viewer",
            email="viewer@test.com",
            password_hash=get_password_hash("ViewerPass123!"),
            role="viewer",
            department="General",
            is_active=True
        )
        session.add_all([admin, pharm, viewer])
        await session.commit()

    yield

    # Teardown test engine and remove temp file
    await test_engine.dispose()
    if os.path.exists(TEST_DB_PATH):
        try:
            os.remove(TEST_DB_PATH)
        except OSError:
            pass

@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

@pytest_asyncio.fixture
async def admin_token():
    async with TestingSessionLocal() as session:
        from sqlalchemy import select
        res = await session.execute(select(User).where(User.email == "admin@test.com"))
        user = res.scalar_one()
        return create_access_token(data={"sub": user.id, "role": user.role, "email": user.email})

@pytest_asyncio.fixture
async def pharm_token():
    async with TestingSessionLocal() as session:
        from sqlalchemy import select
        res = await session.execute(select(User).where(User.email == "pharm@test.com"))
        user = res.scalar_one()
        return create_access_token(data={"sub": user.id, "role": user.role, "email": user.email})

@pytest_asyncio.fixture
async def viewer_token():
    async with TestingSessionLocal() as session:
        from sqlalchemy import select
        res = await session.execute(select(User).where(User.email == "viewer@test.com"))
        user = res.scalar_one()
        return create_access_token(data={"sub": user.id, "role": user.role, "email": user.email})

@pytest_asyncio.fixture
async def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}

@pytest_asyncio.fixture
async def pharm_headers(pharm_token):
    return {"Authorization": f"Bearer {pharm_token}"}

@pytest_asyncio.fixture
async def viewer_headers(viewer_token):
    return {"Authorization": f"Bearer {viewer_token}"}
