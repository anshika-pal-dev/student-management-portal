from collections import defaultdict

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from ..models import (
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
from ..schemas import (
    AdminOverviewResponse,
    AttendanceRecordOut,
    ClassAnalyticsResponse,
    ClassOverviewRow,
    ExamTimelinePoint,
    MarkOut,
    ReportCardResponse,
    StudentAttendanceResponse,
    StudentOut,
    StudentPerformanceRow,
    SubjectAttendanceSummary,
    SubjectBrief,
    SubjectReportSummary,
)


def calculate_letter_grade(percentage: float) -> str:
    if percentage >= 90:
        return "A+"
    if percentage >= 80:
        return "A"
    if percentage >= 70:
        return "B+"
    if percentage >= 60:
        return "B"
    if percentage >= 50:
        return "C"
    if percentage >= 40:
        return "D"
    return "F"


def compute_attendance_rate(records: list[Attendance]) -> float:
    if not records:
        return 0.0
    attended = sum(
        1 for r in records if r.status in (AttendanceStatus.PRESENT, AttendanceStatus.LATE)
    )
    return round((attended / len(records)) * 100, 1)


def serialize_student(student: Student) -> StudentOut:
    subject_list = [
        SubjectBrief(
            id=link.subject.id,
            name=link.subject.name,
            teacher_name=link.subject.teacher.name if link.subject.teacher else None,
        )
        for link in student.enrolled_subjects
        if link.subject is not None
    ]
    subject_list.sort(key=lambda item: item.name)
    return StudentOut(
        id=student.id,
        user_id=student.user_id,
        name=student.user.name,
        email=student.user.email,
        roll_no=student.roll_no,
        class_id=student.class_id,
        class_name=student.school_class.name if student.school_class else None,
        subjects=subject_list,
    )


def load_student_with_relations(db: Session, student_id: int) -> Student | None:
    stmt = (
        select(Student)
        .options(
            joinedload(Student.user),
            joinedload(Student.school_class),
            joinedload(Student.enrolled_subjects)
            .joinedload(StudentSubject.subject)
            .joinedload(Subject.teacher),
        )
        .where(Student.id == student_id)
    )
    return db.scalars(stmt).unique().first()


def ensure_student_access(current_user: User, student: Student, db: Session) -> None:
    """Ensure Admin, an assigned Teacher, or the Student themselves can access this record."""
    if current_user.role == UserRole.ADMIN:
        return

    if current_user.role == UserRole.STUDENT:
        if current_user.student_profile and current_user.student_profile.id == student.id:
            return
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students can only access their own academic records.",
        )

    if current_user.role == UserRole.TEACHER:
        teaches_class = (
            student.class_id is not None
            and db.scalar(
                select(Subject.id).where(
                    Subject.teacher_id == current_user.id,
                    Subject.class_id == student.class_id,
                )
            )
            is not None
        )
        teaches_enrolled = (
            db.scalar(
                select(StudentSubject.id)
                .join(Subject, StudentSubject.subject_id == Subject.id)
                .where(
                    StudentSubject.student_id == student.id,
                    Subject.teacher_id == current_user.id,
                )
            )
            is not None
        )
        if teaches_class or teaches_enrolled:
            return
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not assigned to teach this student.",
        )


def get_student_marks_out(db: Session, student_id: int) -> list[MarkOut]:
    stmt = (
        select(Mark)
        .options(
            joinedload(Mark.student).joinedload(Student.user),
            joinedload(Mark.subject),
            joinedload(Mark.exam),
        )
        .where(Mark.student_id == student_id)
        .order_by(Mark.exam_id.asc(), Mark.subject_id.asc())
    )
    marks = db.scalars(stmt).unique().all()
    result: list[MarkOut] = []
    for m in marks:
        pct = round((m.marks_obtained / m.exam.max_marks) * 100, 1) if m.exam.max_marks else 0.0
        result.append(
            MarkOut(
                id=m.id,
                student_id=m.student_id,
                student_name=m.student.user.name,
                roll_no=m.student.roll_no,
                subject_id=m.subject_id,
                subject_name=m.subject.name,
                exam_id=m.exam_id,
                exam_name=m.exam.name,
                exam_date=m.exam.date,
                max_marks=m.exam.max_marks,
                marks_obtained=m.marks_obtained,
                percentage=pct,
            )
        )
    result.sort(key=lambda item: (item.exam_date, item.subject_name))
    return result


