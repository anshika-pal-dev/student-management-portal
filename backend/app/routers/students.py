from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import (
    SchoolClass,
    Student,
    StudentSubject,
    Subject,
    User,
    UserRole,
)
from ..schemas import (
    MarkOut,
    ReportCardResponse,
    StudentAttendanceResponse,
    StudentCreate,
    StudentOut,
    StudentSubjectAssign,
    StudentUpdate,
)
from ..security import get_current_user, hash_password, require_roles
from ..services.analytics import (
    build_report_card,
    ensure_student_access,
    get_student_attendance_out,
    get_student_marks_out,
    load_student_with_relations,
    serialize_student,
)
from ..services.pdf_report import render_report_card_pdf

router = APIRouter(prefix="/students", tags=["Students & Report Cards"])


def _sync_student_subjects(
    db: Session,
    student: Student,
    subject_ids: list[int] | None,
    fallback_to_class: bool = False,
) -> None:
    if subject_ids is None:
        if not fallback_to_class or student.class_id is None:
            return
        class_subject_ids = list(
            db.scalars(select(Subject.id).where(Subject.class_id == student.class_id)).all()
        )
        target_ids = class_subject_ids
    else:
        unique_ids = list(dict.fromkeys(subject_ids))
        if unique_ids:
            found_ids = set(db.scalars(select(Subject.id).where(Subject.id.in_(unique_ids))).all())
            missing = [sid for sid in unique_ids if sid not in found_ids]
            if missing:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Subject IDs not found: {missing}",
                )
        target_ids = unique_ids

    existing_links = db.scalars(
        select(StudentSubject).where(StudentSubject.student_id == student.id)
    ).all()
    for link in existing_links:
        db.delete(link)
    db.flush()

    for sid in target_ids:
        db.add(StudentSubject(student_id=student.id, subject_id=sid))


