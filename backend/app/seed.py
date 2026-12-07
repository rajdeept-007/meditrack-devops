import json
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
from .models.customer import Customer
from .models.order import CustomerOrder
from .models.payment import Payment
from .services.auth import get_password_hash

# 85 realistic Indian hospital formulary medicines distributed across all 8 clinical categories
MEDICINE_DATA = [
    # 1. Antibiotics (12 items)
    # (name, generic_name, category, department, dosage, unit, supplier, supplier_contact, min_thresh, initial_stock, storage, desc, unit_price_inr, schedule_type)
    ("Amoxicillin Trihydrate", "Amoxicillin", "Antibiotics", "Pediatrics", "500", "capsules", "Pfizer Pharmaceuticals", "+91-22-6693-2000", 40, 120, "Room Temp (20-25°C)", "Broad-spectrum beta-lactam antibiotic for respiratory & ENT infections.", 145.0, "Schedule H"),
    ("Ciprofloxacin HCl", "Ciprofloxacin", "Antibiotics", "Emergency", "500", "tablets", "Bayer Healthcare", "+91-22-2531-1234", 30, 15, "Room Temp (15-30°C)", "Fluoroquinolone antibiotic for severe urinary and abdominal infections.", 112.0, "Schedule H"),
    ("Vancomycin HCl", "Vancomycin", "Antibiotics", "ICU", "1", "vials", "Mylan Institutional", "+91-40-2318-8000", 25, 8, "Refrigerate (2-8°C)", "Glycopeptide antibiotic reserved for serious MRSA bloodstream infections.", 680.0, "Schedule H1"),
    ("Meropenem", "Meropenem", "Antibiotics", "ICU", "500", "vials", "AstraZeneca India", "+91-80-6774-8000", 30, 45, "Room Temp (20-25°C)", "Reserve carbapenem antibiotic for severe multidrug-resistant ICU sepsis.", 1150.0, "Schedule H1"),
    ("Azithromycin", "Azithromycin", "Antibiotics", "General Medicine", "500", "tablets", "Cipla Ltd", "+91-22-2482-6000", 50, 180, "Room Temp (20-25°C)", "Macrolide antibiotic for community-acquired pneumonia and bacterial sinusitis.", 119.0, "Schedule H1"),
    ("Ceftriaxone Sodium", "Ceftriaxone", "Antibiotics", "Emergency", "1000", "vials", "Roche Laboratories", "+91-22-6740-4000", 35, 12, "Protect from light (20-25°C)", "Third-generation cephalosporin for meningitis and acute emergency sepsis.", 210.0, "Schedule H1"),
    ("Doxycycline Hyclate", "Doxycycline", "Antibiotics", "General Medicine", "100", "capsules", "Sun Pharma", "+91-22-4324-4324", 25, 75, "Room Temp (15-30°C)", "Tetracycline antimicrobial for atypical pneumonia and rickettsial fevers.", 88.0, "Schedule H"),
    ("Metronidazole", "Metronidazole", "Antibiotics", "Surgical", "500", "tablets", "Sandoz India", "+91-22-2498-2000", 30, 90, "Room Temp (15-25°C)", "Nitroimidazole antimicrobial targeting anaerobic and protozoal pathogens.", 42.0, "Schedule H"),
    ("Piperacillin-Tazobactam", "Piperacillin + Tazobactam", "Antibiotics", "ICU", "4.5", "vials", "Wyeth Pharmaceuticals", "+91-22-6693-2100", 20, 6, "Refrigerate reconstituted (2-8°C)", "Antipseudomonal beta-lactam combination for ventilator-associated pneumonia.", 890.0, "Schedule H1"),
    ("Augmentin 625 Duo", "Amoxicillin + Clavulanic Acid", "Antibiotics", "General Medicine", "625", "tablets", "GlaxoSmithKline India", "+91-22-2495-9595", 45, 150, "Room Temp (20-25°C)", "Potentiated penicillin combination overcoming beta-lactamase resistance.", 225.0, "Schedule H1"),
    ("Linezolid IV 600mg", "Linezolid", "Antibiotics", "ICU", "600", "infusion bags", "Cipla Ltd", "+91-22-2482-6000", 20, 42, "Protect from light (20-25°C)", "Oxazolidinone antimicrobial active against vancomycin-resistant Enterococci.", 740.0, "Schedule H1"),

    # 2. Pain Relievers (11 items)
    ("Morphine Sulfate", "Morphine", "Pain Relievers", "ICU", "10", "ampoules", "Hospira Healthcare", "+91-44-4292-3000", 30, 9, "Controlled room temp (20-25°C)", "Opioid analgesic for severe post-surgical trauma and acute myocardial pain.", 320.0, "Narcotic"),
    ("Fentanyl Citrate", "Fentanyl", "Pain Relievers", "Surgical", "50", "mcg/ml ampoules", "Verge Pharma", "+91-22-2847-5676", 25, 5, "Controlled room temp (20-25°C)", "Potent opioid analgesic for operation theatre anesthesia and critical care sedation.", 410.0, "Narcotic"),
    ("Hydromorphone HCl", "Hydromorphone", "Pain Relievers", "ICU", "2", "vials", "Hikma Pharmaceuticals", "+91-22-4092-8364", 20, 18, "Controlled room temp (20-25°C)", "Semi-synthetic opioid agonist for intractable acute perioperative pain.", 540.0, "Narcotic"),
    ("Acetaminophen IV", "Paracetamol", "Pain Relievers", "Emergency", "1000", "vials", "Micro Labs Ltd", "+91-80-2237-0451", 60, 140, "Room Temp (20-25°C)", "Intravenous antipyretic and analgesic for postoperative fever and acute pain.", 165.0, "OTC"),
    ("Ketorolac Tromethamine", "Ketorolac", "Pain Relievers", "Emergency", "30", "ampoules", "Fresenius Kabi India", "+91-20-6654-1300", 40, 85, "Protect from light (15-30°C)", "Injectable NSAID for short-term management of severe postoperative pain.", 74.0, "Schedule H"),
    ("Tramadol HCl", "Tramadol", "Pain Relievers", "Orthopedics", "50", "tablets", "Zydus Lifesciences", "+91-79-4804-0000", 35, 110, "Room Temp (20-25°C)", "Centrally acting analgesic for moderate-to-severe musculoskeletal trauma pain.", 96.0, "Schedule H1"),
    ("Oxycodone HCl", "Oxycodone", "Pain Relievers", "Orthopedics", "10", "tablets", "Dr. Reddy's Labs", "+91-40-4900-2900", 30, 22, "Controlled room temp (20-25°C)", "Controlled opioid agonist for acute arthroplasty and orthopedic trauma pain.", 460.0, "Narcotic"),
    ("Ibuprofen Suspension", "Ibuprofen", "Pain Relievers", "Pediatrics", "100", "mg/5ml bottles", "Johnson & Johnson India", "+91-22-6664-6400", 50, 125, "Room Temp (20-25°C)", "Pediatric NSAID suspension for fever reduction and inflammatory discomfort.", 58.0, "OTC"),
    ("Dolo 650mg", "Paracetamol", "Pain Relievers", "General Medicine", "650", "tablets", "Micro Labs Ltd", "+91-80-2237-0451", 80, 320, "Room Temp (15-30°C)", "High-turn oral antipyretic and analgesic across OPD and inpatient wards.", 34.0, "OTC"),
    ("Diclofenac Aqua 75mg", "Diclofenac Sodium", "Pain Relievers", "Orthopedics", "75", "ampoules", "Novartis India", "+91-22-2498-8888", 40, 145, "Room Temp (20-25°C)", "Painless aqueous IM injection for renal colic and orthopedic trauma.", 62.0, "Schedule H"),
    ("Etoricoxib 90mg", "Etoricoxib", "Pain Relievers", "Orthopedics", "90", "tablets", "Sun Pharma", "+91-22-4324-4324", 35, 115, "Room Temp (20-25°C)", "Selective COX-2 inhibitor for rheumatoid arthritis and post-op inflammation.", 148.0, "Schedule H"),

    # 3. Vitamins & Supplements (10 items)
    ("Shelcal 500mg", "Calcium + Vitamin D3", "Vitamins & Supplements", "Orthopedics", "500", "tablets", "Torrent Pharma", "+91-79-2659-9000", 60, 240, "Room Temp (20-25°C)", "Elemental calcium with cholecalciferol for bone mineralization and fracture care.", 138.0, "OTC"),
    ("Neurobion Forte", "Vitamin B1 + B6 + B12", "Vitamins & Supplements", "Neurology", "100", "tablets", "Procter & Gamble Health", "+91-22-2826-6000", 70, 290, "Room Temp (20-25°C)", "Neurotropic B-complex supplement supporting peripheral nerve regeneration.", 44.0, "OTC"),
    ("Limcee Chewable 500mg", "Ascorbic Acid (Vitamin C)", "Vitamins & Supplements", "General Medicine", "500", "tablets", "Abbott India", "+91-22-3816-2000", 80, 310, "Protect from moisture (15-25°C)", "Antioxidant vitamin C supplement aiding collagen repair and iron absorption.", 28.0, "OTC"),
    ("Supradyn Daily Multivitamin", "Multivitamins + Trace Minerals", "Vitamins & Supplements", "General Medicine", "15", "strips", "Bayer Healthcare", "+91-22-2531-1234", 50, 165, "Room Temp (20-25°C)", "Balanced multivitamin micronutrient complex for inpatient convalescence.", 64.0, "OTC"),
    ("Becosules Capsules", "Vitamin B Complex + Vit C", "Vitamins & Supplements", "General Medicine", "20", "capsules", "Pfizer India", "+91-22-6693-2000", 60, 210, "Room Temp (20-25°C)", "Essential B-complex formulation used alongside broad-spectrum antibiotic courses.", 52.0, "OTC"),
    ("Evion 400mg", "Tocopheryl Acetate (Vit E)", "Vitamins & Supplements", "General Medicine", "400", "capsules", "Procter & Gamble Health", "+91-22-2826-6000", 40, 140, "Room Temp (20-25°C)", "Fat-soluble antioxidant capsule for neuromuscular and dermatological care.", 84.0, "OTC"),
    ("Uprise-D3 60K IU", "Cholecalciferol (Vitamin D3)", "Vitamins & Supplements", "Endocrinology", "60000", "softgels", "Alkem Laboratories", "+91-22-3982-9999", 35, 110, "Protect from light (20-25°C)", "High-potency weekly cholecalciferol correction for severe Vitamin D deficiency.", 165.0, "OTC"),
    ("Dexorange Syrup 200ml", "Ferric Ammonium Citrate + B12 + Folic Acid", "Vitamins & Supplements", "Pediatrics", "200", "bottles", "Franco-Indian Pharma", "+91-22-2493-4026", 35, 95, "Room Temp (15-30°C)", "Hematinic tonic correcting nutritional iron-deficiency and megaloblastic anemia.", 172.0, "OTC"),
    ("Orofer XT Total", "Ferrous Ascorbate + Folic Acid + Zinc", "Vitamins & Supplements", "General Medicine", "100", "tablets", "Emcure Pharmaceuticals", "+91-20-2712-0084", 40, 130, "Room Temp (20-25°C)", "Prenatal and surgical blood-loss hematinic supplement with high bioavailability.", 196.0, "OTC"),
    ("Methylcobalamin IV 1500mcg", "Mecobalamin", "Vitamins & Supplements", "Neurology", "1500", "ampoules", "Eisai Pharmaceuticals", "+91-22-6640-7700", 25, 18, "Protect from light (20-25°C)", "Injectable active coenzyme B12 for diabetic and critical care neuropathies.", 215.0, "Schedule H"),

    # 4. Antiviral Drugs (10 items)
    ("Remdesivir 100mg IV", "Remdesivir", "Antiviral Drugs", "ICU", "100", "vials", "Hetero Healthcare", "+91-40-2370-4923", 20, 38, "Refrigerate diluent (2-8°C)", "Broad-spectrum viral RNA polymerase inhibitor for severe viral pneumonia.", 1850.0, "Schedule H1"),
    ("Oseltamivir Phosphate 75mg", "Oseltamivir", "Antiviral Drugs", "Emergency", "75", "capsules", "Cipla Ltd", "+91-22-2482-6000", 30, 88, "Room Temp (20-25°C)", "Neuraminidase inhibitor indicated for H1N1 and seasonal Influenza A/B outbreaks.", 480.0, "Schedule H1"),
    ("Acyclovir IV 500mg", "Acyclovir Sodium", "Antiviral Drugs", "Neurology", "500", "vials", "GlaxoSmithKline India", "+91-22-2495-9595", 20, 44, "Room Temp (20-25°C)", "Intravenous nucleoside analog for herpes simplex encephalitis and severe zoster.", 395.0, "Schedule H"),
    ("Valacyclovir 1000mg", "Valacyclovir", "Antiviral Drugs", "General Medicine", "1000", "tablets", "Cipla Ltd", "+91-22-2482-6000", 25, 76, "Room Temp (15-30°C)", "Oral prodrug of acyclovir for herpes zoster ophthalmicus and suppression.", 340.0, "Schedule H"),
    ("Molnupiravir 200mg", "Molnupiravir", "Antiviral Drugs", "General Medicine", "200", "capsules", "Sun Pharma", "+91-22-4324-4324", 20, 52, "Room Temp (20-25°C)", "Oral mutagenic ribonucleoside analog for early mild-to-moderate viral infection.", 760.0, "Schedule H1"),
    ("Entecavir 0.5mg", "Entecavir", "Antiviral Drugs", "General Medicine", "0.5", "tablets", "Natco Pharma", "+91-40-2371-0001", 25, 64, "Room Temp (20-25°C)", "Guanosine nucleoside analog for chronic Hepatitis B suppression.", 620.0, "Schedule H"),
    ("Tenofovir Alafenamide 25mg", "Tenofovir AF", "Antiviral Drugs", "General Medicine", "25", "tablets", "Hetero Healthcare", "+91-40-2370-4923", 20, 55, "Room Temp (20-25°C)", "Nucleotide reverse transcriptase inhibitor with favorable renal safety profile.", 890.0, "Schedule H"),
    ("Sofosbuvir-Velpatasvir", "Sofosbuvir + Velpatasvir", "Antiviral Drugs", "General Medicine", "400", "tablets", "Zydus Lifesciences", "+91-79-4804-0000", 15, 22, "Room Temp (15-30°C)", "Pan-genotypic direct-acting antiviral regimen for chronic Hepatitis C therapy.", 1680.0, "Schedule H1"),
    ("Ganciclovir IV 500mg", "Ganciclovir", "Antiviral Drugs", "ICU", "500", "vials", "Roche Laboratories", "+91-22-6740-4000", 15, 11, "Room Temp (20-25°C)", "Antiviral indicated for cytomegalovirus retinitis and transplant prophylaxis.", 1120.0, "Schedule H1"),
    ("Favipiravir 400mg", "Favipiravir", "Antiviral Drugs", "Emergency", "400", "tablets", "Glenmark Pharmaceuticals", "+91-22-4018-9999", 25, 60, "Room Temp (20-25°C)", "Viral RNA-dependent RNA polymerase inhibitor for emergency viral fever protocols.", 540.0, "Schedule H"),

    # 5. Diabetes Care (11 items)
    ("Insulin Regular Human", "Regular Insulin", "Diabetes Care", "ICU", "100", "units/ml vials", "Biocon Biologics", "+91-80-2808-2808", 40, 32, "Refrigerate (2-8°C, do not freeze)", "Short-acting soluble human insulin for ICU diabetic ketoacidosis infusions.", 380.0, "Schedule H"),
    ("Insulin Glargine", "Insulin Glargine", "Diabetes Care", "General Medicine", "100", "units/ml pens", "Sanofi India", "+91-22-2803-2000", 30, 60, "Refrigerate (2-8°C)", "Long-acting basal insulin analog delivering smooth 24-hour glycemic stability.", 795.0, "Schedule H"),
    ("Dextrose 50% Injection", "Dextrose", "Diabetes Care", "Emergency", "25", "grams/50ml syringe", "B. Braun India", "+91-22-6668-2862", 30, 85, "Room Temp (20-25°C)", "Hypertonic dextrose bolus for rapid reversal of severe insulin hypoglycemia.", 95.0, "OTC"),
    ("Metformin SR 500mg", "Metformin HCl", "Diabetes Care", "Endocrinology", "500", "tablets", "USV Pvt Ltd", "+91-22-2481-8200", 90, 340, "Room Temp (20-25°C)", "First-line sustained-release biguanide reducing hepatic gluconeogenesis.", 48.0, "Schedule H"),
    ("Glimepiride 2mg", "Glimepiride", "Diabetes Care", "Endocrinology", "2", "tablets", "Sanofi India", "+91-22-2803-2000", 60, 215, "Room Temp (20-25°C)", "Third-generation sulfonylurea stimulating physiological prandial insulin release.", 112.0, "Schedule H"),
    ("Sitagliptin 100mg", "Sitagliptin Phosphate", "Diabetes Care", "Endocrinology", "100", "tablets", "MSD India", "+91-22-6789-8000", 40, 125, "Room Temp (15-30°C)", "Selective DPP-4 inhibitor enhancing incretin-mediated glycemic control.", 440.0, "Schedule H"),
    ("Empagliflozin 10mg", "Empagliflozin", "Diabetes Care", "Cardiology", "10", "tablets", "Boehringer Ingelheim India", "+91-22-6159-6257", 35, 110, "Room Temp (20-25°C)", "SGLT2 inhibitor providing proven cardiorenal protection alongside HbA1c drop.", 590.0, "Schedule H"),
    ("Dapagliflozin 10mg", "Dapagliflozin", "Diabetes Care", "Endocrinology", "10", "tablets", "AstraZeneca India", "+91-80-6774-8000", 40, 140, "Room Temp (20-25°C)", "Oral SGLT2 inhibitor indicated in Type 2 diabetes and heart failure.", 320.0, "Schedule H"),
    ("Insulin Aspart FlexPen", "Insulin Aspart", "Diabetes Care", "Endocrinology", "100", "units/ml pens", "Novo Nordisk India", "+91-80-4030-3200", 25, 48, "Refrigerate (2-8°C)", "Rapid-acting mealtime insulin analog with 10-minute onset.", 860.0, "Schedule H"),
    ("Vildagliptin + Metformin", "Vildagliptin 50mg + Metformin 500mg", "Diabetes Care", "Endocrinology", "550", "tablets", "Novartis India", "+91-22-2498-8888", 50, 180, "Room Temp (20-25°C)", "Dual fixed-dose combination minimizing postprandial glucose excursions.", 285.0, "Schedule H"),
    ("Pioglitazone 15mg", "Pioglitazone HCl", "Diabetes Care", "Endocrinology", "15", "tablets", "Lupin Ltd", "+91-22-6640-2323", 30, 92, "Room Temp (20-25°C)", "Thiazolidinedione insulin sensitizer targeting peripheral insulin resistance.", 78.0, "Schedule H"),

    # 6. Cardiovascular (12 items)
    ("Amiodarone HCl", "Amiodarone", "Cardiovascular", "Cardiology", "150", "ampoules", "Sanofi India", "+91-22-2803-2000", 25, 7, "Room Temp (20-25°C)", "Class III antiarrhythmic for shock-refractory ventricular tachycardia.", 240.0, "Schedule H"),
    ("Atropine Sulfate", "Atropine", "Cardiovascular", "Emergency", "1", "ampoules", "Baxter India", "+91-124-418-5000", 30, 65, "Room Temp (20-25°C)", "Anticholinergic agent restoring heart rate in symptomatic acute bradycardia.", 45.0, "Schedule H"),
    ("Epinephrine 1:10000", "Epinephrine", "Cardiovascular", "Emergency", "1", "mg/10ml syringes", "Pfizer Injectables", "+91-22-6693-2000", 50, 85, "Do not refrigerate (20-25°C)", "First-line ACLS resuscitation vasopressor and anaphylaxis autoinjector.", 180.0, "Schedule H"),
    ("Norepinephrine Bitartrate", "Norepinephrine", "Cardiovascular", "ICU", "4", "mg/4ml ampoules", "Alkem Laboratories", "+91-22-3982-9999", 35, 10, "Protect from light (20-25°C)", "Potent alpha-1 vasopressor maintaining MAP during septic shock.", 295.0, "Schedule H"),
    ("Nitroglycerin Sublingual", "Nitroglycerin", "Cardiovascular", "Cardiology", "0.4", "tablets", "USV Pvt Ltd", "+91-22-2481-8200", 40, 95, "Tight glass container (20-25°C)", "Rapid vasodilator aborting acute anginal ischemia episodes.", 128.0, "Schedule H"),
    ("Metoprolol Tartrate", "Metoprolol", "Cardiovascular", "Cardiology", "50", "tablets", "Novartis India", "+91-22-2498-8888", 60, 210, "Room Temp (15-30°C)", "Cardioselective beta-1 blocker for hypertension and post-MI protection.", 110.0, "Schedule H"),
    ("Dopamine HCl", "Dopamine", "Cardiovascular", "ICU", "400", "mg/5ml vials", "Neon Laboratories", "+91-22-2687-7747", 20, 4, "Room Temp (20-25°C)", "Inotropic vasopressor supporting cardiac output in cardiogenic shock.", 155.0, "Schedule H"),
    ("Atorvastatin Calcium", "Atorvastatin", "Cardiovascular", "Cardiology", "40", "tablets", "Lupin Ltd", "+91-22-6640-2323", 50, 240, "Room Temp (20-25°C)", "High-intensity statin stabilizing atherosclerotic plaques post-ACS.", 198.0, "Schedule H"),
    ("Heparin Sodium", "Heparin", "Cardiovascular", "ICU", "5000", "USP units/ml", "Baxter India", "+91-124-418-5000", 35, 14, "Room Temp (20-25°C)", "Parenteral unfractionated anticoagulant preventing ICU catheter thrombosis.", 340.0, "Schedule H"),
    ("Enoxaparin Sodium", "Enoxaparin", "Cardiovascular", "Surgical", "40", "mg/0.4ml syringes", "Sanofi India", "+91-22-2803-2000", 40, 28, "Do not freeze (15-25°C)", "Low molecular weight heparin for post-surgical DVT and ACS prophylaxis.", 520.0, "Schedule H"),
    ("Apixaban", "Apixaban", "Cardiovascular", "Cardiology", "5", "tablets", "Torrent Pharma", "+91-79-2659-9000", 40, 130, "Room Temp (20-25°C)", "Oral Factor Xa inhibitor preventing stroke in non-valvular atrial fibrillation.", 640.0, "Schedule H"),
    ("Ticagrelor 90mg", "Ticagrelor", "Cardiovascular", "Cardiology", "90", "tablets", "AstraZeneca India", "+91-80-6774-8000", 35, 96, "Room Temp (20-25°C)", "Reversible P2Y12 platelet inhibitor for post-stent dual antiplatelet therapy.", 880.0, "Schedule H1"),

    # 7. Allergy Medication (10 items)
    ("Cetirizine HCl 10mg", "Cetirizine", "Allergy Medication", "General Medicine", "10", "tablets", "Dr. Reddy's Labs", "+91-40-4900-2900", 80, 260, "Room Temp (20-25°C)", "Non-sedating second-generation H1 antihistamine for allergic rhinitis & urticaria.", 38.0, "OTC"),
    ("Fexofenadine 180mg", "Fexofenadine HCl", "Allergy Medication", "General Medicine", "180", "tablets", "Sanofi India", "+91-22-2803-2000", 50, 170, "Room Temp (20-25°C)", "Non-drowsy daytime antihistamine for chronic idiopathic urticaria.", 195.0, "Schedule H"),
    ("Levocetirizine 5mg", "Levocetirizine", "Allergy Medication", "General Medicine", "5", "tablets", "UCB India", "+91-22-6640-7800", 60, 195, "Room Temp (20-25°C)", "Active R-enantiomer antihistamine relieving perennial allergic rhinitis.", 76.0, "Schedule H"),
    ("Chlorpheniramine Maleate IV", "Chlorpheniramine", "Allergy Medication", "Emergency", "10", "ampoules", "GSK India", "+91-22-2495-9595", 30, 82, "Protect from light (20-25°C)", "Parenteral H1 blocker adjunctive to epinephrine in drug hypersensitivity reactions.", 42.0, "Schedule H"),
    ("Hydrocortisone Sodium IV 100mg", "Hydrocortisone", "Allergy Medication", "Emergency", "100", "vials", "Pfizer India", "+91-22-6693-2000", 40, 118, "Room Temp (20-25°C)", "Rapid-onset parenteral glucocorticoid for severe allergic angioedema.", 92.0, "Schedule H"),
    ("Promethazine Injection 25mg", "Promethazine HCl", "Allergy Medication", "Emergency", "25", "ampoules", "Sanofi India", "+91-22-2803-2000", 25, 64, "Protect from light (20-25°C)", "First-generation antihistamine treating acute anaphylactoid pruritus & vertigo.", 54.0, "Schedule H"),
    ("Bilastine 20mg", "Bilastine", "Allergy Medication", "General Medicine", "20", "tablets", "Menarini India", "+91-22-6640-9100", 35, 110, "Room Temp (20-25°C)", "Zero-sedation peripheral H1 receptor inverse agonist for seasonal allergy.", 168.0, "Schedule H"),
    ("Fluticasone Furoate Nasal Spray", "Fluticasone Furoate", "Allergy Medication", "Pediatrics", "27.5", "mcg sprays", "GSK India", "+91-22-2495-9595", 25, 74, "Store upright below 30°C", "Intranasal steroid mist relieving mucosal congestion and ocular pruritus.", 385.0, "Schedule H"),
    ("Loratadine 10mg", "Loratadine", "Allergy Medication", "Pediatrics", "10", "tablets", "MSD India", "+91-22-6789-8000", 40, 132, "Room Temp (20-25°C)", "24-hour piperidine antihistamine for mild atopic skin and nasal allergies.", 88.0, "OTC"),
    ("Desloratadine 5mg", "Desloratadine", "Allergy Medication", "General Medicine", "5", "tablets", "Sun Pharma", "+91-22-4324-4324", 30, 96, "Room Temp (20-25°C)", "Long-acting active metabolite of loratadine for chronic hives management.", 114.0, "Schedule H"),

    # 8. Respiratory Medicines (10 items)
    ("Albuterol Sulfate Inhalation", "Salbutamol", "Respiratory Medicines", "Emergency", "2.5", "mg/3ml nebules", "Cipla Ltd", "+91-22-2482-6000", 60, 190, "Store in foil pouch (2-25°C)", "Short-acting beta-2 agonist nebulizer solution for acute bronchospasm.", 65.0, "OTC"),
    ("Ipratropium Bromide", "Ipratropium", "Respiratory Medicines", "Emergency", "0.5", "mg/2.5ml nebules", "Boehringer Ingelheim India", "+91-22-6159-6257", 40, 110, "Protect from light (15-30°C)", "Anticholinergic bronchodilator synergistic with salbutamol in severe COPD.", 78.0, "OTC"),
    ("Budesonide Suspension", "Budesonide", "Respiratory Medicines", "Pediatrics", "0.5", "mg/2ml nebules", "AstraZeneca India", "+91-80-6774-8000", 30, 75, "Store upright (20-25°C)", "Inhaled corticosteroid respules calming pediatric airway inflammation & croup.", 130.0, "Schedule H"),
    ("Methylprednisolone Sodium", "Methylprednisolone", "Respiratory Medicines", "ICU", "125", "vials", "Pfizer India", "+91-22-6693-2000", 35, 16, "Room Temp (20-25°C)", "Parenteral corticosteroid for acute severe asthma and ARDS cytokine storm.", 245.0, "Schedule H"),
    ("Montelukast + Levocetirizine", "Montelukast 10mg + Levocetirizine 5mg", "Respiratory Medicines", "General Medicine", "15", "tablets", "Cipla Ltd", "+91-22-2482-6000", 60, 210, "Protect from moisture (20-25°C)", "Leukotriene receptor antagonist dual therapy preventing nocturnal asthma.", 186.0, "Schedule H"),
    ("Formoterol + Budesonide Inhaler", "Formoterol 6mcg + Budesonide 200mcg", "Respiratory Medicines", "General Medicine", "120", "MDI canisters", "AstraZeneca India", "+91-80-6774-8000", 30, 82, "Pressurized canister (<30°C)", "Maintenance and reliever SMART inhaler for moderate-to-severe persistent asthma.", 420.0, "Schedule H"),
    ("Tiotropium HandiHaler 18mcg", "Tiotropium Bromide", "Respiratory Medicines", "General Medicine", "18", "rotacaps", "Cipla Ltd", "+91-22-2482-6000", 25, 68, "Store in dry blister (<25°C)", "24-hour LAMA bronchodilator reducing COPD hospitalizations.", 310.0, "Schedule H"),
    ("Acetylcysteine IV 200mg/ml", "N-Acetylcysteine", "Respiratory Medicines", "ICU", "5", "ampoules", "Samarth Life Sciences", "+91-22-2857-8888", 25, 46, "Room Temp (20-25°C)", "Mucolytic ICU agent and life-saving antidote for paracetamol hepatotoxicity.", 260.0, "Schedule H"),
    ("Doxofylline 400mg", "Doxofylline", "Respiratory Medicines", "General Medicine", "400", "tablets", "Lupin Ltd", "+91-22-6640-2323", 40, 128, "Room Temp (20-25°C)", "Methylxanthine bronchodilator with wider cardiac therapeutic window.", 118.0, "Schedule H"),
    ("Aminophylline IV 250mg", "Aminophylline", "Respiratory Medicines", "Emergency", "250", "ampoules", "Neon Laboratories", "+91-22-2687-7747", 25, 58, "Room Temp (20-25°C)", "Parenteral bronchodilator for status asthmaticus refractory to nebulizers.", 48.0, "Schedule H"),
]

