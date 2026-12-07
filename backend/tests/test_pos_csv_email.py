import io
from pathlib import Path
from unittest.mock import patch
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_csv_template_and_bulk_import(
    client: AsyncClient, pharm_headers: dict, viewer_headers: dict
):
    # 1. Template download works for authenticated users
    tmpl_res = await client.get("/api/medicines/import-template", headers=viewer_headers)
    assert tmpl_res.status_code == 200
    assert "text/csv" in tmpl_res.headers.get("content-type", "")
    assert "Dolo 650mg" in tmpl_res.text
    assert "unit_price" in tmpl_res.text

    # 2. Viewer cannot bulk import CSV
    csv_bytes = (
        "name,generic_name,category,department,batch_number,quantity,unit,unit_price,min_threshold,expiry_date,supplier_name\n"
        "Dolo 650mg,Paracetamol,Analgesics,General Medicine,BATCH-DOLO-1,100,tablets,32.50,40,2027-08-15,Micro Labs Ltd\n"
        "LowStock CSV Med,Cefixime,Antibiotics,Emergency,BATCH-LOW-1,5,tablets,180.00,30,2027-05-10,Cipla Ltd\n"
    ).encode("utf-8")

    viewer_upload = await client.post(
        "/api/medicines/import-csv",
        files={"file": ("inventory.csv", io.BytesIO(csv_bytes), "text/csv")},
        headers=viewer_headers,
    )
    assert viewer_upload.status_code == 403

    # 3. Pharmacist imports new medicines
    upload_res = await client.post(
        "/api/medicines/import-csv",
        files={"file": ("inventory.csv", io.BytesIO(csv_bytes), "text/csv")},
        headers=pharm_headers,
    )
    assert upload_res.status_code == 200
    data = upload_res.json()
    assert data["created"] == 2
    assert data["updated"] == 0
    assert data["total_processed"] == 2
    assert data["errors"] == []

    # Verify LowStock CSV Med triggered a low-stock alert
    alerts_res = await client.get("/api/alerts/", headers=pharm_headers)
    assert alerts_res.status_code == 200
    assert any("LowStock CSV Med" in a["message"] for a in alerts_res.json())

    # 4. Re-upload with case-insensitive name match increments stock and logs CSV Bulk Restock
    restock_csv = (
        "name,quantity,unit_price\n"
        "dolo 650mg,50,35.00\n"
    ).encode("utf-8")
    restock_res = await client.post(
        "/api/medicines/import-csv",
        files={"file": ("restock.csv", io.BytesIO(restock_csv), "text/csv")},
        headers=pharm_headers,
    )
    assert restock_res.status_code == 200
    rdata = restock_res.json()
    assert rdata["created"] == 0
    assert rdata["updated"] == 1

    meds_res = await client.get("/api/medicines/?search=Dolo", headers=pharm_headers)
    dolo = [m for m in meds_res.json() if m["name"] == "Dolo 650mg"][0]
    assert dolo["current_stock"] == 150
    assert dolo["unit_price"] == 35.0

    hist_res = await client.get(f"/api/stock/{dolo['id']}/history", headers=pharm_headers)
    assert hist_res.status_code == 200
    assert hist_res.json()[0]["change_reason"] == "CSV Bulk Restock"