@router.get("", response_model=list[StudentOut])
def list_students(
    class_id: int | None = None,
    search: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[StudentOut]:
    stmt = (
        select(Student)
        .options(
            joinedload(Student.user),
            joinedload(Student.school_class),
            joinedload(Student.enrolled_subjects)
            .joinedload(StudentSubject.subject)
            .joinedload(Subject.teacher),
        )
        .order_by(Student.roll_no.asc())
    )

    if class_id is not None:
        stmt = stmt.where(Student.class_id == class_id)

    students = db.scalars(stmt).unique().all()

    if current_user.role == UserRole.STUDENT:
        students = [s for s in students if s.user_id == current_user.id]
    elif current_user.role == UserRole.TEACHER:
        taught_class_ids = set(
            db.scalars(select(Subject.class_id).where(Subject.teacher_id == current_user.id)).all()
        )
        taught_subject_ids = set(
            db.scalars(select(Subject.id).where(Subject.teacher_id == current_user.id)).all()
        )
        students = [
            s
            for s in students
            if (s.class_id in taught_class_ids)
            or any(link.subject_id in taught_subject_ids for link in s.enrolled_subjects)
        ]

    if search:
        q = search.strip().lower()
        students = [
            s
            for s in students
            if q in s.user.name.lower()
            or q in s.user.email.lower()
            or q in s.roll_no.lower()
        ]

    return [serialize_student(s) for s in students]


@router.post("", response_model=StudentOut, status_code=status.HTTP_201_CREATED)
def create_student(
    payload: StudentCreate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> StudentOut:
    email_lower = payload.email.lower()
    if db.scalar(select(User.id).where(User.email == email_lower)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists.",
        )

    roll_clean = payload.roll_no.strip()
    if db.scalar(select(Student.id).where(Student.roll_no == roll_clean)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A student with this roll number already exists.",
        )

    if payload.class_id is not None and db.get(SchoolClass, payload.class_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")

    user = User(
        name=payload.name.strip(),
        email=email_lower,
        password_hash=hash_password(payload.password),
        role=UserRole.STUDENT,
    )
    db.add(user)
    db.flush()

    student = Student(
        user_id=user.id,
        roll_no=roll_clean,
        class_id=payload.class_id,
    )
    db.add(student)
    db.flush()

    _sync_student_subjects(
        db,
        student,
        payload.subject_ids,
        fallback_to_class=(payload.subject_ids is None),
    )

    db.commit()
    loaded = load_student_with_relations(db, student.id)
    assert loaded is not None
    return serialize_student(loaded)


@router.get("/{student_id}", response_model=StudentOut)
def get_student(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudentOut:
    student = load_student_with_relations(db, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    ensure_student_access(current_user, student, db)
    return serialize_student(student)


@router.put("/{student_id}", response_model=StudentOut)
def update_student(
    student_id: int,
    payload: StudentUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> StudentOut:
    student = load_student_with_relations(db, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")

    if payload.email is not None:
        email_lower = payload.email.lower()
        conflict = db.scalar(
            select(User.id).where(User.email == email_lower, User.id != student.user_id)
        )
        if conflict is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another user already uses this email.",
            )
        student.user.email = email_lower

    if payload.roll_no is not None:
        roll_clean = payload.roll_no.strip()
        roll_conflict = db.scalar(
            select(Student.id).where(Student.roll_no == roll_clean, Student.id != student_id)
        )
        if roll_conflict is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another student already uses this roll number.",
            )
        student.roll_no = roll_clean

    if payload.name is not None:
        student.user.name = payload.name.strip()
    if payload.password is not None:
        student.user.password_hash = hash_password(payload.password)

    if "class_id" in payload.model_fields_set:
        if payload.class_id is not None and db.get(SchoolClass, payload.class_id) is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
        student.class_id = payload.class_id

    if payload.subject_ids is not None:
        _sync_student_subjects(db, student, payload.subject_ids)

    db.commit()
    db.expire_all()
    loaded = load_student_with_relations(db, student.id)
    assert loaded is not None
    return serialize_student(loaded)


@router.put("/{student_id}/subjects", response_model=StudentOut)
def assign_student_class_and_subjects(
    student_id: int,
    payload: StudentSubjectAssign,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> StudentOut:
    student = load_student_with_relations(db, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")

    if "class_id" in payload.model_fields_set:
        if payload.class_id is not None and db.get(SchoolClass, payload.class_id) is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
        student.class_id = payload.class_id

    _sync_student_subjects(db, student, payload.subject_ids)
    db.commit()
    db.expire_all()
    loaded = load_student_with_relations(db, student.id)
    assert loaded is not None
    return serialize_student(loaded)


@router.delete("/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_student(
    student_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> None:
    student = db.scalar(
        select(Student).options(joinedload(Student.user)).where(Student.id == student_id)
    )
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    user = student.user
    db.delete(user)
    db.commit()


@router.get("/{student_id}/marks", response_model=list[MarkOut])
def get_student_marks(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MarkOut]:
    student = load_student_with_relations(db, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    ensure_student_access(current_user, student, db)
    return get_student_marks_out(db, student.id)


@router.get("/{student_id}/attendance", response_model=StudentAttendanceResponse)
def get_student_attendance(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StudentAttendanceResponse:
    student = load_student_with_relations(db, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    ensure_student_access(current_user, student, db)
    return get_student_attendance_out(db, student.id)


@router.get("/{student_id}/report-card", response_model=ReportCardResponse)
def get_student_report_card(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReportCardResponse:
    student = load_student_with_relations(db, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    ensure_student_access(current_user, student, db)
    return build_report_card(db, student)


@router.get("/{student_id}/report-card/pdf")
def download_student_report_card_pdf(
    student_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    student = load_student_with_relations(db, student_id)
    if student is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Student not found.")
    ensure_student_access(current_user, student, db)

    report = build_report_card(db, student)
    pdf_bytes = render_report_card_pdf(report)
    filename = f"report-card-{student.roll_no}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