INDIAN_CUSTOMERS = [
    # (code, uhid, patient_type, ward_department, full_name, email, phone, address)
    ("#CUS001", "UHID-4001", "OPD Patient", "Cardiology OPD", "Aarav Sharma", "aarav.sharma@example.com", "+91-98201-44310", "402 Sea Breeze Apt, Bandra West, Mumbai, Maharashtra 400050"),
    ("#CUS002", "UHID-4002", "OPD Patient", "Endocrinology OPD", "Priya Patel", "priya.patel@example.com", "+91-98250-77821", "14 Navrangpura Society, Ahmedabad, Gujarat 380009"),
    ("#CUS003", "UHID-4003", "OPD Patient", "Orthopedics OPD", "Rohan Kulkarni", "rohan.kulkarni@example.com", "+91-98901-33219", "28 Kothrud Enclave, Pune, Maharashtra 411038"),
    ("#CUS004", "UHID-4004", "OPD Patient", "General OPD", "Ananya Nair", "ananya.nair@example.com", "+91-94471-88902", "7B Panampilly Nagar, Kochi, Kerala 682036"),
    ("#CUS005", "UHID-4005", "OPD Patient", "Neurology OPD", "Vikram Deshmukh", "vikram.deshmukh@example.com", "+91-98220-55109", "91 Civil Lines, Nagpur, Maharashtra 440001"),
    ("#CUS006", "UHID-4006", "OPD Patient", "Cardiology OPD", "Sneha Iyer", "sneha.iyer@example.com", "+91-98401-61234", "19 Besant Nagar, Adyar, Chennai, Tamil Nadu 600090"),
    ("#CUS007", "UHID-4007", "OPD Patient", "Pediatrics OPD", "Siddharth Verma", "siddharth.verma@example.com", "+91-98111-29485", "B-42 Greater Kailash I, New Delhi 110048"),
    ("#CUS008", "UHID-4008", "OPD Patient", "General OPD", "Kavya Reddy", "kavya.reddy@example.com", "+91-98490-71520", "Road No. 12, Banjara Hills, Hyderabad, Telangana 500034"),
    ("#CUS009", "UHID-4009", "OPD Patient", "Surgical OPD", "Arjun Malhotra", "arjun.malhotra@example.com", "+91-98140-66321", "Sector 17-E, Chandigarh 160017"),
    ("#CUS010", "WARD-ICU", "Hospital Ward", "ICU", "ICU Ward (Block A)", "icu.pharmacy@meditrack.in", "+91-22-6640-9001", "Critical Care Floor 3, MediTrack Hospital"),
    ("#CUS011", "WARD-RESP", "Hospital Ward", "Respiratory", "Pulmonary & Isolation Ward", "pulm.ward@meditrack.in", "+91-22-6640-9004", "Thoracic Wing Floor 2, MediTrack Hospital"),
    ("#CUS012", "WARD-ER", "Hospital Ward", "Emergency", "Emergency Trauma", "trauma.er@meditrack.in", "+91-22-6640-9009", "Ground Floor Emergency Bay, MediTrack Hospital"),
]