def get_student_attendance_out(db: Session, student_id: int) -> StudentAttendanceResponse:
    stmt = (
        select(Attendance)
        .options(
            joinedload(Attendance.student).joinedload(Student.user),
            joinedload(Attendance.subject),
        )
        .where(Attendance.student_id == student_id)
        .order_by(Attendance.date.desc(), Attendance.subject_id.asc())
    )
    records = db.scalars(stmt).unique().all()

    present_count = sum(1 for r in records if r.status == AttendanceStatus.PRESENT)
    late_count = sum(1 for r in records if r.status == AttendanceStatus.LATE)
    absent_count = sum(1 for r in records if r.status == AttendanceStatus.ABSENT)
    overall_rate = compute_attendance_rate(records)

    by_subject_map: dict[int, list[Attendance]] = defaultdict(list)
    subject_names: dict[int, str] = {}
    for r in records:
        by_subject_map[r.subject_id].append(r)
        subject_names[r.subject_id] = r.subject.name

    by_subject = [
        SubjectAttendanceSummary(
            subject_id=sid,
            subject_name=subject_names[sid],
            total=len(sub_records),
            present=sum(1 for r in sub_records if r.status == AttendanceStatus.PRESENT),
            late=sum(1 for r in sub_records if r.status == AttendanceStatus.LATE),
            absent=sum(1 for r in sub_records if r.status == AttendanceStatus.ABSENT),
            attendance_rate_pct=compute_attendance_rate(sub_records),
        )
        for sid, sub_records in sorted(by_subject_map.items(), key=lambda kv: subject_names[kv[0]])
    ]

    record_items = [
        AttendanceRecordOut(
            id=r.id,
            student_id=r.student_id,
            student_name=r.student.user.name,
            subject_id=r.subject_id,
            subject_name=r.subject.name,
            date=r.date,
            status=r.status,
        )
        for r in records
    ]

    return StudentAttendanceResponse(
        student_id=student_id,
        total_classes=len(records),
        present=present_count,
        late=late_count,
        absent=absent_count,
        attendance_rate_pct=overall_rate,
        by_subject=by_subject,
        records=record_items,
    )


