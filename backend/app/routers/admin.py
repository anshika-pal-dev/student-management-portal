from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import Exam, SchoolClass, Subject, User, UserRole
from ..schemas import (
    AdminOverviewResponse,
    ExamCreate,
    ExamOut,
    ExamUpdate,
    SubjectCreate,
    SubjectOut,
    SubjectUpdate,
    TeacherCreate,
    TeacherOut,
    TeacherUpdate,
)
from ..security import get_current_user, hash_password, require_roles
from ..services.analytics import build_admin_overview

router = APIRouter(tags=["Administration & Academics"])


@router.get("/admin/overview", response_model=AdminOverviewResponse)
def get_admin_overview(
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> AdminOverviewResponse:
    return build_admin_overview(db)


# --- Teachers CRUD ---
@router.get("/teachers", response_model=list[TeacherOut])
def list_teachers(
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> list[TeacherOut]:
    teachers = db.scalars(
        select(User)
        .options(joinedload(User.taught_subjects))
        .where(User.role == UserRole.TEACHER)
        .order_by(User.name.asc())
    ).unique().all()
    return [
        TeacherOut(
            id=t.id,
            name=t.name,
            email=t.email,
            subject_count=len(t.taught_subjects),
        )
        for t in teachers
    ]


@router.post("/teachers", response_model=TeacherOut, status_code=status.HTTP_201_CREATED)
def create_teacher(
    payload: TeacherCreate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> TeacherOut:
    email_lower = payload.email.lower()
    if db.scalar(select(User.id).where(User.email == email_lower)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists.",
        )

    teacher = User(
        name=payload.name.strip(),
        email=email_lower,
        password_hash=hash_password(payload.password),
        role=UserRole.TEACHER,
    )
    db.add(teacher)
    db.commit()
    db.refresh(teacher)
    return TeacherOut(id=teacher.id, name=teacher.name, email=teacher.email, subject_count=0)


@router.put("/teachers/{teacher_id}", response_model=TeacherOut)
def update_teacher(
    teacher_id: int,
    payload: TeacherUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> TeacherOut:
    teacher = db.scalar(
        select(User)
        .options(joinedload(User.taught_subjects))
        .where(User.id == teacher_id, User.role == UserRole.TEACHER)
    )
    if teacher is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Teacher not found.")

    if payload.email is not None:
        email_lower = payload.email.lower()
        conflict = db.scalar(select(User.id).where(User.email == email_lower, User.id != teacher_id))
        if conflict is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another user already uses this email.",
            )
        teacher.email = email_lower

    if payload.name is not None:
        teacher.name = payload.name.strip()
    if payload.password is not None:
        teacher.password_hash = hash_password(payload.password)

    db.commit()
    db.refresh(teacher)
    return TeacherOut(
        id=teacher.id,
        name=teacher.name,
        email=teacher.email,
        subject_count=len(teacher.taught_subjects),
    )


@router.delete("/teachers/{teacher_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_teacher(
    teacher_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> None:
    teacher = db.scalar(select(User).where(User.id == teacher_id, User.role == UserRole.TEACHER))
    if teacher is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Teacher not found.")
    db.delete(teacher)
    db.commit()


# --- Subjects CRUD ---
def _serialize_subject(subj: Subject) -> SubjectOut:
    return SubjectOut(
        id=subj.id,
        name=subj.name,
        class_id=subj.class_id,
        class_name=subj.school_class.name if subj.school_class else None,
        teacher_id=subj.teacher_id,
        teacher_name=subj.teacher.name if subj.teacher else None,
    )


@router.get("/subjects", response_model=list[SubjectOut])
def list_subjects(
    class_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SubjectOut]:
    stmt = select(Subject).options(joinedload(Subject.school_class), joinedload(Subject.teacher))
    if class_id is not None:
        stmt = stmt.where(Subject.class_id == class_id)
    if current_user.role == UserRole.TEACHER:
        stmt = stmt.where(Subject.teacher_id == current_user.id)
    elif current_user.role == UserRole.STUDENT and current_user.student_profile:
        if current_user.student_profile.class_id is not None:
            stmt = stmt.where(Subject.class_id == current_user.student_profile.class_id)
    stmt = stmt.order_by(Subject.class_id.asc(), Subject.name.asc())
    subjects = db.scalars(stmt).unique().all()
    return [_serialize_subject(s) for s in subjects]


@router.post("/subjects", response_model=SubjectOut, status_code=status.HTTP_201_CREATED)
def create_subject(
    payload: SubjectCreate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> SubjectOut:
    school_class = db.get(SchoolClass, payload.class_id)
    if school_class is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")

    if payload.teacher_id is not None:
        teacher = db.scalar(
            select(User).where(User.id == payload.teacher_id, User.role == UserRole.TEACHER)
        )
        if teacher is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Teacher not found.")

    duplicate = db.scalar(
        select(Subject.id).where(
            Subject.name == payload.name.strip(),
            Subject.class_id == payload.class_id,
        )
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Subject already exists for this class.",
        )

    subject = Subject(
        name=payload.name.strip(),
        class_id=payload.class_id,
        teacher_id=payload.teacher_id,
    )
    db.add(subject)
    db.commit()
    loaded = db.scalar(
        select(Subject)
        .options(joinedload(Subject.school_class), joinedload(Subject.teacher))
        .where(Subject.id == subject.id)
    )
    assert loaded is not None
    return _serialize_subject(loaded)


@router.put("/subjects/{subject_id}", response_model=SubjectOut)
def update_subject(
    subject_id: int,
    payload: SubjectUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> SubjectOut:
    subject = db.get(Subject, subject_id)
    if subject is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")

    if payload.class_id is not None:
        if db.get(SchoolClass, payload.class_id) is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Class not found.")
        subject.class_id = payload.class_id

    if "teacher_id" in payload.model_fields_set:
        if payload.teacher_id is not None:
            teacher = db.scalar(
                select(User).where(User.id == payload.teacher_id, User.role == UserRole.TEACHER)
            )
            if teacher is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Teacher not found.",
                )
        subject.teacher_id = payload.teacher_id

    if payload.name is not None:
        subject.name = payload.name.strip()

    db.commit()
    loaded = db.scalar(
        select(Subject)
        .options(joinedload(Subject.school_class), joinedload(Subject.teacher))
        .where(Subject.id == subject.id)
    )
    assert loaded is not None
    return _serialize_subject(loaded)


@router.delete("/subjects/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_subject(
    subject_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> None:
    subject = db.get(Subject, subject_id)
    if subject is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")
    db.delete(subject)
    db.commit()


# --- Exams CRUD ---
@router.get("/exams", response_model=list[ExamOut])
def list_exams(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ExamOut]:
    exams = db.scalars(select(Exam).order_by(Exam.date.asc(), Exam.id.asc())).all()
    return [ExamOut(id=e.id, name=e.name, date=e.date, max_marks=e.max_marks) for e in exams]


@router.post("/exams", response_model=ExamOut, status_code=status.HTTP_201_CREATED)
def create_exam(
    payload: ExamCreate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> ExamOut:
    exam = Exam(name=payload.name.strip(), date=payload.date, max_marks=payload.max_marks)
    db.add(exam)
    db.commit()
    db.refresh(exam)
    return ExamOut(id=exam.id, name=exam.name, date=exam.date, max_marks=exam.max_marks)


@router.put("/exams/{exam_id}", response_model=ExamOut)
def update_exam(
    exam_id: int,
    payload: ExamUpdate,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> ExamOut:
    exam = db.get(Exam, exam_id)
    if exam is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exam not found.")
    if payload.name is not None:
        exam.name = payload.name.strip()
    if payload.date is not None:
        exam.date = payload.date
    if payload.max_marks is not None:
        exam.max_marks = payload.max_marks
    db.commit()
    db.refresh(exam)
    return ExamOut(id=exam.id, name=exam.name, date=exam.date, max_marks=exam.max_marks)


@router.delete("/exams/{exam_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_exam(
    exam_id: int,
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_db),
) -> None:
    exam = db.get(Exam, exam_id)
    if exam is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Exam not found.")
    db.delete(exam)
    db.commit()
