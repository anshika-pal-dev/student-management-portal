from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import Exam, Mark, Student, Subject, User, UserRole
from ..schemas import MarkBulkIn, MarkEntryIn, MarkOut
from ..security import require_roles

router = APIRouter(prefix="/marks", tags=["Marks"])


def _upsert_mark_entry(
    db: Session,
    current_user: User,
    entry: MarkEntryIn,
) -> Mark:
    student = db.get(Student, entry.student_id)
    if student is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student #{entry.student_id} not found.",
        )

    subject = db.get(Subject, entry.subject_id)
    if subject is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Subject #{entry.subject_id} not found.",
        )

    if current_user.role == UserRole.TEACHER and subject.teacher_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"You are not assigned to teach {subject.name}.",
        )

    exam = db.get(Exam, entry.exam_id)
    if exam is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Exam #{entry.exam_id} not found.",
        )

    if entry.marks_obtained > exam.max_marks:
        raise HTTPException(
            status_code=422,
            detail=f"Marks obtained ({entry.marks_obtained}) cannot exceed exam max marks ({exam.max_marks}).",
        )

    existing = db.scalar(
        select(Mark).where(
            Mark.student_id == entry.student_id,
            Mark.subject_id == entry.subject_id,
            Mark.exam_id == entry.exam_id,
        )
    )
    if existing is not None:
        existing.marks_obtained = entry.marks_obtained
        return existing

    mark = Mark(
        student_id=entry.student_id,
        subject_id=entry.subject_id,
        exam_id=entry.exam_id,
        marks_obtained=entry.marks_obtained,
    )
    db.add(mark)
    return mark


def _serialize_mark(mark: Mark) -> MarkOut:
    pct = round((mark.marks_obtained / mark.exam.max_marks) * 100, 1) if mark.exam.max_marks else 0.0
    return MarkOut(
        id=mark.id,
        student_id=mark.student_id,
        student_name=mark.student.user.name,
        roll_no=mark.student.roll_no,
        subject_id=mark.subject_id,
        subject_name=mark.subject.name,
        exam_id=mark.exam_id,
        exam_name=mark.exam.name,
        exam_date=mark.exam.date,
        max_marks=mark.exam.max_marks,
        marks_obtained=mark.marks_obtained,
        percentage=pct,
    )


@router.get("", response_model=list[MarkOut])
def list_marks(
    subject_id: int | None = None,
    exam_id: int | None = None,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_db),
) -> list[MarkOut]:
    stmt = select(Mark).options(
        joinedload(Mark.student).joinedload(Student.user),
        joinedload(Mark.subject),
        joinedload(Mark.exam),
    )
    if subject_id is not None:
        stmt = stmt.where(Mark.subject_id == subject_id)
    if exam_id is not None:
        stmt = stmt.where(Mark.exam_id == exam_id)
    if current_user.role == UserRole.TEACHER:
        taught_ids = list(
            db.scalars(select(Subject.id).where(Subject.teacher_id == current_user.id)).all()
        )
        if not taught_ids:
            return []
        stmt = stmt.where(Mark.subject_id.in_(taught_ids))

    marks = db.scalars(stmt).unique().all()
    return [_serialize_mark(m) for m in marks]


@router.post("", response_model=MarkOut, status_code=status.HTTP_201_CREATED)
def record_mark(
    payload: MarkEntryIn,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_db),
) -> MarkOut:
    mark = _upsert_mark_entry(db, current_user, payload)
    db.commit()
    loaded = db.scalar(
        select(Mark)
        .options(
            joinedload(Mark.student).joinedload(Student.user),
            joinedload(Mark.subject),
            joinedload(Mark.exam),
        )
        .where(Mark.id == mark.id)
    )
    assert loaded is not None
    return _serialize_mark(loaded)


@router.post("/bulk", response_model=list[MarkOut], status_code=status.HTTP_201_CREATED)
def record_marks_bulk(
    payload: MarkBulkIn,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_db),
) -> list[MarkOut]:
    saved_marks = [_upsert_mark_entry(db, current_user, entry) for entry in payload.entries]
    db.commit()
    saved_ids = [m.id for m in saved_marks]
    loaded = db.scalars(
        select(Mark)
        .options(
            joinedload(Mark.student).joinedload(Student.user),
            joinedload(Mark.subject),
            joinedload(Mark.exam),
        )
        .where(Mark.id.in_(saved_ids))
    ).unique().all()
    return [_serialize_mark(m) for m in loaded]
