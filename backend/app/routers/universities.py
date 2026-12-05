from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database.connection import get_db
from app.models.university import University
from app.schemas.university import HostelOption, UniversityListResponse, UniversityOption

router = APIRouter(prefix="/universities", tags=["Universities"])


@router.get("", response_model=UniversityListResponse)
def list_universities(
    search: str | None = Query(default=None, max_length=100),
    db: Session = Depends(get_db),
):
    # Public: students pick their university BEFORE they have an account.
    stmt = (
        select(University)
        .options(selectinload(University.hostels))   # 2 queries total, not 1 per university
        .order_by(University.name)
    )
    if search:
        stmt = stmt.where(University.name.ilike(f"%{search.strip()}%"))

    universities = db.scalars(stmt).all()

    return UniversityListResponse(items=[
        UniversityOption(
            id=u.university_id,
            name=u.name,
            short_name=u.short_name,
            city=u.city,
            email_domain=u.email_domain,
            hostels=[
                HostelOption(id=h.hostel_id, name=h.name)
                for h in sorted(u.hostels, key=lambda h: h.name)
            ],
        )
        for u in universities
    ])