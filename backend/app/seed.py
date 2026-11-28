import uuid
from datetime import datetime, date, timedelta
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from .models.user import User
from .models.medicine import Medicine
from .models.stock import StockLevel, StockHistory
from .models.alert import Alert
from .models.reorder import ReorderRequest
from .models.expiry import ExpiryDate
from .services.auth import get_password_hash

MEDICINE_DATA = [
    # (name, generic_name, category, department, dosage, unit, supplier, supplier_contact, min_thresh, initial_stock, storage, desc)
    ("Amoxicillin Trihydrate", "Amoxicillin", "Antibiotics", "Pediatrics", "500", "capsules", "Pfizer Pharmaceuticals", "+1-800-879-3477", 40, 120, "Room Temp (20-25°C)", "Broad-spectrum beta-lactam antibiotic used to treat bacterial infections."),
    ("Ciprofloxacin HCl", "Ciprofloxacin", "Antibiotics", "Emergency", "500", "tablets", "Bayer Healthcare", "+1-888-842-2937", 30, 15, "Room Temp (15-30°C)", "Fluoroquinolone antibiotic for severe respiratory, urinary, and abdominal infections."),
    ("Vancomycin HCl", "Vancomycin", "Antibiotics", "ICU", "1", "vials", "Mylan Institutional", "+1-800-796-9526", 25, 8, "Refrigerate (2-8°C)", "Glycopeptide antibiotic reserved for serious Gram-positive MRSA infections."),
    ("Meropenem", "Meropenem", "Antibiotics", "ICU", "500", "vials", "AstraZeneca", "+1-800-236-9933", 30, 45, "Room Temp (20-25°C)", "Ultra-broad spectrum carbapenem antibiotic for severe multidrug resistant sepsis."),
    ("Azithromycin", "Azithromycin", "Antibiotics", "General Medicine", "250", "tablets", "Teva Pharma", "+1-888-838-2872", 50, 180, "Room Temp (20-25°C)", "Macrolide antibiotic treating community-acquired pneumonia and bacterial sinusitis."),
    ("Ceftriaxone Sodium", "Ceftriaxone", "Antibiotics", "Emergency", "1000", "vials", "Roche Laboratories", "+1-800-526-0189", 35, 12, "Protect from light (20-25°C)", "Third-generation cephalosporin for meningitis and acute inpatient infections."),
    ("Doxycycline Hyclate", "Doxycycline", "Antibiotics", "General Medicine", "100", "capsules", "Sun Pharma", "+1-800-406-7984", 25, 75, "Room Temp (15-30°C)", "Tetracycline class antimicrobial for atypical pneumonia, Lyme disease, and chlamydia."),
    ("Metronidazole", "Metronidazole", "Antibiotics", "Surgical", "500", "tablets", "Sandoz", "+1-800-525-8747", 30, 90, "Room Temp (15-25°C)", "Nitroimidazole antimicrobial targeting anaerobic bacteria and protozoal pathogens."),
    ("Piperacillin-Tazobactam", "Piperacillin/Tazobactam", "Antibiotics", "ICU", "4.5", "vials", "Wyeth Pharmaceuticals", "+1-800-993-8703", 20, 6, "Refrigerate reconstituted (2-8°C)", "Antipseudomonal penicillin combination for nosocomial ventilator pneumonia."),
    ("Levofloxacin", "Levofloxacin", "Antibiotics", "Cardiology", "500", "tablets", "Janssen Pharma", "+1-800-526-7736", 20, 60, "Room Temp (20-25°C)", "Third-generation fluoroquinolone for severe bacterial prostatitis and pneumonia."),

    ("Morphine Sulfate", "Morphine", "Analgesics", "ICU", "10", "ampoules", "Hospira", "+1-877-946-7747", 30, 9, "Controlled room temp (20-25°C)", "Opioid analgesic for severe acute surgical trauma and myocardial infarction pain."),
    ("Fentanyl Citrate", "Fentanyl", "Analgesics", "Surgical", "50", "mcg/ml ampoules", "Akorn Inc", "+1-800-932-5676", 25, 5, "Controlled room temp (20-25°C)", "Potent synthetic opioid narcotic for anesthesia maintenance and acute critical sedation."),
    ("Hydromorphone HCl", "Hydromorphone", "Analgesics", "Oncology", "2", "vials", "Hikma Pharmaceuticals", "+1-800-962-8364", 20, 18, "Controlled room temp (20-25°C)", "Potent semi-synthetic opioid for intractable breakthrough malignant pain."),
    ("Acetaminophen IV", "Paracetamol", "Analgesics", "Emergency", "1000", "vials", "Mallinckrodt", "+1-877-647-2239", 60, 140, "Room Temp (20-25°C)", "Non-opioid analgesic and antipyretic for moderate postoperative fever and pain."),
    ("Ketorolac Tromethamine", "Ketorolac", "Analgesics", "Emergency", "30", "ampoules", "Fresenius Kabi", "+1-888-386-1300", 40, 85, "Protect from light (15-30°C)", "Injectable NSAID for short-term management of moderate to severe acute postoperative pain."),
    ("Tramadol HCl", "Tramadol", "Analgesics", "Orthopedics", "50", "tablets", "Ortho-McNeil", "+1-800-682-6532", 35, 110, "Room Temp (20-25°C)", "Centrally acting synthetic analgesic binding mu-opioid receptors and reuptake inhibition."),
    ("Oxycodone HCl", "Oxycodone", "Analgesics", "Orthopedics", "10", "tablets", "Purdue Pharma", "+1-800-877-5666", 30, 22, "Controlled Substance Room Temp", "Opioid agonist for acute orthopedic trauma and post-arthroplasty recovery."),
    ("Ibuprofen Suspension", "Ibuprofen", "Analgesics", "Pediatrics", "100", "mg/5ml bottles", "Johnson & Johnson", "+1-800-526-3967", 50, 125, "Room Temp (20-25°C)", "Non-steroidal anti-inflammatory pediatric formulation for fever reduction."),

    ("Amiodarone HCl", "Amiodarone", "Cardiac", "Cardiology", "150", "ampoules", "Sanofi-Aventis", "+1-800-633-1610", 25, 7, "Room Temp (20-25°C)", "Class III antiarrhythmic agent for refractory ventricular fibrillation and tachycardia."),
    ("Atropine Sulfate", "Atropine", "Cardiac", "Emergency", "1", "ampoules", "Baxter Healthcare", "+1-888-229-0001", 30, 65, "Room Temp (20-25°C)", "Anticholinergic agent indicated for acute symptomatic hemodynamically unstable bradycardia."),
    ("Epinephrine 1:10000", "Epinephrine", "Cardiac", "Emergency", "1", "mg/10ml syringes", "Pfizer Injectables", "+1-800-879-3477", 50, 85, "Do not refrigerate (20-25°C)", "First-line catecholamine for cardiopulmonary resuscitation, cardiac arrest, and anaphylaxis."),
    ("Norepinephrine Bitartrate", "Norepinephrine", "Cardiac", "ICU", "4", "mg/4ml ampoules", "Hikma Injectables", "+1-800-962-8364", 35, 10, "Protect from light (20-25°C)", "Potent alpha-1 vasoconstrictor indicated for severe septic shock and refractory hypotension."),
    ("Nitroglycerin Sublingual", "Nitroglycerin", "Cardiac", "Cardiology", "0.4", "tablets", "Pfizer", "+1-800-879-3477", 40, 95, "Tight glass container (20-25°C)", "Direct vascular smooth muscle relaxant relieving acute angina pectoris episodes."),
    ("Metoprolol Tartrate", "Metoprolol", "Cardiac", "Cardiology", "50", "tablets", "Novartis", "+1-888-669-6682", 60, 210, "Room Temp (15-30°C)", "Selective beta-1 blocker reducing cardiac workload, hypertension, and tachyarrhythmias."),
    ("Dopamine HCl", "Dopamine", "Cardiac", "ICU", "400", "mg/5ml vials", "Hospira", "+1-877-946-7747", 20, 4, "Room Temp (20-25°C)", "Inotropic vasopressor correcting hemodynamic imbalances in cardiogenic shock states."),
    ("Lisinopril", "Lisinopril", "Cardiac", "General Medicine", "10", "tablets", "AstraZeneca", "+1-800-236-9933", 45, 175, "Protect from moisture (20-25°C)", "ACE inhibitor managing congestive heart failure and essential arterial hypertension."),
    ("Atorvastatin Calcium", "Atorvastatin", "Cardiac", "Cardiology", "40", "tablets", "Viatris", "+1-800-796-9526", 50, 240, "Room Temp (20-25°C)", "HMG-CoA reductase inhibitor reducing cardiovascular risk and hypercholesterolemia."),
    ("Furosemide Injection", "Furosemide", "Cardiac", "Cardiology", "40", "mg/4ml ampoules", "Sanofi", "+1-800-633-1610", 40, 115, "Protect from light (15-30°C)", "Loop diuretic mobilizing interstitial fluid in acute pulmonary edema and heart failure."),

    ("Heparin Sodium", "Heparin", "Anticoagulants", "ICU", "5000", "USP units/ml", "Baxter", "+1-888-229-0001", 35, 14, "Room Temp (20-25°C)", "Unfractionated parenteral anticoagulant preventing deep vein thrombosis and emboli."),
    ("Enoxaparin Sodium", "Enoxaparin", "Anticoagulants", "Surgical", "40", "mg/0.4ml syringes", "Sanofi", "+1-800-633-1610", 40, 28, "Do not freeze (15-25°C)", "Low molecular weight heparin for post-surgical venous thromboembolism prophylaxis."),
    ("Warfarin Sodium", "Warfarin", "Anticoagulants", "General Medicine", "5", "tablets", "Bristol Myers Squibb", "+1-800-332-2056", 30, 80, "Protect from light (20-25°C)", "Vitamin K antagonist for long-term stroke prevention in non-valvular atrial fibrillation."),
    ("Apixaban", "Apixaban", "Anticoagulants", "Cardiology", "5", "tablets", "Bristol Myers Squibb", "+1-800-332-2056", 40, 130, "Room Temp (20-25°C)", "Direct factor Xa oral anticoagulant for secondary pulmonary embolism prevention."),

    ("Propofol Injectable", "Propofol", "Sedatives", "Surgical", "10", "mg/ml vials", "Fresenius Kabi", "+1-888-386-1300", 30, 11, "Store at 4-22°C (Do not freeze)", "Short-acting intravenous hypnotic for general anesthesia induction and mechanical ventilation."),
    ("Midazolam HCl", "Midazolam", "Sedatives", "Emergency", "5", "mg/ml vials", "Hikma", "+1-800-962-8364", 30, 8, "Room Temp (20-25°C)", "Water-soluble benzodiazepine for procedural conscious sedation and status epilepticus."),
    ("Lorazepam", "Lorazepam", "Sedatives", "Neurology", "2", "mg/ml ampoules", "Pfizer", "+1-800-879-3477", 25, 20, "Refrigerate (2-8°C)", "Intermediate-acting benzodiazepine for acute psychiatric agitation and seizure cessation."),
    ("Dexmedetomidine", "Dexmedetomidine", "Sedatives", "ICU", "200", "mcg/2ml vials", "Hospira", "+1-877-946-7747", 15, 3, "Room Temp (20-25°C)", "Selective alpha-2 adrenergic agonist providing sedation without respiratory depression."),

    ("Albuterol Sulfate Inhalation", "Albuterol", "Bronchodilators", "Emergency", "2.5", "mg/3ml nebules", "Nephron Pharma", "+1-800-443-4313", 60, 190, "Store in foil pouch (2-25°C)", "Selective beta-2 adrenergic agonist relieving bronchospasm in acute asthma exacerbations."),
    ("Ipratropium Bromide", "Ipratropium", "Bronchodilators", "Emergency", "0.5", "mg/2.5ml nebules", "Boehringer Ingelheim", "+1-800-542-6257", 40, 110, "Protect from light (15-30°C)", "Anticholinergic bronchodilator synergistic with albuterol in severe COPD flares."),
    ("Budesonide Suspension", "Budesonide", "Bronchodilators", "Pediatrics", "0.5", "mg/2ml nebules", "AstraZeneca", "+1-800-236-9933", 30, 75, "Store upright (20-25°C)", "Inhaled corticosteroid reducing airway hyperresponsiveness in pediatric croup."),
    ("Methylprednisolone Sodium", "Methylprednisolone", "Bronchodilators", "ICU", "125", "vials", "Pharmacia & Upjohn", "+1-800-879-3477", 35, 16, "Room Temp (20-25°C)", "Parenteral corticosteroid indicated for refractory anaphylaxis and acute lung injury."),

    ("Insulin Regular Human", "Regular Insulin", "Endocrine", "ICU", "100", "units/ml vials", "Eli Lilly", "+1-800-545-5979", 40, 32, "Refrigerate (2-8°C, do not freeze)", "Short-acting human insulin for glycemic management in diabetic ketoacidosis."),
    ("Insulin Glargine", "Insulin Glargine", "Endocrine", "General Medicine", "100", "units/ml pens", "Sanofi", "+1-800-633-1610", 30, 60, "Refrigerate (2-8°C)", "Long-acting basal insulin analog maintaining continuous 24-hour glycemic control."),
    ("Dextrose 50% Injection", "Dextrose", "Endocrine", "Emergency", "25", "grams/50ml syringe", "B. Braun", "+1-800-227-2862", 30, 85, "Room Temp (20-25°C)", "Hypertonic solution indicated for rapid restoration of consciousness in severe hypoglycemia."),
    ("Levothyroxine Sodium", "Levothyroxine", "Endocrine", "General Medicine", "100", "mcg tablets", "AbbVie", "+1-800-222-6885", 50, 160, "Protect from moisture & light (20-25°C)", "Synthetic thyroid hormone replacing endogenous T4 in clinical hypothyroidism."),

    ("Cisplatin Injection", "Cisplatin", "Oncology", "Oncology", "50", "mg/50ml vials", "Bristol Myers Squibb", "+1-800-332-2056", 15, 4, "Store at 15-25°C, do not refrigerate", "Platinum cytotoxic chemotherapy for advanced testicular, ovarian, and lung carcinoma."),
    ("Paclitaxel", "Paclitaxel", "Oncology", "Oncology", "100", "mg/16.7ml vials", "Teva Parenteral", "+1-888-838-2872", 15, 2, "Store at 20-25°C, protect from light", "Antimicrotubule taxane indicated for refractory metastatic breast and ovarian neoplasms."),
    ("Doxorubicin HCl", "Doxorubicin", "Oncology", "Oncology", "50", "mg/25ml vials", "Pfizer", "+1-800-879-3477", 15, 6, "Refrigerate (2-8°C)", "Anthracycline antibiotic intercalating DNA in Hodgkin lymphoma and solid sarcomas."),
    ("Ondansetron HCl", "Ondansetron", "Oncology", "Oncology", "4", "mg/2ml ampoules", "GlaxoSmithKline", "+1-888-825-5249", 40, 130, "Protect from light (20-25°C)", "Selective 5-HT3 receptor antagonist suppressing chemotherapy-induced emesis."),

    ("Levetiracetam IV", "Levetiracetam", "Neurology", "Neurology", "500", "mg/5ml vials", "UCB Inc", "+1-844-599-2273", 25, 40, "Room Temp (15-30°C)", "Pyrrolidone antiepileptic drug for adjunctive therapy of partial onset seizures."),
    ("Mannitol 20%", "Mannitol", "Neurology", "Neurology", "100", "grams/500ml bag", "Baxter", "+1-888-229-0001", 20, 18, "Warm storage to prevent crystals (20-25°C)", "Osmotic diuretic lowering elevated intracranial pressure in acute cerebral edema.")
]

