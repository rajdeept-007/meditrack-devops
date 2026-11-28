import pytest
from httpx import AsyncClient

@pytest.mark.asyncio
async def test_alert_generation_and_acknowledgment(client: AsyncClient, pharm_headers: dict):
    # 1. Create a medicine with threshold 30 and initial stock 60
    med_res = await client.post(
        "/api/medicines/",
        json={
            "name": "Dopamine Test 200mg",
            "generic_name": "Dopamine",
            "category": "Cardiac",
            "department": "ICU",
            "min_threshold": 30,
            "initial_stock": 60
        },
        headers=pharm_headers
    )
    assert med_res.status_code == 201
    med_id = med_res.json()["id"]

    # 2. Lower stock to 20 (below min_threshold 30, but above critical limit 15) -> WARNING alert
    await client.put(
        f"/api/stock/{med_id}",
        json={"new_quantity": 20, "change_reason": "Emergency use"},
        headers=pharm_headers
    )

    alerts_res = await client.get("/api/alerts/", headers=pharm_headers)
    assert alerts_res.status_code == 200
    med_alerts = [a for a in alerts_res.json() if a["medicine_id"] == med_id]
    assert len(med_alerts) >= 1
    assert med_alerts[0]["severity"] == "warning"
    alert_id = med_alerts[0]["id"]

    # 3. Acknowledge alert
    ack_res = await client.put(f"/api/alerts/{alert_id}/acknowledge", headers=pharm_headers)
    assert ack_res.status_code == 200
    assert ack_res.json()["is_active"] is False
    assert ack_res.json()["acknowledged_by_name"] == "Test Pharmacist"

    # 4. Lower stock further to 5 (below critical limit 15) -> CRITICAL alert
    await client.put(
        f"/api/stock/{med_id}",
        json={"new_quantity": 5, "change_reason": "Emergency use"},
        headers=pharm_headers
    )

    alerts_res_after = await client.get("/api/alerts/", headers=pharm_headers)
    crit_alerts = [a for a in alerts_res_after.json() if a["medicine_id"] == med_id and a["severity"] == "critical"]
    assert len(crit_alerts) == 1
    assert "CRITICAL" in crit_alerts[0]["message"]

@pytest.mark.asyncio
async def test_reorder_workflow_and_state_machine_integrity(client: AsyncClient, pharm_headers: dict):
    # 1. Create medicine with 10 units in stock
    med_res = await client.post(
        "/api/medicines/",
        json={
            "name": "Epinephrine Test 1mg",
            "generic_name": "Epinephrine",
            "category": "Cardiac",
            "department": "Emergency",
            "min_threshold": 25,
            "initial_stock": 10
        },
        headers=pharm_headers
    )
    med_id = med_res.json()["id"]

    # 2. Create a manual reorder request
    reorder_res = await client.post(
        "/api/reorders/",
        json={
            "medicine_id": med_id,
            "requested_qty": 50,
            "priority": "critical",
            "notes": "Urgent resuscitation restock"
        },
        headers=pharm_headers
    )
    assert reorder_res.status_code == 201
    reorder = reorder_res.json()
    reorder_id = reorder["id"]
    assert reorder["status"] == "pending"

    # 3. State transition: pending -> ordered (Valid)
    ordered_res = await client.put(
        f"/api/reorders/{reorder_id}",
        json={
            "status": "ordered",
            "expected_date": "2026-12-01",
            "notes": "Order placed with supplier"
        },
        headers=pharm_headers
    )
    assert ordered_res.status_code == 200
    assert ordered_res.json()["status"] == "ordered"

    # 4. State transition: ordered -> received (Valid)
    # This must automatically add 50 units to the medicine's stock (10 + 50 = 60)!
    received_res = await client.put(
        f"/api/reorders/{reorder_id}",
        json={
            "status": "received",
            "notes": "Shipment arrived and verified"
        },
        headers=pharm_headers
    )
    assert received_res.status_code == 200
    assert received_res.json()["status"] == "received"

    # Verify inventory was automatically incremented
    stock_res = await client.get(f"/api/stock/{med_id}", headers=pharm_headers)
    assert stock_res.json()["quantity"] == 60

    # 5. DATA INTEGRITY: Finalized reorders cannot be updated (Must reject with 400 Bad Request)
    tamper_res = await client.put(
        f"/api/reorders/{reorder_id}",
        json={"status": "ordered"},
        headers=pharm_headers
    )
    assert tamper_res.status_code == 400
    assert "finalized" in tamper_res.json()["detail"].lower()

@pytest.mark.asyncio
async def test_acknowledged_alerts_do_not_regenerate_and_reach_zero(client: AsyncClient, pharm_headers: dict):
    from datetime import date, timedelta
    exp_date = (date.today() + timedelta(days=15)).isoformat()

    # 1. Create a medicine with low stock (10, threshold 30) and an expiring batch (15 days)
    med_res = await client.post(
        "/api/medicines/",
        json={
            "name": "Ceftriaxone Test 1g",
            "generic_name": "Ceftriaxone",
            "category": "Antibiotics",
            "department": "Emergency",
            "min_threshold": 30,
            "initial_stock": 10,
            "initial_batch_number": "BATCH-EXP-001",
            "initial_expiry_date": exp_date
        },
        headers=pharm_headers
    )
    assert med_res.status_code == 201
    med_id = med_res.json()["id"]

    # 2. Fetch active alerts - should have low_stock and expiring alerts
    alerts_res = await client.get("/api/alerts/", headers=pharm_headers)
    assert alerts_res.status_code == 200
    active_alerts = [a for a in alerts_res.json() if a["medicine_id"] == med_id]
    assert len(active_alerts) >= 2  # low_stock and expiring

    # 3. Acknowledge all active alerts for this medicine (testing both POST and PUT)
    for idx, alert in enumerate(active_alerts):
        if idx % 2 == 0:
            ack_res = await client.post(f"/api/alerts/{alert['id']}/acknowledge", headers=pharm_headers)
        else:
            ack_res = await client.put(f"/api/alerts/{alert['id']}/acknowledge", headers=pharm_headers)
        assert ack_res.status_code == 200
        assert ack_res.json()["is_active"] is False
        assert ack_res.json()["acknowledged_at"] is not None

    # 4. Fetch active alerts again - MUST NOT regenerate and MUST be 0 for this medicine
    alerts_after_ack = await client.get("/api/alerts/", headers=pharm_headers)
    assert alerts_after_ack.status_code == 200
    remaining_active = [a for a in alerts_after_ack.json() if a["medicine_id"] == med_id]
    assert len(remaining_active) == 0, f"Expected 0 active alerts but found: {remaining_active}"

    # 5. Check alert history - all acknowledged alerts must be present with is_active == False
    history_res = await client.get("/api/alerts/history", headers=pharm_headers)
    assert history_res.status_code == 200
    med_history = [a for a in history_res.json() if a["medicine_id"] == med_id]
    assert len(med_history) >= 2
    assert all(a["is_active"] is False for a in med_history)