def build_report_card(db: Session, student: Student) -> ReportCardResponse:
    student_out = serialize_student(student)
    marks_out = get_student_marks_out(db, student.id)
    attendance_out = get_student_attendance_out(db, student.id)

    overall_obtained = round(sum(m.marks_obtained for m in marks_out), 2)
    overall_max = round(sum(m.max_marks for m in marks_out), 2)
    overall_pct = round((overall_obtained / overall_max) * 100, 1) if overall_max > 0 else 0.0

    # Group by subject
    subject_marks: dict[int, list[MarkOut]] = defaultdict(list)
    for m in marks_out:
        subject_marks[m.subject_id].append(m)

    att_by_subject = {item.subject_id: item.attendance_rate_pct for item in attendance_out.by_subject}
    teacher_by_subject = {s.id: s.teacher_name for s in student_out.subjects}
    name_by_subject = {s.id: s.name for s in student_out.subjects}
    for m in marks_out:
        name_by_subject.setdefault(m.subject_id, m.subject_name)

    subject_ids = sorted(
        set(name_by_subject.keys()) | set(subject_marks.keys()),
        key=lambda sid: name_by_subject.get(sid, ""),
    )

    subject_summaries: list[SubjectReportSummary] = []
    for sid in subject_ids:
        sub_marks = subject_marks.get(sid, [])
        tot_obt = round(sum(m.marks_obtained for m in sub_marks), 2)
        tot_max = round(sum(m.max_marks for m in sub_marks), 2)
        avg_pct = round((tot_obt / tot_max) * 100, 1) if tot_max > 0 else 0.0
        subject_summaries.append(
            SubjectReportSummary(
                subject_id=sid,
                subject_name=name_by_subject.get(sid, f"Subject #{sid}"),
                teacher_name=teacher_by_subject.get(sid),
                exams_taken=len(sub_marks),
                total_obtained=tot_obt,
                total_max=tot_max,
                average_pct=avg_pct,
                grade=calculate_letter_grade(avg_pct) if sub_marks else "N/A",
                attendance_rate_pct=att_by_subject.get(sid, 0.0),
            )
        )

    # Group by exam for timeline chart
    exam_groups: dict[int, list[MarkOut]] = defaultdict(list)
    for m in marks_out:
        exam_groups[m.exam_id].append(m)

    exam_timeline: list[ExamTimelinePoint] = []
    for eid, ex_marks in exam_groups.items():
        tot_obt = round(sum(m.marks_obtained for m in ex_marks), 2)
        tot_max = round(sum(m.max_marks for m in ex_marks), 2)
        pct = round((tot_obt / tot_max) * 100, 1) if tot_max > 0 else 0.0
        exam_timeline.append(
            ExamTimelinePoint(
                exam_id=eid,
                exam_name=ex_marks[0].exam_name,
                exam_date=ex_marks[0].exam_date,
                total_obtained=tot_obt,
                total_max=tot_max,
                percentage=pct,
            )
        )
    exam_timeline.sort(key=lambda pt: pt.exam_date)

    return ReportCardResponse(
        student=student_out,
        overall_obtained=overall_obtained,
        overall_max=overall_max,
        overall_percentage=overall_pct,
        overall_grade=calculate_letter_grade(overall_pct) if marks_out else "N/A",
        attendance_rate_pct=attendance_out.attendance_rate_pct,
        subject_summaries=subject_summaries,
        exam_timeline=exam_timeline,
        marks=marks_out,
    )


def build_class_analytics(
    db: Session,
    school_class: SchoolClass,
    threshold_pct: float = 60.0,
    exam_id: int | None = None,
    subject_id: int | None = None,
) -> ClassAnalyticsResponse:
    students = db.scalars(
        select(Student)
        .options(joinedload(Student.user))
        .where(Student.class_id == school_class.id)
        .order_by(Student.roll_no.asc())
    ).unique().all()

    student_ids = [s.id for s in students]
    if not student_ids:
        return ClassAnalyticsResponse(
            class_id=school_class.id,
            class_name=school_class.name,
            year=school_class.year,
            threshold_pct=threshold_pct,
            total_students=0,
            class_average_pct=0.0,
            attendance_rate_pct=0.0,
            top_scorer=None,
            students_below_threshold=[],
            student_rankings=[],
        )

    mark_stmt = (
        select(Mark)
        .options(joinedload(Mark.exam))
        .where(Mark.student_id.in_(student_ids))
    )
    if exam_id is not None:
        mark_stmt = mark_stmt.where(Mark.exam_id == exam_id)
    if subject_id is not None:
        mark_stmt = mark_stmt.where(Mark.subject_id == subject_id)
    marks = db.scalars(mark_stmt).unique().all()

    att_stmt = select(Attendance).where(Attendance.student_id.in_(student_ids))
    if subject_id is not None:
        att_stmt = att_stmt.where(Attendance.subject_id == subject_id)
    att_records = db.scalars(att_stmt).all()

    marks_by_student: dict[int, list[Mark]] = defaultdict(list)
    for m in marks:
        marks_by_student[m.student_id].append(m)

    att_by_student: dict[int, list[Attendance]] = defaultdict(list)
    for a in att_records:
        att_by_student[a.student_id].append(a)

    rows: list[StudentPerformanceRow] = []
    for s in students:
        s_marks = marks_by_student.get(s.id, [])
        tot_obt = round(sum(m.marks_obtained for m in s_marks), 2)
        tot_max = round(sum(m.exam.max_marks for m in s_marks), 2)
        avg_pct = round((tot_obt / tot_max) * 100, 1) if tot_max > 0 else 0.0
        rows.append(
            StudentPerformanceRow(
                student_id=s.id,
                name=s.user.name,
                roll_no=s.roll_no,
                average_pct=avg_pct,
                total_obtained=tot_obt,
                total_max=tot_max,
                attendance_rate_pct=compute_attendance_rate(att_by_student.get(s.id, [])),
            )
        )

    rows_with_marks = [r for r in rows if r.total_max > 0]
    rankings = sorted(rows, key=lambda r: (-r.average_pct, r.roll_no))
    top_scorer = max(rows_with_marks, key=lambda r: r.average_pct) if rows_with_marks else None
    below_threshold = [r for r in rankings if r.total_max > 0 and r.average_pct < threshold_pct]

    class_avg = (
        round(sum(r.average_pct for r in rows_with_marks) / len(rows_with_marks), 1)
        if rows_with_marks
        else 0.0
    )

    return ClassAnalyticsResponse(
        class_id=school_class.id,
        class_name=school_class.name,
        year=school_class.year,
        threshold_pct=threshold_pct,
        total_students=len(students),
        class_average_pct=class_avg,
        attendance_rate_pct=compute_attendance_rate(att_records),
        top_scorer=top_scorer,
        students_below_threshold=below_threshold,
        student_rankings=rankings,
    )


