from datetime import date as dt_date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import Attendance, AttendanceStatus, Student, Subject, User, UserRole
from ..schemas import AttendanceBulkIn, AttendanceEntryIn, AttendanceRecordOut
from ..security import require_roles

router = APIRouter(prefix="/attendance", tags=["Attendance"])


def _upsert_attendance(
    db: Session,
    current_user: User,
    student_id: int,
    subject_id: int,
    att_date: dt_date,
    att_status: AttendanceStatus,
) -> Attendance:
    student = db.get(Student, student_id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student #{student_id} not found.",
        )

    subject = db.get(Subject, subject_id)
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Subject #{subject_id} not found.",
        )

    if current_user.role == UserRole.TEACHER and subject.teacher_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You are not assigned to teach {subject.name}.",
        )

    existing = db.scalar(
        select(Attendance).where(
            Attendance.student_id == student_id,
            Attendance.subject_id == subject_id,
            Attendance.date == att_date,
        )
    )
    if existing is not None:
        existing.status = att_status
        return existing

    record = Attendance(
        student_id=student_id,
        subject_id=subject_id,
        date=att_date,
        status=att_status,
    )
    db.add(record)
    return record


def _serialize_attendance(record: Attendance) -> AttendanceRecordOut:
    return AttendanceRecordOut(
        id=record.id,
        student_id=record.student_id,
        student_name=record.student.user.name,
        subject_id=record.subject_id,
        subject_name=record.subject.name,
        date=record.date,
        status=record.status,
    )


@router.get("", response_model=list[AttendanceRecordOut])
def list_attendance(
    subject_id: int | None = None,
    date: dt_date | None = None,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_db),
) -> list[AttendanceRecordOut]:
    stmt = select(Attendance).options(
        joinedload(Attendance.student).joinedload(Student.user),
        joinedload(Attendance.subject),
    )
    if subject_id is not None:
        stmt = stmt.where(Attendance.subject_id == subject_id)
    if date is not None:
        stmt = stmt.where(Attendance.date == date)
    if current_user.role == UserRole.TEACHER:
        taught_ids = list(
            db.scalars(select(Subject.id).where(Subject.teacher_id == current_user.id)).all()
        )
        if not taught_ids:
            return []
        stmt = stmt.where(Attendance.subject_id.in_(taught_ids))

    records = db.scalars(stmt.order_by(Attendance.date.desc())).unique().all()
    return [_serialize_attendance(r) for r in records]


@router.post("", response_model=AttendanceRecordOut, status_code=status.HTTP_201_CREATED)
def mark_attendance(
    payload: AttendanceEntryIn,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_db),
) -> AttendanceRecordOut:
    record = _upsert_attendance(
        db,
        current_user,
        payload.student_id,
        payload.subject_id,
        payload.date,
        payload.status,
    )
    db.commit()
    loaded = db.scalar(
        select(Attendance)
        .options(
            joinedload(Attendance.student).joinedload(Student.user),
            joinedload(Attendance.subject),
        )
        .where(Attendance.id == record.id)
    )
    assert loaded is not None
    return _serialize_attendance(loaded)


@router.post("/bulk", response_model=list[AttendanceRecordOut], status_code=status.HTTP_201_CREATED)
def mark_attendance_bulk(
    payload: AttendanceBulkIn,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_db),
) -> list[AttendanceRecordOut]:
    saved = [
        _upsert_attendance(
            db,
            current_user,
            entry.student_id,
            payload.subject_id,
            payload.date,
            entry.status,
        )
        for entry in payload.entries
    ]
    db.commit()
    saved_ids = [r.id for r in saved]
    loaded = db.scalars(
        select(Attendance)
        .options(
            joinedload(Attendance.student).joinedload(Student.user),
            joinedload(Attendance.subject),
        )
        .where(Attendance.id.in_(saved_ids))
    ).unique().all()
    return [_serialize_attendance(r) for r in loaded]
