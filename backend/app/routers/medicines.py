from typing import List, Optional
from fastapi import APIRouter, Depends, Query, UploadFile, File, status
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from ..database import get_db
from ..models.user import User
from ..schemas.medicine import MedicineCreate, MedicineUpdate, MedicineResponse, CSVImportResponse
from ..services.auth import get_current_user, require_roles
from ..services.openfda import fetch_openfda_drug_info
from ..services import medicine as medicine_service

router = APIRouter(prefix="/api/medicines", tags=["Medicines"])

@router.get("/openfda/lookup")
async def openfda_lookup(
    query: str = Query(..., min_length=2),
    _user: User = Depends(get_current_user)
):
    """Fetch additional metadata directly from OpenFDA Drug Label API"""
    info = await fetch_openfda_drug_info(query)
    if not info:
        return {"found": False, "message": "No OpenFDA record found for this query", "data": None}
    return {"found": True, "data": info}

@router.get("/import-template")
async def download_import_template(_user: User = Depends(get_current_user)):
    """Download sample CSV template for bulk pharmacy inventory import."""
    csv_data = medicine_service.generate_csv_template_content()
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=meditrack_inventory_template.csv"}
    )

@router.post("/import-csv", response_model=CSVImportResponse)
async def import_medicines_csv(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"]))
):
    """Bulk import or restock medicines from an uploaded CSV file."""
    return await medicine_service.import_medicines_csv(db=db, file=file, user_id=current_user.id)

@router.get("/", response_model=List[MedicineResponse])
async def list_medicines(
    search: Optional[str] = None,
    department: Optional[str] = None,
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    include_inactive: bool = False,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user)
):
    return await medicine_service.list_medicines(
        db=db,
        search=search,
        department=department,
        category=category,
        status_filter=status_filter,
        include_inactive=include_inactive
    )

@router.post("/", response_model=MedicineResponse, status_code=status.HTTP_201_CREATED)
async def create_medicine(
    med_in: MedicineCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"]))
):
    return await medicine_service.create_medicine(db=db, med_in=med_in, user_id=current_user.id)

@router.get("/{med_id}", response_model=MedicineResponse)
async def get_medicine_by_id(
    med_id: str,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user)
):
    return await medicine_service.get_medicine_by_id(db=db, med_id=med_id)

@router.put("/{med_id}", response_model=MedicineResponse)
async def update_medicine(
    med_id: str,
    med_in: MedicineUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "pharmacist"]))
):
    return await medicine_service.update_medicine(db=db, med_id=med_id, med_in=med_in, user_id=current_user.id)

@router.delete("/{med_id}")
async def deactivate_medicine(
    med_id: str,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles(["admin"]))
):
    msg = await medicine_service.deactivate_medicine(db=db, med_id=med_id)
    return {"message": msg}
