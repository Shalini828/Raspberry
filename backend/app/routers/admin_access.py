"""
Admin: which admins look after which universities (admin_university_assignments).

An admin only sees students, verifications, analytics and refunds of their assigned
universities. Here an admin can share one of THEIR universities with another admin, or take
it away again. They can't grant a university they don't have themselves, and a university
always keeps at least one admin, so nobody can lock everyone out of it. New universities
get their first admin from the seed / setup scripts.
"""
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.deps import require_admin_universities, require_roles
from app.database.connection import get_db
from app.models.admin_university_assignment import AdminUniversityAssignment
from app.models.university import University
from app.models.user import User
from app.services.audit import log_action

router = APIRouter(prefix="/admin/university-assignments", tags=["Admin: University access"])
require_admin = require_roles("admin")


class AdminSummary(BaseModel):
    user_id: int
    name: str
    email: str


class AssignedAdmin(AdminSummary):
    assigned_at: datetime | None


class UniversityAccess(BaseModel):
    university_id: int
    name: str
    admins: list[AssignedAdmin]


class UniversityAccessOverview(BaseModel):
    universities: list[UniversityAccess]
    available_admins: list[AdminSummary]   # active admins who can be given access


def _overview(db: Session, university_ids: list[int]) -> UniversityAccessOverview:
    universities = db.scalars(
        select(University).where(University.university_id.in_(university_ids)).order_by(University.name)
    ).all()
    assigned = db.execute(
        select(AdminUniversityAssignment, User)
        .join(User, User.user_id == AdminUniversityAssignment.admin_user_id)
        .where(AdminUniversityAssignment.university_id.in_(university_ids))
        .order_by(User.name, User.user_id)
    ).all()
    by_university: dict[int, list[AssignedAdmin]] = {uid: [] for uid in university_ids}
    for assignment, user in assigned:
        by_university[assignment.university_id].append(AssignedAdmin(
            user_id=user.user_id, name=user.name, email=user.email, assigned_at=assignment.assigned_at,
        ))
    admins = db.scalars(
        select(User).where(User.role == "admin", User.is_active.is_(True)).order_by(User.name, User.user_id)
    ).all()
    return UniversityAccessOverview(
        universities=[
            UniversityAccess(university_id=u.university_id, name=u.name, admins=by_university[u.university_id])
            for u in universities
        ],
        available_admins=[AdminSummary(user_id=a.user_id, name=a.name, email=a.email) for a in admins],
    )


def _check_scope(university_id: int, university_ids: list[int]) -> None:
    if university_id not in university_ids:
        # Same answer as a missing university: don't reveal other campuses.
        raise HTTPException(status.HTTP_404_NOT_FOUND, "University not found")


@router.get("", response_model=UniversityAccessOverview)
def list_university_access(
    db: Session = Depends(get_db),
    university_ids: list[int] = Depends(require_admin_universities),
):
    """The caller's universities, who looks after each, and the admins who could be added."""
    return _overview(db, university_ids)


@router.put("/{university_id}/admins/{user_id}", response_model=UniversityAccessOverview)
def grant_university_access(
    university_id: int,
    user_id: int,
    request: Request,
    db: Session = Depends(get_db),
    university_ids: list[int] = Depends(require_admin_universities),
    admin: User = Depends(require_admin),
):
    """Give another admin access to one of your universities. Doing it twice changes nothing."""
    _check_scope(university_id, university_ids)
    target = db.get(User, user_id)
    if target is None or target.role != "admin" or not target.is_active:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Only active admin accounts can be given access")
    exists = db.get(AdminUniversityAssignment, (user_id, university_id))
    if exists is None:
        db.add(AdminUniversityAssignment(admin_user_id=user_id, university_id=university_id))
        log_action(db, action="admin_university_grant", entity_type="university", entity_id=university_id,
                   user_id=admin.user_id, ip_address=request.client.host if request.client else None,
                   description=f"Gave admin {user_id} ({target.email}) access")
        db.commit()
    return _overview(db, university_ids)


@router.delete("/{university_id}/admins/{user_id}", response_model=UniversityAccessOverview)
def revoke_university_access(
    university_id: int,
    user_id: int,
    request: Request,
    db: Session = Depends(get_db),
    university_ids: list[int] = Depends(require_admin_universities),
    admin: User = Depends(require_admin),
):
    """Take an admin off one of your universities. The last admin of a university can't be removed."""
    _check_scope(university_id, university_ids)
    # Lock the university's assignments so two admins can't remove each other at the same moment.
    rows = db.scalars(
        select(AdminUniversityAssignment)
        .where(AdminUniversityAssignment.university_id == university_id)
        .with_for_update()
    ).all()
    assignment = next((row for row in rows if row.admin_user_id == user_id), None)
    if assignment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "That admin does not have access to this university")
    if len(rows) <= 1:
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "A university must keep at least one admin. Add another admin first.")
    db.delete(assignment)
    log_action(db, action="admin_university_revoke", entity_type="university", entity_id=university_id,
               user_id=admin.user_id, ip_address=request.client.host if request.client else None,
               description=f"Removed admin {user_id}'s access")
    db.commit()
    remaining = [uid for uid in university_ids if not (user_id == admin.user_id and uid == university_id)]
    if not remaining:
        return UniversityAccessOverview(universities=[], available_admins=[])
    return _overview(db, remaining)