def build_admin_overview(db: Session) -> AdminOverviewResponse:
    total_students = len(db.scalars(select(Student.id)).all())
    total_teachers = len(db.scalars(select(User.id).where(User.role == UserRole.TEACHER)).all())
    classes = db.scalars(
        select(SchoolClass)
        .options(joinedload(SchoolClass.students), joinedload(SchoolClass.subjects))
        .order_by(SchoolClass.year.desc(), SchoolClass.name.asc())
    ).unique().all()
    total_subjects = len(db.scalars(select(Subject.id)).all())
    total_exams = len(db.scalars(select(Exam.id)).all())

    all_marks = db.scalars(select(Mark).options(joinedload(Mark.exam))).unique().all()
    total_obt = sum(m.marks_obtained for m in all_marks)
    total_max = sum(m.exam.max_marks for m in all_marks)
    overall_avg = round((total_obt / total_max) * 100, 1) if total_max > 0 else 0.0

    all_att = db.scalars(select(Attendance)).all()
    overall_att_rate = compute_attendance_rate(all_att)

    class_breakdown: list[ClassOverviewRow] = []
    for cls in classes:
        cls_student_ids = [s.id for s in cls.students]
        cls_marks = [m for m in all_marks if m.student_id in cls_student_ids]
        c_obt = sum(m.marks_obtained for m in cls_marks)
        c_max = sum(m.exam.max_marks for m in cls_marks)
        c_avg = round((c_obt / c_max) * 100, 1) if c_max > 0 else 0.0
        cls_att = [a for a in all_att if a.student_id in cls_student_ids]
        class_breakdown.append(
            ClassOverviewRow(
                id=cls.id,
                name=cls.name,
                year=cls.year,
                student_count=len(cls.students),
                subject_count=len(cls.subjects),
                average_marks_pct=c_avg,
                attendance_rate_pct=compute_attendance_rate(cls_att),
            )
        )

    return AdminOverviewResponse(
        total_students=total_students,
        total_teachers=total_teachers,
        total_classes=len(classes),
        total_subjects=total_subjects,
        total_exams=total_exams,
        average_marks_pct=overall_avg,
        attendance_rate_pct=overall_att_rate,
        class_breakdown=class_breakdown,
    )
