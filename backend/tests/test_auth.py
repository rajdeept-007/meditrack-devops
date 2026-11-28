import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    response = await client.post(
        "/api/auth/login",
        json={"email": "pharm@test.com", "password": "PharmPass123!"}
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["token_type"] == "bearer"

@pytest.mark.asyncio
async def test_login_invalid_password(client: AsyncClient):
    response = await client.post(
        "/api/auth/login",
        json={"email": "pharm@test.com", "password": "WrongPassword!"}
    )
    assert response.status_code == 401
    assert "Incorrect email or password" in response.json()["detail"]

@pytest.mark.asyncio
async def test_get_me_authenticated(client: AsyncClient, pharm_headers: dict):
    response = await client.get("/api/auth/me", headers=pharm_headers)
    assert response.status_code == 200
    data = response.json()
    assert data["email"] == "pharm@test.com"
    assert data["role"] == "pharmacist"
    assert "password" not in data
    assert "password_hash" not in data

@pytest.mark.asyncio
async def test_get_me_unauthenticated(client: AsyncClient):
    response = await client.get("/api/auth/me")
    assert response.status_code == 401

@pytest.mark.asyncio
async def test_token_refresh(client: AsyncClient):
    login_res = await client.post(
        "/api/auth/login",
        json={"email": "admin@test.com", "password": "AdminPass123!"}
    )
    refresh_token = login_res.json()["refresh_token"]

    refresh_res = await client.post(
        "/api/auth/refresh",
        json={"refresh_token": refresh_token}
    )
    assert refresh_res.status_code == 200
    data = refresh_res.json()
    assert "access_token" in data
    assert "refresh_token" in data

@pytest.mark.asyncio
async def test_role_based_access_users_endpoint(
    client: AsyncClient,
    admin_headers: dict,
    pharm_headers: dict,
    viewer_headers: dict
):
    # Admin can list users
    admin_res = await client.get("/api/users/", headers=admin_headers)
    assert admin_res.status_code == 200
    assert len(admin_res.json()) >= 3

    # Pharmacist is forbidden (403)
    pharm_res = await client.get("/api/users/", headers=pharm_headers)
    assert pharm_res.status_code == 403

    # Viewer is forbidden (403)
    viewer_res = await client.get("/api/users/", headers=viewer_headers)
    assert viewer_res.status_code == 403

@pytest.mark.asyncio
async def test_admin_create_user(client: AsyncClient, admin_headers: dict):
    new_user_data = {
        "name": "New Nurse",
        "email": "nurse@test.com",
        "password": "NurseSecret123!",
        "role": "viewer",
        "department": "ICU"
    }
    create_res = await client.post("/api/users/", json=new_user_data, headers=admin_headers)
    assert create_res.status_code == 201
    user = create_res.json()
    assert user["email"] == "nurse@test.com"
    assert user["role"] == "viewer"
    assert "password" not in user
    assert "password_hash" not in user


@pytest.mark.asyncio
async def test_admin_update_user_duplicate_email_returns_400(client: AsyncClient, admin_headers: dict):
    # Create two distinct test users
    u1_res = await client.post(
        "/api/users/",
        json={
            "name": "User One",
            "email": "user1.dup@test.com",
            "password": "User1Pass123!",
            "role": "viewer",
            "department": "ICU"
        },
        headers=admin_headers
    )
    assert u1_res.status_code == 201

    u2_res = await client.post(
        "/api/users/",
        json={
            "name": "User Two",
            "email": "user2.dup@test.com",
            "password": "User2Pass123!",
            "role": "pharmacist",
            "department": "Pharmacy"
        },
        headers=admin_headers
    )
    assert u2_res.status_code == 201
    u2_id = u2_res.json()["id"]

    # Attempt to update User Two's email to User One's email
    dup_update = await client.put(
        f"/api/users/{u2_id}",
        json={"email": "user1.dup@test.com"},
        headers=admin_headers
    )
    assert dup_update.status_code == 400
    assert "already registered" in dup_update.json()["detail"].lower()

