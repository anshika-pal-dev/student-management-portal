from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import SchoolClass, Student, StudentSubject, Subject, User, UserRole
from ..schemas import ClassAnalyticsResponse, ClassCreate, ClassOut, ClassUpdate, StudentOut
from ..security import get_current_user, require_roles
from ..services.analytics import build_class_analytics, serialize_student

router = APIRouter(prefix="/classes", tags=["Classes & Analytics"])


def _ensure_class_access(current_user: User, school_class: SchoolClass, db: Session) -> None:
    if current_user.role == UserRole.ADMIN:
        return
    if current_user.role == UserRole.TEACHER:
        teaches_in_class = (
            db.scalar(
                select(Subject.id).where(
                    Subject.class_id == school_class.id,
                    Subject.teacher_id == current_user.id,
                )
            )
            is not None
        )
        if teaches_in_class:
            return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this class.",
    )


def _serialize_class(cls: SchoolClass) -> ClassOut:
    return ClassOut(
        id=cls.id,
        name=cls.name,
        year=cls.year,
        student_count=len(cls.students),
        subject_count=len(cls.subjects),
    )


@router.get("", response_model=list[ClassOut])
def list_classes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ClassOut]:
    stmt = (
        select(SchoolClass)
        .options(joinedload(SchoolClass.students), joinedload(SchoolClass.subjects))
        .order_by(SchoolClass.year.desc(), SchoolClass.name.asc())
    )
    classes = db.scalars(stmt).unique().all()

    if current_user.role == UserRole.TEACHER:
        classes = [
            c for c in classes if any(s.teacher_id == current_user.id for s in c.subjects)
        ]
    elif current_user.role == UserRole.STUDENT:
        class_id = current_user.student_profile.class_id if current_user.student_profile else None
        classes = [c for c in classes if c.id == class_id]

    return [_serialize_class(c) for c in classes]


@router.post("", response_model=ClassOut, status_code=status.HTTP_201_CREATED)
def create_class(
    payload: ClassCreate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> ClassOut:
    existing = db.scalar(
        select(SchoolClass.id).where(
            SchoolClass.name == payload.name.strip(),
            SchoolClass.year == payload.year,
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A class with this name and year already exists.",
        )

    school_class = SchoolClass(name=payload.name.strip(), year=payload.year)
    db.add(school_class)
    db.commit()
    loaded = db.scalar(
        select(SchoolClass)
        .options(joinedload(SchoolClass.students), joinedload(SchoolClass.subjects))
        .where(SchoolClass.id == school_class.id)
    )
    assert loaded is not None
    return _serialize_class(loaded)


@router.put("/{class_id}", response_model=ClassOut)
def update_class(
    class_id: int,
    payload: ClassUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> ClassOut:
    school_class = db.get(SchoolClass, class_id)
    if school_class is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")

    if payload.name is not None:
        school_class.name = payload.name.strip()
    if payload.year is not None:
        school_class.year = payload.year

    db.commit()
    loaded = db.scalar(
        select(SchoolClass)
        .options(joinedload(SchoolClass.students), joinedload(SchoolClass.subjects))
        .where(SchoolClass.id == school_class.id)
    )
    assert loaded is not None
    return _serialize_class(loaded)


@router.delete("/{class_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_class(
    class_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> None:
    school_class = db.get(SchoolClass, class_id)
    if school_class is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
    db.delete(school_class)
    db.commit()


@router.get("/{class_id}/students", response_model=list[StudentOut])
def get_class_students(
    class_id: int,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_db),
) -> list[StudentOut]:
    school_class = db.get(SchoolClass, class_id)
    if school_class is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
    _ensure_class_access(current_user, school_class, db)

    students = db.scalars(
        select(Student)
        .options(
            joinedload(Student.user),
            joinedload(Student.school_class),
            joinedload(Student.enrolled_subjects)
            .joinedload(StudentSubject.subject)
            .joinedload(Subject.teacher),
        )
        .where(Student.class_id == class_id)
        .order_by(Student.roll_no.asc())
    ).unique().all()
    return [serialize_student(s) for s in students]


@router.get("/{class_id}/analytics", response_model=ClassAnalyticsResponse)
def get_class_analytics(
    class_id: int,
    threshold: float = Query(default=60.0, ge=0.0, le=100.0),
    exam_id: int | None = None,
    subject_id: int | None = None,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_db),
) -> ClassAnalyticsResponse:
    school_class = db.get(SchoolClass, class_id)
    if school_class is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
    _ensure_class_access(current_user, school_class, db)
    return build_class_analytics(
        db,
        school_class,
        threshold_pct=threshold,
        exam_id=exam_id,
        subject_id=subject_id,
    )