async def seed_initial_data(db: AsyncSession):
    # 1. Users
    user_res = await db.execute(select(User))
    existing_users = user_res.scalars().all()
    user_map = {u.email: u for u in existing_users}

    admin_user = user_map.get("admin@meditrack.com")
    if not admin_user:
        admin_user = User(
            id=str(uuid.uuid4()),
            name="Dr. Sarah Jenkins",
            email="admin@meditrack.com",
            password_hash=get_password_hash("Admin123!"),
            role="admin",
            department="Pharmacy Administration",
            is_active=True
        )
        db.add(admin_user)

    pharm_user = user_map.get("pharmacist@meditrack.com")
    if not pharm_user:
        pharm_user = User(
            id=str(uuid.uuid4()),
            name="Alex Mercer, RPh",
            email="pharmacist@meditrack.com",
            password_hash=get_password_hash("Pharm123!"),
            role="pharmacist",
            department="Central Pharmacy",
            is_active=True
        )
        db.add(pharm_user)

    viewer_user = user_map.get("viewer@meditrack.com")
    if not viewer_user:
        viewer_user = User(
            id=str(uuid.uuid4()),
            name="Elena Rostova",
            email="viewer@meditrack.com",
            password_hash=get_password_hash("Viewer123!"),
            role="viewer",
            department="Hospital Quality Oversight",
            is_active=True
        )
        db.add(viewer_user)

    await db.commit()
    await db.refresh(admin_user)
    await db.refresh(pharm_user)

    # 2. Check if medicines already seeded
    med_res = await db.execute(select(Medicine))
    if len(med_res.scalars().all()) >= 50:
        return

    today = date.today()

    for idx, item in enumerate(MEDICINE_DATA):
        (name, generic, cat, dept, dosage, unit, supp, supp_contact, thresh, stock_qty, storage, desc) = item
        
        # Check if already exists
        check_med = await db.execute(select(Medicine).where(Medicine.name == name))
        if check_med.scalar_one_or_none():
            continue

        med_id = str(uuid.uuid4())
        med = Medicine(
            id=med_id,
            name=name,
            generic_name=generic,
            category=cat,
            department=dept,
            dosage=dosage,
            unit=unit,
            supplier_name=supp,
            supplier_contact=supp_contact,
            min_threshold=thresh,
            description=desc,
            storage_req=storage,
            is_active=True,
            created_by=admin_user.id,
            created_at=datetime.utcnow() - timedelta(days=60 - idx)
        )
        db.add(med)

        # Stock level
        stock = StockLevel(
            id=str(uuid.uuid4()),
            medicine_id=med_id,
            quantity=stock_qty,
            updated_by=pharm_user.id,
            updated_at=datetime.utcnow() - timedelta(days=2)
        )
        db.add(stock)

        # Multi-user chronological stock history audit trail
        # Entry 1: Formulary initial intake by Admin (45 days ago)
        h1_qty = stock_qty + 40
        db.add(StockHistory(
            id=str(uuid.uuid4()),
            medicine_id=med_id,
            old_quantity=0,
            new_quantity=h1_qty,
            change_reason="Delivery received",
            changed_by=admin_user.id,
            changed_at=datetime.utcnow() - timedelta(days=45),
            notes="Initial hospital formulary procurement"
        ))

        # Entry 2: Ward dispensing outflow by Pharmacist (25 days ago, consumption: -20)
        h2_qty = stock_qty + 20
        db.add(StockHistory(
            id=str(uuid.uuid4()),
            medicine_id=med_id,
            old_quantity=h1_qty,
            new_quantity=h2_qty,
            change_reason="Stock count correction",
            changed_by=pharm_user.id,
            changed_at=datetime.utcnow() - timedelta(days=25),
            notes=f"Inpatient pharmacy ward batch dispensing to {dept}"
        ))

        # Entry 3: Urgent emergency consumption by Pharmacist (10 days ago, consumption: -15)
        h3_qty = max(0, stock_qty - 15)
        db.add(StockHistory(
            id=str(uuid.uuid4()),
            medicine_id=med_id,
            old_quantity=h2_qty,
            new_quantity=h3_qty,
            change_reason="Emergency use",
            changed_by=pharm_user.id,
            changed_at=datetime.utcnow() - timedelta(days=10),
            notes=f"Urgent clinical protocol administration in {dept}"
        ))

        # Entry 4: Restock replenishment by Admin/Pharmacist (2 days ago, final matches stock_qty)
        db.add(StockHistory(
            id=str(uuid.uuid4()),
            medicine_id=med_id,
            old_quantity=h3_qty,
            new_quantity=stock_qty,
            change_reason="Delivery received",
            changed_by=admin_user.id if idx % 2 == 0 else pharm_user.id,
            changed_at=datetime.utcnow() - timedelta(days=2),
            notes="Restock delivery verified & placed in formulary inventory"
        ))

        # Batch 1: Primary
        b1_days = 180 + (idx * 5)
        batch1 = ExpiryDate(
            id=str(uuid.uuid4()),
            medicine_id=med_id,
            batch_number=f"LOT-2026-{1000 + idx}",
            quantity=stock_qty,
            expiry_date=today + timedelta(days=b1_days),
            added_by=pharm_user.id,
            added_at=datetime.utcnow() - timedelta(days=10)
        )
        db.add(batch1)

        # Special seeds for realistic alerts:
        # Give a couple medicines near-expiry batches
        if idx in [1, 10]:  # Ciprofloxacin & Morphine: batch expiring in 5 days (CRITICAL alert)
            crit_batch = ExpiryDate(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                batch_number=f"EXP-URGENT-{idx}",
                quantity=4,
                expiry_date=today + timedelta(days=4),
                added_by=pharm_user.id,
                added_at=datetime.utcnow() - timedelta(days=20)
            )
            db.add(crit_batch)
            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                alert_type="expiring",
                severity="critical",
                message=f"CRITICAL: Batch EXP-URGENT-{idx} of {name} (4 {unit}) expires in 4 days ({today + timedelta(days=4)})!",
                triggered_at=datetime.utcnow() - timedelta(hours=8),
                is_active=True
            )
            db.add(alert)

        if idx in [8, 19]:  # Piperacillin & Atropine: batch expiring in 22 days (WARNING alert)
            warn_batch = ExpiryDate(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                batch_number=f"EXP-WARN-{idx}",
                quantity=10,
                expiry_date=today + timedelta(days=22),
                added_by=pharm_user.id,
                added_at=datetime.utcnow() - timedelta(days=15)
            )
            db.add(warn_batch)
            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                alert_type="expiring",
                severity="warning",
                message=f"WARNING: Batch EXP-WARN-{idx} of {name} (10 {unit}) expires on {today + timedelta(days=22)} (within 30 days).",
                triggered_at=datetime.utcnow() - timedelta(hours=14),
                is_active=True
            )
            db.add(alert)

        # Check stock-level alerts
        crit_thresh = thresh // 2
        if stock_qty <= crit_thresh:
            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                alert_type="low_stock",
                severity="critical",
                message=f"CRITICAL: Stock for {name} dropped to {stock_qty} {unit} (Critical limit: {crit_thresh})",
                triggered_at=datetime.utcnow() - timedelta(hours=6),
                is_active=True
            )
            db.add(alert)
            # Add pending reorder request
            reorder = ReorderRequest(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                requested_qty=max(50, thresh * 2),
                current_stock=stock_qty,
                status="pending",
                priority="critical",
                created_by=pharm_user.id,
                created_at=datetime.utcnow() - timedelta(hours=5),
                notes=f"Automated reorder triggered: stock ({stock_qty}) fell below threshold ({thresh})"
            )
            db.add(reorder)
        elif stock_qty <= thresh:
            alert = Alert(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                alert_type="low_stock",
                severity="warning",
                message=f"WARNING: Stock for {name} is low at {stock_qty} {unit} (Threshold: {thresh})",
                triggered_at=datetime.utcnow() - timedelta(hours=12),
                is_active=True
            )
            db.add(alert)
            reorder = ReorderRequest(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                requested_qty=max(50, thresh * 2),
                current_stock=stock_qty,
                status="ordered" if idx % 2 == 0 else "pending",
                priority="high",
                created_by=pharm_user.id,
                created_at=datetime.utcnow() - timedelta(days=1),
                ordered_at=datetime.utcnow() - timedelta(hours=18) if idx % 2 == 0 else None,
                expected_date=today + timedelta(days=3) if idx % 2 == 0 else None,
                notes=f"Restock replenishment for {dept}"
            )
            db.add(reorder)

    # Add a couple past received reorders for analytics average cycle times
    past_received = ReorderRequest(
        id=str(uuid.uuid4()),
        medicine_id=med_id,
        requested_qty=100,
        current_stock=20,
        status="received",
        priority="high",
        created_by=pharm_user.id,
        created_at=datetime.utcnow() - timedelta(days=7),
        ordered_at=datetime.utcnow() - timedelta(days=6),
        expected_date=today - timedelta(days=3),
        received_at=datetime.utcnow() - timedelta(days=3),
        notes="Standard delivery fulfilled on time"
    )
    db.add(past_received)

    await db.commit()