@pytest.mark.asyncio
async def test_customers_orders_payments_and_analytics_overview(
    client: AsyncClient, pharm_headers: dict, admin_headers: dict
):
    # 1. Create a medicine priced in INR
    med_res = await client.post(
        "/api/medicines/",
        json={
            "name": "Pan-D Capsule POS Test",
            "generic_name": "Pantoprazole + Domperidone",
            "category": "Gastrointestinal",
            "department": "General Medicine",
            "unit": "capsules",
            "unit_price": 195.0,
            "min_threshold": 10,
            "initial_stock": 20,
        },
        headers=pharm_headers,
    )
    assert med_res.status_code == 201
    med_id = med_res.json()["id"]

    # 2. Create Indian customer
    cust_res = await client.post(
        "/api/customers/",
        json={
            "full_name": "Aarav Mehta",
            "email": "aarav.mehta@test.in",
            "phone": "+91-98201-55555",
            "address": "Andheri West, Mumbai 400053",
        },
        headers=pharm_headers,
    )
    assert cust_res.status_code == 201
    cust = cust_res.json()
    assert cust["customer_code"].startswith("#CUS")
    cust_id = cust["id"]

    # 3. Insufficient stock order must fail atomically with 400
    bad_order = await client.post(
        "/api/orders/",
        json={
            "customer_id": cust_id,
            "items": [{"medicine_id": med_id, "quantity": 99}],
            "payment_method": "UPI",
            "payment_status": "Paid",
            "order_status": "Completed",
        },
        headers=pharm_headers,
    )
    assert bad_order.status_code == 400
    assert "insufficient stock" in bad_order.json()["detail"].lower()

    # 4. Valid POS Order deducts stock, creates CustomerOrder + Payment + StockHistory
    order_res = await client.post(
        "/api/orders/",
        json={
            "customer_id": cust_id,
            "items": [{"medicine_id": med_id, "quantity": 4}],
            "payment_method": "UPI",
            "payment_status": "Paid",
            "order_status": "Completed",
        },
        headers=pharm_headers,
    )
    assert order_res.status_code == 201
    order = order_res.json()
    assert order["order_code"].startswith("#ORD")
    assert order["total_amount"] == 780.0
    assert order["payment_method"] == "UPI"

    # Confirm stock deducted from 20 -> 16
    stock_res = await client.get(f"/api/stock/{med_id}", headers=pharm_headers)
    assert stock_res.json()["quantity"] == 16

    # Confirm StockHistory entry
    hist_res = await client.get(f"/api/stock/{med_id}/history", headers=pharm_headers)
    assert hist_res.json()[0]["change_reason"] == "Customer Order Sale"

    # 5. List orders + KPI summary & PATCH status
    orders_list = await client.get("/api/orders/", headers=pharm_headers)
    assert orders_list.status_code == 200
    assert orders_list.json()["summary"]["total_orders"] >= 1

    patch_res = await client.patch(
        f"/api/orders/{order['id']}",
        json={"order_status": "In Progress", "payment_status": "Pending"},
        headers=pharm_headers,
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["order_status"] == "In Progress"
    assert patch_res.json()["payment_status"] == "Pending"

    # 6. Payments list + manual payment creation
    pay_list = await client.get("/api/payments/", headers=pharm_headers)
    assert pay_list.status_code == 200
    assert pay_list.json()["summary"]["total_transactions"] >= 1

    new_pay = await client.post(
        "/api/payments/",
        json={
            "order_id": order["id"],
            "amount": 780.0,
            "status": "Completed",
            "payment_method": "Credit Card",
        },
        headers=pharm_headers,
    )
    assert new_pay.status_code == 201
    assert new_pay.json()["transaction_code"].startswith("#TXN")

    # 7. Extended Analytics Overview
    ov_res = await client.get("/api/analytics/overview", headers=admin_headers)
    assert ov_res.status_code == 200
    ov = ov_res.json()
    assert ov["total_revenue"] >= 780.0
    assert len(ov["monthly_sales_series"]) == 12
    assert len(ov["orders_by_time_heatmap"]) == 7
    assert any(m["medicine_id"] == med_id for m in ov["top_selling_medicines"])

    # 8. Full Edit Order via PUT /api/orders/{order_id} reconciles stock delta (4 -> 6 => 16 -> 14) & recalculates payment
    edit_res = await client.put(
        f"/api/orders/{order['id']}",
        json={
            "doctor_name": "Dr. Vikram Kulkarni",
            "ward_department": "ICU",
            "items": [{"medicine_id": med_id, "quantity": 6}],
            "order_status": "Completed",
            "payment_status": "Paid",
            "payment_method": "Hospital Ward Billing",
        },
        headers=pharm_headers,
    )
    assert edit_res.status_code == 200
    edited = edit_res.json()
    assert edited["doctor_name"] == "Dr. Vikram Kulkarni"
    assert edited["ward_department"] == "ICU"
    assert edited["total_amount"] == 1170.0
    assert edited["payment_method"] == "Hospital Ward Billing"

    edited_stock = await client.get(f"/api/stock/{med_id}", headers=pharm_headers)
    assert edited_stock.json()["quantity"] == 14
    hist_after_edit = await client.get(f"/api/stock/{med_id}/history", headers=pharm_headers)
    assert hist_after_edit.json()[0]["change_reason"] == "Dispensing Order Edited"

    # 9. DELETE /api/orders/{order_id} restores StockLevel (14 -> 20) & removes order
    del_res = await client.delete(f"/api/orders/{order['id']}", headers=pharm_headers)
    assert del_res.status_code == 200
    restored_stock = await client.get(f"/api/stock/{med_id}", headers=pharm_headers)
    assert restored_stock.json()["quantity"] == 20
    hist_after_del = await client.get(f"/api/stock/{med_id}/history", headers=pharm_headers)
    assert hist_after_del.json()[0]["change_reason"] == "Dispensing Entry Deleted — Stock Restored"


@pytest.mark.asyncio
async def test_out_of_stock_auto_reorder_email_and_custom_qty_approval(
    client: AsyncClient, pharm_headers: dict
):
    # 1. Create a medicine with min_threshold=20 and initial_stock=5
    med_res = await client.post(
        "/api/medicines/",
        json={
            "name": "ZeroStock AutoReorder Test",
            "generic_name": "Meropenem",
            "category": "Antibiotics",
            "department": "ICU",
            "unit": "vials",
            "unit_price": 1150.0,
            "min_threshold": 20,
            "initial_stock": 5,
        },
        headers=pharm_headers,
    )
    assert med_res.status_code == 201
    med_id = med_res.json()["id"]

    cust_res = await client.post(
        "/api/customers/",
        json={"full_name": "Ward ICU Test", "patient_type": "Hospital Ward", "ward_department": "ICU"},
        headers=pharm_headers,
    )
    assert cust_res.status_code == 201
    cust_id = cust_res.json()["id"]

    # 2. Dispense all 5 units -> hits 0 stock, creates OUT OF STOCK alert, pending ReorderRequest (max(20*3, 50)=60), & fires SMTP email
    with patch("app.services.alert.send_alert_digest_email", return_value=True) as mock_email:
        disp_res = await client.post(
            "/api/orders/",
            json={
                "customer_id": cust_id,
                "items": [{"medicine_id": med_id, "quantity": 5}],
                "doctor_name": "Dr. Arjun Nair",
                "payment_method": "Hospital Ward Billing",
                "payment_status": "Paid",
                "order_status": "Completed",
            },
            headers=pharm_headers,
        )
        assert disp_res.status_code == 201
        mock_email.assert_called_once()

    alerts_res = await client.get("/api/alerts/", headers=pharm_headers)
    oos_alerts = [
        a for a in alerts_res.json()
        if a["medicine_id"] == med_id and "OUT OF STOCK" in a["message"]
    ]
    assert len(oos_alerts) == 1

    reorders_res = await client.get("/api/reorders/", headers=pharm_headers)
    med_reorders = [
        r for r in reorders_res.json()
        if r["medicine_id"] == med_id and r["status"] == "pending"
    ]
    assert len(med_reorders) == 1
    assert med_reorders[0]["requested_qty"] == 60

    # 3. Approve reorder with custom quantity_requested=95 via PATCH /api/reorders/{id}
    patch_reorder = await client.patch(
        f"/api/reorders/{med_reorders[0]['id']}",
        json={"status": "ordered", "quantity_requested": 95},
        headers=pharm_headers,
    )
    assert patch_reorder.status_code == 200
    assert patch_reorder.json()["status"] == "ordered"
    assert patch_reorder.json()["requested_qty"] == 95


@pytest.mark.asyncio
async def test_synthetic_csv_import_file(client: AsyncClient, pharm_headers: dict):
    csv_path = Path(__file__).resolve().parents[2] / "synthetic_medicines_import.csv"
    assert csv_path.exists()
    res = await client.post(
        "/api/medicines/import-csv",
        files={"file": ("synthetic_medicines_import.csv", csv_path.read_bytes(), "text/csv")},
        headers=pharm_headers,
    )
    assert res.status_code == 200
    payload = res.json()
    assert payload["total_processed"] == 25
    assert payload["errors"] == []


@pytest.mark.asyncio
async def test_user_profile_password_and_smtp_email_endpoint(
    client: AsyncClient, pharm_headers: dict, admin_headers: dict
):
    # 1. Update own profile
    prof_res = await client.put(
        "/api/users/me/profile",
        json={
            "full_name": "Updated Pharmacist Name",
            "phone": "+91-98111-99999",
            "address": "Indiranagar, Bengaluru",
            "email_notifications": True,
        },
        headers=pharm_headers,
    )
    assert prof_res.status_code == 200
    assert prof_res.json()["name"] == "Updated Pharmacist Name"
    assert prof_res.json()["phone"] == "+91-98111-99999"

    # 2. Wrong current password rejected
    bad_pw = await client.put(
        "/api/users/me/password",
        json={"current_password": "WrongPassword!", "new_password": "NewPass123!"},
        headers=pharm_headers,
    )
    assert bad_pw.status_code == 400

    # 3. Valid password change works and reverts cleanly
    ok_pw = await client.put(
        "/api/users/me/password",
        json={"current_password": "PharmPass123!", "new_password": "NewPharmPass123!"},
        headers=pharm_headers,
    )
    assert ok_pw.status_code == 200

    revert_pw = await client.put(
        "/api/users/me/password",
        json={"current_password": "NewPharmPass123!", "new_password": "PharmPass123!"},
        headers=pharm_headers,
    )
    assert revert_pw.status_code == 200

    # Revert pharmacist name so shared session tests remain deterministic
    revert_prof = await client.put(
        "/api/users/me/profile",
        json={"full_name": "Test Pharmacist"},
        headers=pharm_headers,
    )
    assert revert_prof.status_code == 200

    # 4. Admin test-email endpoint returns HTTP 400 when SMTP_PASSWORD is empty or placeholder
    with patch("app.services.email.settings.SMTP_PASSWORD", "replace_with_16_char_gmail_app_password"):
        email_res = await client.post("/api/alerts/test-email", headers=admin_headers)
        assert email_res.status_code == 400
        assert "Set your 16-character Gmail App Password in backend/.env" in email_res.json()["detail"]

    # Viewer/Pharmacist cannot trigger admin test-email
    pharm_email = await client.post("/api/alerts/test-email", headers=pharm_headers)
    assert pharm_email.status_code == 403

    # 5. Mocked smtplib.SMTP succeeds, strips spaces from App Password, and sends to your-email@gmail.com
    from unittest.mock import MagicMock
    mock_smtp_instance = MagicMock()
    mock_smtp_cm = MagicMock()
    mock_smtp_cm.__enter__.return_value = mock_smtp_instance
    mock_smtp_cm.__exit__.return_value = False

    with patch("app.services.email.settings.SMTP_HOST", "smtp.gmail.com"), \
         patch("app.services.email.settings.SMTP_USER", "your-email@gmail.com"), \
         patch("app.services.email.settings.SMTP_PASSWORD", "abcd efgh ijkl mnop"), \
         patch("app.services.email.settings.ALERT_RECIPIENT_EMAIL", "your-email@gmail.com"), \
         patch("app.services.email.smtplib.SMTP", return_value=mock_smtp_cm) as mock_smtp_cls:
        mocked_res = await client.post("/api/alerts/test-email", headers=admin_headers)
        assert mocked_res.status_code == 200
        assert mocked_res.json()["sent"] is True
        assert mocked_res.json()["recipients"] == ["your-email@gmail.com"]
        mock_smtp_cls.assert_called_once_with("smtp.gmail.com", 587, timeout=15)
        assert mock_smtp_instance.ehlo.call_count >= 1
        mock_smtp_instance.starttls.assert_called_once()
        mock_smtp_instance.login.assert_called_once_with("your-email@gmail.com", "abcdefghijklmnop")
        mock_smtp_instance.sendmail.assert_called_once()
        sent_to = mock_smtp_instance.sendmail.call_args[0][1]
        assert sent_to == ["your-email@gmail.com"]
        assert "admin@meditrack.com" not in sent_to
        assert "pharmacist@meditrack.com" not in sent_to


@pytest.mark.asyncio
async def test_low_stock_dispense_and_adjust_trigger_gmail_smtp(
    client: AsyncClient, pharm_headers: dict
):
    from unittest.mock import MagicMock

    med_res = await client.post(
        "/api/medicines/",
        json={
            "name": "Meropenem SMTP Alert Test",
            "generic_name": "Meropenem Trihydrate",
            "category": "Antibiotics",
            "department": "ICU",
            "unit": "vials",
            "unit_price": 1150.0,
            "min_threshold": 20,
            "initial_stock": 25,
            "initial_batch_number": "LOT-MERO-SMTP",
            "initial_expiry_date": "2027-09-30",
        },
        headers=pharm_headers,
    )
    assert med_res.status_code == 201
    med_id = med_res.json()["id"]

    cust_res = await client.post(
        "/api/customers/",
        json={"full_name": "ICU Ward 4", "patient_type": "Hospital Ward", "ward_department": "ICU"},
        headers=pharm_headers,
    )
    assert cust_res.status_code == 201
    cust_id = cust_res.json()["id"]

    mock_smtp_instance = MagicMock()
    mock_smtp_cm = MagicMock()
    mock_smtp_cm.__enter__.return_value = mock_smtp_instance
    mock_smtp_cm.__exit__.return_value = False

    with patch("app.services.email.settings.SMTP_ENABLED", True), \
         patch("app.services.email.settings.SMTP_HOST", "smtp.gmail.com"), \
         patch("app.services.email.settings.SMTP_USER", "your-email@gmail.com"), \
         patch("app.services.email.settings.SMTP_PASSWORD", "wxyz 1234 abcd 5678"), \
         patch("app.services.email.settings.ALERT_RECIPIENT_EMAIL", "your-email@gmail.com"), \
         patch("app.services.email.smtplib.SMTP", return_value=mock_smtp_cm):
        # 1. Dispense 10 units -> 15 remaining (below min_threshold 20) triggers low-stock SMTP email
        disp_res = await client.post(
            "/api/orders/",
            json={
                "customer_id": cust_id,
                "items": [{"medicine_id": med_id, "quantity": 10}],
                "doctor_name": "Dr. Kavya Rao",
                "payment_method": "Hospital Ward Billing",
                "payment_status": "Paid",
                "order_status": "Completed",
            },
            headers=pharm_headers,
        )
        assert disp_res.status_code == 201
        assert mock_smtp_instance.sendmail.call_count == 1
        import email as py_email
        parsed_msg = py_email.message_from_string(mock_smtp_instance.sendmail.call_args[0][2])
        decoded_parts = "\n".join(
            p.get_payload(decode=True).decode("utf-8")
            for p in parsed_msg.walk()
            if p.get_content_maintype() == "text"
        )
        assert "Meropenem SMTP Alert Test" in decoded_parts
        assert "Meropenem Trihydrate" in decoded_parts
        assert "LOT-MERO-SMTP" in decoded_parts
        assert mock_smtp_instance.sendmail.call_args[0][1] == ["your-email@gmail.com"]

        # 2. Manual stock adjust via POST /api/stock/adjust to 0 -> triggers Out-of-Stock SMTP email
        adj_res = await client.post(
            "/api/stock/adjust",
            json={
                "medicine_id": med_id,
                "new_quantity": 0,
                "change_reason": "Emergency use",
                "notes": "Ward emergency drawdown",
            },
            headers=pharm_headers,
        )
        assert adj_res.status_code == 200
        assert mock_smtp_instance.sendmail.call_count == 2
        assert mock_smtp_instance.sendmail.call_args[0][1] == ["your-email@gmail.com"]
        oos_msg = py_email.message_from_string(mock_smtp_instance.sendmail.call_args[0][2])
        oos_decoded = "\n".join(
            p.get_payload(decode=True).decode("utf-8")
            for p in oos_msg.walk()
            if p.get_content_maintype() == "text"
        )
        assert "OUT OF STOCK" in oos_decoded
        mock_smtp_instance.login.assert_called_with("your-email@gmail.com", "wxyz1234abcd5678")
