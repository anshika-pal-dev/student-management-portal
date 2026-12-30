from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from .database import SessionLocal
from .models import (
    Attendance,
    AttendanceStatus,
    Exam,
    Mark,
    SchoolClass,
    Student,
    StudentSubject,
    Subject,
    User,
    UserRole,
)
from .security import hash_password


def seed_demo_data(db: Session) -> bool:
    """Populate realistic demo records if the database has no users yet.

    Returns True if seeding ran, or False if users already existed.
    """
    existing_user = db.scalar(select(User.id).limit(1))
    if existing_user is not None:
        return False

    # Users: 1 Admin, 2 Teachers, 6 Students
    admin = User(
        name="Dr. Ananya Sharma",
        email="admin@portal.edu",
        password_hash=hash_password("Admin@123"),
        role=UserRole.ADMIN,
    )
    teacher_vikram = User(
        name="Prof. Vikram Verma",
        email="vikram@portal.edu",
        password_hash=hash_password("Teacher@123"),
        role=UserRole.TEACHER,
    )
    teacher_meera = User(
        name="Prof. Meera Nair",
        email="meera@portal.edu",
        password_hash=hash_password("Teacher@123"),
        role=UserRole.TEACHER,
    )

    student_users = [
        ("Aarav Mehta", "aarav@portal.edu", "CS-101"),
        ("Riya Kapoor", "riya@portal.edu", "CS-102"),
        ("Kabir Patel", "kabir@portal.edu", "CS-103"),
        ("Diya Rao", "diya@portal.edu", "CS-104"),
        ("Ishaan Gupta", "ishaan@portal.edu", "CS-201"),
        ("Sana Khan", "sana@portal.edu", "CS-202"),
    ]

    db.add_all([admin, teacher_vikram, teacher_meera])
    db.flush()

    class_10a = SchoolClass(name="Grade 10 - A", year=2026)
    class_10b = SchoolClass(name="Grade 10 - B", year=2026)
    db.add_all([class_10a, class_10b])
    db.flush()

    subj_math = Subject(name="Mathematics", class_id=class_10a.id, teacher_id=teacher_vikram.id)
    subj_physics = Subject(name="Physics", class_id=class_10a.id, teacher_id=teacher_vikram.id)
    subj_cs = Subject(name="Computer Science", class_id=class_10a.id, teacher_id=teacher_meera.id)
    subj_english = Subject(name="English Literature", class_id=class_10b.id, teacher_id=teacher_meera.id)
    subj_chem = Subject(name="Chemistry", class_id=class_10b.id, teacher_id=teacher_vikram.id)
    db.add_all([subj_math, subj_physics, subj_cs, subj_english, subj_chem])
    db.flush()

    students: list[Student] = []
    for idx, (name, email, roll_no) in enumerate(student_users):
        u = User(
            name=name,
            email=email,
            password_hash=hash_password("Student@123"),
            role=UserRole.STUDENT,
        )
        db.add(u)
        db.flush()

        target_class = class_10a if idx < 4 else class_10b
        student = Student(user_id=u.id, roll_no=roll_no, class_id=target_class.id)
        db.add(student)
        db.flush()
        students.append(student)

        subjects_for_class = (
            [subj_math, subj_physics, subj_cs] if idx < 4 else [subj_english, subj_chem]
        )
        for subj in subjects_for_class:
            db.add(StudentSubject(student_id=student.id, subject_id=subj.id))

    exam_1 = Exam(name="Unit Test 1", date=date(2026, 8, 18), max_marks=100)
    exam_2 = Exam(name="Midterm Exam", date=date(2026, 10, 14), max_marks=100)
    exam_3 = Exam(name="Final Assessment", date=date(2026, 12, 10), max_marks=100)
    db.add_all([exam_1, exam_2, exam_3])
    db.flush()

    # Marks matrix for 10-A students (Aarav, Riya, Kabir, Diya) across 3 exams & 3 subjects
    # Note: Kabir scores below 60% to make teacher threshold analytics immediately informative
    marks_10a = {
        0: {  # Aarav Mehta (trending upward: 78 -> 85 -> 92)
            exam_1.id: {subj_math.id: 76, subj_physics.id: 74, subj_cs.id: 84},
            exam_2.id: {subj_math.id: 83, subj_physics.id: 82, subj_cs.id: 90},
            exam_3.id: {subj_math.id: 91, subj_physics.id: 89, subj_cs.id: 96},
        },
        1: {  # Riya Kapoor (top scorer ~93%)
            exam_1.id: {subj_math.id: 92, subj_physics.id: 88, subj_cs.id: 94},
            exam_2.id: {subj_math.id: 94, subj_physics.id: 91, subj_cs.id: 96},
            exam_3.id: {subj_math.id: 95, subj_physics.id: 92, subj_cs.id: 97},
        },
        2: {  # Kabir Patel (~51%, below 60% threshold)
            exam_1.id: {subj_math.id: 48, subj_physics.id: 45, subj_cs.id: 56},
            exam_2.id: {subj_math.id: 52, subj_physics.id: 49, subj_cs.id: 58},
            exam_3.id: {subj_math.id: 54, subj_physics.id: 50, subj_cs.id: 55},
        },
        3: {  # Diya Rao (~75%)
            exam_1.id: {subj_math.id: 72, subj_physics.id: 70, subj_cs.id: 78},
            exam_2.id: {subj_math.id: 75, subj_physics.id: 74, subj_cs.id: 80},
            exam_3.id: {subj_math.id: 77, subj_physics.id: 76, subj_cs.id: 82},
        },
    }

    for student_idx, exam_map in marks_10a.items():
        student = students[student_idx]
        for eid, subj_map in exam_map.items():
            for sid, score in subj_map.items():
                db.add(
                    Mark(
                        student_id=student.id,
                        subject_id=sid,
                        exam_id=eid,
                        marks_obtained=float(score),
                    )
                )

    # Marks for 10-B students
    marks_10b = {
        4: {
            exam_1.id: {subj_english.id: 81, subj_chem.id: 79},
            exam_2.id: {subj_english.id: 84, subj_chem.id: 82},
            exam_3.id: {subj_english.id: 88, subj_chem.id: 85},
        },
        5: {
            exam_1.id: {subj_english.id: 68, subj_chem.id: 64},
            exam_2.id: {subj_english.id: 71, subj_chem.id: 67},
            exam_3.id: {subj_english.id: 74, subj_chem.id: 72},
        },
    }
    for student_idx, exam_map in marks_10b.items():
        student = students[student_idx]
        for eid, subj_map in exam_map.items():
            for sid, score in subj_map.items():
                db.add(
                    Mark(
                        student_id=student.id,
                        subject_id=sid,
                        exam_id=eid,
                        marks_obtained=float(score),
                    )
                )

    # Attendance records over 5 dates
    att_dates = [
        date(2026, 12, 14),
        date(2026, 12, 15),
        date(2026, 12, 16),
        date(2026, 12, 17),
        date(2026, 12, 18),
    ]
    for d_idx, att_date in enumerate(att_dates):
        for s_idx in range(4):
            st = students[s_idx]
            for subj in (subj_math, subj_physics, subj_cs):
                if s_idx == 2 and d_idx in (1, 3):
                    st_status = AttendanceStatus.ABSENT
                elif s_idx == 0 and d_idx == 2 and subj.id == subj_physics.id:
                    st_status = AttendanceStatus.LATE
                elif s_idx == 3 and d_idx == 4 and subj.id == subj_math.id:
                    st_status = AttendanceStatus.ABSENT
                else:
                    st_status = AttendanceStatus.PRESENT
                db.add(
                    Attendance(
                        student_id=st.id,
                        subject_id=subj.id,
                        date=att_date,
                        status=st_status,
                    )
                )
        for s_idx in (4, 5):
            st = students[s_idx]
            for subj in (subj_english, subj_chem):
                st_status = (
                    AttendanceStatus.ABSENT
                    if (s_idx == 5 and d_idx == 2 and subj.id == subj_chem.id)
                    else AttendanceStatus.PRESENT
                )
                db.add(
                    Attendance(
                        student_id=st.id,
                        subject_id=subj.id,
                        date=att_date,
                        status=st_status,
                    )
                )

    db.commit()
    return True


if __name__ == "__main__":
    with SessionLocal() as session:
        created = seed_demo_data(session)
        print("Demo data seeded." if created else "Database already contains users; skipping seed.")
