from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..database import get_db
from ..models import Student, User
from ..schemas import AuthUserOut, LoginRequest, LoginResponse
from ..security import create_access_token, get_current_user, verify_password

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _serialize_auth_user(user: User, db: Session) -> AuthUserOut:
    student = db.scalar(
        select(Student)
        .options(joinedload(Student.school_class))
        .where(Student.user_id == user.id)
    )
    return AuthUserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        student_id=student.id if student else None,
        roll_no=student.roll_no if student else None,
        class_id=student.class_id if student else None,
        class_name=student.school_class.name if (student and student.school_class) else None,
    )


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> LoginResponse:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(user.id, user.role)
    return LoginResponse(
        access_token=token,
        user=_serialize_auth_user(user, db),
    )


@router.get("/me", response_model=AuthUserOut)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AuthUserOut:
    return _serialize_auth_user(current_user, db)