async def seed_initial_data(db: AsyncSession):
    # 1. Users (preserving exact demo login credentials)
    user_res = await db.execute(select(User))
    existing_users = user_res.scalars().all()
    user_map = {u.email: u for u in existing_users}

    admin_user = user_map.get("admin@meditrack.com")
    if not admin_user:
        admin_user = User(
            id=str(uuid.uuid4()),
            name="Rajdeep",
            email="admin@meditrack.com",
            password_hash=get_password_hash("Admin123!"),
            role="admin",
            department="Pharmacy Administration",
            phone="+91-98200-10001",
            employee_id="EMP-IND-001",
            date_of_birth="1984-05-14",
            address="Apollo MediTrack Wing, Worli Sea Face, Mumbai 400018",
            email_notifications=True,
            is_active=True,
        )
        db.add(admin_user)
    else:
        if admin_user.name == "Dr. Anjali Deshpande":
            admin_user.name = "Rajdeep"
        if not admin_user.employee_id:
            admin_user.phone = admin_user.phone or "+91-98200-10001"
            admin_user.employee_id = "EMP-IND-001"
            admin_user.date_of_birth = admin_user.date_of_birth or "1984-05-14"
            admin_user.address = admin_user.address or "Apollo MediTrack Wing, Worli Sea Face, Mumbai 400018"

    pharm_user = user_map.get("pharmacist@meditrack.com")
    if not pharm_user:
        pharm_user = User(
            id=str(uuid.uuid4()),
            name="Rajeshwar Menon, RPh",
            email="pharmacist@meditrack.com",
            password_hash=get_password_hash("Pharm123!"),
            role="pharmacist",
            department="Central Pharmacy",
            phone="+91-98451-20002",
            employee_id="EMP-IND-014",
            date_of_birth="1991-11-22",
            address="Block C, Jayanagar Hospital Quarters, Bengaluru 560041",
            email_notifications=True,
            is_active=True,
        )
        db.add(pharm_user)
    elif not pharm_user.employee_id:
        pharm_user.phone = pharm_user.phone or "+91-98451-20002"
        pharm_user.employee_id = "EMP-IND-014"
        pharm_user.date_of_birth = pharm_user.date_of_birth or "1991-11-22"
        pharm_user.address = pharm_user.address or "Block C, Jayanagar Hospital Quarters, Bengaluru 560041"

    viewer_user = user_map.get("viewer@meditrack.com")
    if not viewer_user:
        viewer_user = User(
            id=str(uuid.uuid4()),
            name="Neha Chatterjee",
            email="viewer@meditrack.com",
            password_hash=get_password_hash("Viewer123!"),
            role="viewer",
            department="Hospital Quality Oversight",
            phone="+91-98301-30003",
            employee_id="EMP-IND-029",
            date_of_birth="1995-03-08",
            address="Park Street Medical Annex, Kolkata 700016",
            email_notifications=False,
            is_active=True,
        )
        db.add(viewer_user)
    elif not viewer_user.employee_id:
        viewer_user.phone = viewer_user.phone or "+91-98301-30003"
        viewer_user.employee_id = "EMP-IND-029"
        viewer_user.date_of_birth = viewer_user.date_of_birth or "1995-03-08"
        viewer_user.address = viewer_user.address or "Park Street Medical Annex, Kolkata 700016"

    await db.commit()
    await db.refresh(admin_user)
    await db.refresh(pharm_user)

    # 2. Medicines (85 items across all 8 categories)
    med_res = await db.execute(select(Medicine))
    existing_meds = med_res.scalars().all()
    today = date.today()
    seeded_meds = list(existing_meds)

    if len(existing_meds) < len(MEDICINE_DATA):
        last_med_id = None
        for idx, item in enumerate(MEDICINE_DATA):
            (name, generic, cat, dept, dosage, unit, supp, supp_contact, thresh, stock_qty, storage, desc, unit_price, sched_type) = item

            check_med = await db.execute(select(Medicine).where(Medicine.name == name))
            if check_med.scalar_one_or_none():
                continue

            med_id = str(uuid.uuid4())
            last_med_id = med_id
            lot_code = f"LOT-2026-{1000 + idx}"
            med = Medicine(
                id=med_id,
                name=name,
                generic_name=generic,
                category=cat,
                department=dept,
                dosage=dosage,
                unit=unit,
                unit_price=unit_price,
                supplier_name=supp,
                supplier_contact=supp_contact,
                min_threshold=thresh,
                schedule_type=sched_type,
                batch_number=lot_code,
                description=desc,
                storage_req=storage,
                is_active=True,
                created_by=admin_user.id,
                created_at=datetime.utcnow() - timedelta(days=max(1, 90 - idx)),
            )
            db.add(med)
            seeded_meds.append(med)

            stock = StockLevel(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                quantity=stock_qty,
                updated_by=pharm_user.id,
                updated_at=datetime.utcnow() - timedelta(days=2),
            )
            db.add(stock)

            if idx < 20:
                h1_qty = stock_qty + 35
                db.add(StockHistory(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    old_quantity=0,
                    new_quantity=h1_qty,
                    change_reason="Delivery received",
                    changed_by=admin_user.id,
                    changed_at=datetime.utcnow() - timedelta(days=45),
                    notes="Initial hospital formulary procurement",
                ))
                h2_qty = max(0, stock_qty - 10)
                db.add(StockHistory(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    old_quantity=h1_qty,
                    new_quantity=h2_qty,
                    change_reason="Emergency use",
                    changed_by=pharm_user.id,
                    changed_at=datetime.utcnow() - timedelta(days=10),
                    notes=f"Clinical ward dispensing in {dept}",
                ))
                db.add(StockHistory(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    old_quantity=h2_qty,
                    new_quantity=stock_qty,
                    change_reason="Delivery received",
                    changed_by=admin_user.id if idx % 2 == 0 else pharm_user.id,
                    changed_at=datetime.utcnow() - timedelta(days=2),
                    notes="Restock delivery verified & placed in formulary inventory",
                ))

            b1_days = 150 + (idx * 4)
            db.add(ExpiryDate(
                id=str(uuid.uuid4()),
                medicine_id=med_id,
                batch_number=lot_code,
                quantity=stock_qty,
                expiry_date=today + timedelta(days=b1_days),
                added_by=pharm_user.id,
                added_at=datetime.utcnow() - timedelta(days=10),
            ))

            if idx in [1, 12]:
                db.add(ExpiryDate(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    batch_number=f"EXP-URGENT-{idx}",
                    quantity=4,
                    expiry_date=today + timedelta(days=4),
                    added_by=pharm_user.id,
                    added_at=datetime.utcnow() - timedelta(days=20),
                ))
                db.add(Alert(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    alert_type="expiring",
                    severity="critical",
                    message=f"CRITICAL: Batch EXP-URGENT-{idx} of {name} (4 {unit}) expires in 4 days ({today + timedelta(days=4)})!",
                    triggered_at=datetime.utcnow() - timedelta(hours=8),
                    is_active=True,
                ))

            if idx in [8, 30]:
                db.add(ExpiryDate(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    batch_number=f"EXP-WARN-{idx}",
                    quantity=10,
                    expiry_date=today + timedelta(days=22),
                    added_by=pharm_user.id,
                    added_at=datetime.utcnow() - timedelta(days=15),
                ))
                db.add(Alert(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    alert_type="expiring",
                    severity="warning",
                    message=f"WARNING: Batch EXP-WARN-{idx} of {name} (10 {unit}) expires on {today + timedelta(days=22)} (within 30 days).",
                    triggered_at=datetime.utcnow() - timedelta(hours=14),
                    is_active=True,
                ))

            crit_thresh = thresh // 2
            if stock_qty <= crit_thresh:
                db.add(Alert(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    alert_type="low_stock",
                    severity="critical",
                    message=f"CRITICAL: Stock for {name} dropped to {stock_qty} {unit} (Critical limit: {crit_thresh})",
                    triggered_at=datetime.utcnow() - timedelta(hours=6),
                    is_active=True,
                ))
                db.add(ReorderRequest(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    requested_qty=max(50, thresh * 2),
                    current_stock=stock_qty,
                    status="pending",
                    priority="critical",
                    created_by=pharm_user.id,
                    created_at=datetime.utcnow() - timedelta(hours=5),
                    notes=f"Automated reorder triggered: stock ({stock_qty}) fell below threshold ({thresh})",
                ))
            elif stock_qty <= thresh:
                db.add(Alert(
                    id=str(uuid.uuid4()),
                    medicine_id=med_id,
                    alert_type="low_stock",
                    severity="warning",
                    message=f"WARNING: Stock for {name} is low at {stock_qty} {unit} (Threshold: {thresh})",
                    triggered_at=datetime.utcnow() - timedelta(hours=12),
                    is_active=True,
                ))
                db.add(ReorderRequest(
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
                    notes=f"Restock replenishment for {dept}",
                ))

        if last_med_id:
            db.add(ReorderRequest(
                id=str(uuid.uuid4()),
                medicine_id=last_med_id,
                requested_qty=100,
                current_stock=20,
                status="received",
                priority="high",
                created_by=pharm_user.id,
                created_at=datetime.utcnow() - timedelta(days=7),
                ordered_at=datetime.utcnow() - timedelta(days=6),
                expected_date=today - timedelta(days=3),
                received_at=datetime.utcnow() - timedelta(days=3),
                notes="Standard delivery fulfilled on time",
            ))
        await db.commit()

    # 3. Hospital OPD Patients, Wards & High-Volume Dispensing Records
    cust_res = await db.execute(select(Customer))
    existing_custs = cust_res.scalars().all()
    if not existing_custs:
        customer_objs = []
        for idx, (code, uhid, p_type, ward_dept, full_name, email, phone, address) in enumerate(INDIAN_CUSTOMERS):
            c = Customer(
                id=str(uuid.uuid4()),
                customer_code=code,
                uhid=uhid,
                patient_type=p_type,
                ward_department=ward_dept,
                full_name=full_name,
                email=email,
                phone=phone,
                address=address,
                created_at=datetime.utcnow() - timedelta(days=200 - idx * 12),
            )
            db.add(c)
            customer_objs.append(c)
        await db.flush()

        meds_for_orders_res = await db.execute(select(Medicine).order_by(Medicine.name))
        all_meds = meds_for_orders_res.scalars().all()
        if all_meds:
            med_by_name = {m.name: m for m in all_meds}

            def _m(mname: str, fallback_idx: int) -> Medicine:
                return med_by_name.get(mname) or all_meds[fallback_idx % len(all_meds)]

            now_utc = datetime.utcnow()
            payment_methods = ["OPD Cash/UPI", "Hospital Ward Billing", "CGHS / Insurance TPA", "UPI"]
            doctors = [
                "Dr. Vikram Kulkarni",
                "Dr. Ananya Deshmukh",
                "Dr. Arjun Nair",
                "Dr. Meera Subramanian",
                "Dr. Siddharth Menon",
            ]

            monthly_profiles = [
                (11, 0.72),
                (10, 0.85),
                (9,  0.94),
                (8,  0.79),
                (7,  1.05),
                (6,  0.88),
                (5,  1.15),
                (4,  0.98),
                (3,  1.24),
                (2,  1.12),
                (1,  1.38),
                (0,  1.45),
            ]

            templates = [
                # Ward ICU Issue (~₹90k base)
                (9, 4, 10, "Completed", "Paid", 1, [(_m("Meropenem", 3), 42), (_m("Vancomycin HCl", 2), 34), (_m("Piperacillin-Tazobactam", 8), 22)]),
                # Antiviral & Pulmonary Isolation (~₹1.05L base)
                (10, 10, 13, "Completed", "Paid", 1, [(_m("Remdesivir 100mg IV", 33), 38), (_m("Ganciclovir IV 500mg", 41), 22), (_m("Oseltamivir Phosphate 75mg", 34), 30)]),
                # Emergency Trauma & Cardiovascular (~₹55k base)
                (11, 17, 16, "Completed", "Paid", 2, [(_m("Ticagrelor 90mg", 55), 32), (_m("Enoxaparin Sodium", 53), 38), (_m("Acetaminophen IV", 15), 45)]),
                # OPD Endocrine & Multi-Specialty (~₹42k base)
                (0, 22, 19, "Completed", "Paid", 0, [(_m("Insulin Glargine", 44), 24), (_m("Atorvastatin Calcium", 51), 45), (_m("Augmentin 625 Duo", 10), 40)]),
            ]

            order_configs = []
            for m_ago, scale in monthly_profiles:
                for t_idx, (c_offset, day_hint, hr, o_stat, p_stat, pay_idx, specs) in enumerate(templates):
                    c_idx = (c_offset + m_ago) % len(customer_objs) if c_offset < 9 else c_offset
                    scaled_specs = [(med_obj, max(4, int(round(q * scale)))) for med_obj, q in specs]
                    eff_o_stat = "In Progress" if (m_ago == 0 and t_idx == 2) else o_stat
                    eff_p_stat = "Pending" if (m_ago == 0 and t_idx == 2) else p_stat
                    order_configs.append((c_idx, m_ago, day_hint, hr, eff_o_stat, eff_p_stat, pay_idx, scaled_specs))

            for ord_num, (c_idx, months_ago, day_hint, hr, o_stat, p_stat, m_idx, line_specs) in enumerate(order_configs, start=1):
                cust = customer_objs[c_idx % len(customer_objs)]
                total_months = (now_utc.year * 12 + (now_utc.month - 1)) - months_ago
                target_year, target_month_zero = divmod(total_months, 12)
                target_month = target_month_zero + 1
                max_day = max(1, now_utc.day) if months_ago == 0 else 27
                target_day = max(1, min(day_hint, max_day))
                created_dt = datetime(
                    target_year,
                    target_month,
                    target_day,
                    hr,
                    (ord_num * 7) % 60,
                    0,
                )
                items_payload = []
                summary_parts = []
                total_amt = 0.0
                for med, qty in line_specs:
                    u_price = round(float(med.unit_price or 120.0), 2)
                    sub = round(u_price * qty, 2)
                    total_amt += sub
                    items_payload.append({
                        "medicine_id": med.id,
                        "medicine_name": med.name,
                        "quantity": qty,
                        "unit_price": u_price,
                        "subtotal": sub,
                        "schedule_type": med.schedule_type or "OTC",
                        "batch_used": med.batch_number or "LOT-2026-1000",
                    })
                    summary_parts.append(f"{med.name} x{qty}")

                total_amt = round(total_amt, 2)
                order_id = str(uuid.uuid4())
                doc_name = doctors[ord_num % len(doctors)]
                db.add(CustomerOrder(
                    id=order_id,
                    order_code=f"#ORD{ord_num:03d}",
                    customer_id=cust.id,
                    uhid=cust.uhid or cust.customer_code,
                    patient_type=cust.patient_type or "OPD Patient",
                    doctor_name=doc_name,
                    ward_department=cust.ward_department or "General OPD",
                    items_json=json.dumps(items_payload),
                    summary=", ".join(summary_parts),
                    total_amount=total_amt,
                    payment_status=p_stat,
                    order_status=o_stat,
                    created_by=pharm_user.id,
                    created_at=created_dt,
                ))

                pay_stat_map = {"Paid": "Completed", "Pending": "Pending", "Failed": "Failed"}
                db.add(Payment(
                    id=str(uuid.uuid4()),
                    transaction_code=f"#TXN{ord_num:03d}",
                    order_id=order_id,
                    customer_id=cust.id,
                    amount=total_amt,
                    status=pay_stat_map[p_stat],
                    payment_method=payment_methods[m_idx % len(payment_methods)],
                    created_at=created_dt,
                ))

        await db.commit()
