import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_medicine_crud_workflow(client: AsyncClient, pharm_headers: dict, admin_headers: dict, viewer_headers: dict):
    # 1. Viewer cannot create medicine
    med_payload = {
        "name": "Amoxicillin Test 500mg",
        "generic_name": "Amoxicillin",
        "category": "Antibiotics",
        "department": "Pediatrics",
        "dosage": "500",
        "unit": "capsules",
        "supplier_name": "Test Pharma",
        "supplier_contact": "555-0100",
        "min_threshold": 30,
        "initial_stock": 100,
        "storage_req": "Room Temperature"
    }
    viewer_create = await client.post("/api/medicines/", json=med_payload, headers=viewer_headers)
    assert viewer_create.status_code == 403

    # 2. Pharmacist creates medicine
    create_res = await client.post("/api/medicines/", json=med_payload, headers=pharm_headers)
    assert create_res.status_code == 201
    created_med = create_res.json()
    med_id = created_med["id"]
    assert created_med["name"] == "Amoxicillin Test 500mg"
    assert created_med["current_stock"] == 100
    assert created_med["stock_status"] == "NORMAL"

    # 3. Retrieve medicine by ID
    get_res = await client.get(f"/api/medicines/{med_id}", headers=viewer_headers)
    assert get_res.status_code == 200
    assert get_res.json()["id"] == med_id

    # 4. Filter medicines
    list_res = await client.get("/api/medicines/?department=Pediatrics", headers=viewer_headers)
    assert list_res.status_code == 200
    names = [m["name"] for m in list_res.json()]
    assert "Amoxicillin Test 500mg" in names

    # 5. Update medicine details
    update_payload = {"dosage": "625", "min_threshold": 35}
    update_res = await client.put(f"/api/medicines/{med_id}", json=update_payload, headers=pharm_headers)
    assert update_res.status_code == 200
    assert update_res.json()["dosage"] == "625"
    assert update_res.json()["min_threshold"] == 35

    # 6. Deactivate medicine (Admin only)
    pharm_del = await client.delete(f"/api/medicines/{med_id}", headers=pharm_headers)
    assert pharm_del.status_code == 403

    admin_del = await client.delete(f"/api/medicines/{med_id}", headers=admin_headers)
    assert admin_del.status_code == 200

@pytest.mark.asyncio
async def test_stock_update_and_negative_prevention(client: AsyncClient, pharm_headers: dict):
    # Create test medicine
    med_res = await client.post(
        "/api/medicines/",
        json={
            "name": "Ceftriaxone Test 1g",
            "generic_name": "Ceftriaxone",
            "category": "Antibiotics",
            "department": "Emergency",
            "min_threshold": 40,
            "initial_stock": 50
        },
        headers=pharm_headers
    )
    assert med_res.status_code == 201
    med_id = med_res.json()["id"]

    # Valid stock update
    update_res = await client.put(
        f"/api/stock/{med_id}",
        json={
            "new_quantity": 25,
            "change_reason": "Stock count correction",
            "notes": "End of shift count"
        },
        headers=pharm_headers
    )
    assert update_res.status_code == 200
    assert update_res.json()["quantity"] == 25

    # DATA INTEGRITY TEST: Negative stock must be rejected with 400 Bad Request
    negative_res = await client.put(
        f"/api/stock/{med_id}",
        json={
            "new_quantity": -10,
            "change_reason": "Stock count correction",
            "notes": "Attempting negative adjustment"
        },
        headers=pharm_headers
    )
    assert negative_res.status_code == 400
    assert "negative" in negative_res.json()["detail"].lower()

    # Stock history audit trail verification
    history_res = await client.get(f"/api/stock/{med_id}/history", headers=pharm_headers)
    assert history_res.status_code == 200
    history_items = history_res.json()
    assert len(history_items) >= 2
    latest = history_items[0]
    assert latest["old_quantity"] == 50
    assert latest["new_quantity"] == 25
    assert latest["change_reason"] == "Stock count correction"
    assert latest["notes"] == "End of shift count"


@pytest.mark.asyncio
async def test_openfda_lookup_handles_empty_lists(client: AsyncClient, pharm_headers: dict):
    from unittest.mock import AsyncMock, MagicMock, patch

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {
        "results": [
            {
                "openfda": {
                    "generic_name": [],
                    "brand_name": [],
                    "manufacturer_name": [],
                    "substance_name": [],
                    "route": [],
                    "dosage_form": []
                },
                "indications_and_usage": [],
                "description": [],
                "storage_and_handling": []
            }
        ]
    }

    mock_async_client = AsyncMock()
    mock_async_client.get.return_value = mock_response
    mock_client_cm = AsyncMock()
    mock_client_cm.__aenter__.return_value = mock_async_client
    mock_client_cm.__aexit__.return_value = None

    with patch("app.services.openfda.httpx.AsyncClient", return_value=mock_client_cm):
        res = await client.get("/api/medicines/openfda/lookup?query=Amoxicillin", headers=pharm_headers)

    assert res.status_code == 200
    payload = res.json()
    assert payload["found"] is True
    assert payload["data"]["name"] == "Amoxicillin"
    assert payload["data"]["generic_name"] == "Amoxicillin"
    assert payload["data"]["manufacturer"] is None
    assert payload["data"]["description"] == ""

