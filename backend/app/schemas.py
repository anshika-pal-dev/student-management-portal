from datetime import date as dt_date

from pydantic import BaseModel, EmailStr, Field

from .models import AttendanceStatus, UserRole


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=4, max_length=72)


class AuthUserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: UserRole
    student_id: int | None = None
    roll_no: str | None = None
    class_id: int | None = None
    class_name: str | None = None


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AuthUserOut


# --- Teacher schemas ---
class TeacherCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)


class TeacherUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=6, max_length=72)


class TeacherOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    subject_count: int = 0


# --- Class schemas ---
class ClassCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    year: int = Field(ge=2000, le=2100)


class ClassUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    year: int | None = Field(default=None, ge=2000, le=2100)


class ClassOut(BaseModel):
    id: int
    name: str
    year: int
    student_count: int = 0
    subject_count: int = 0


# --- Subject schemas ---
class SubjectCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    class_id: int
    teacher_id: int | None = None


class SubjectUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    class_id: int | None = None
    teacher_id: int | None = None


class SubjectOut(BaseModel):
    id: int
    name: str
    class_id: int
    class_name: str | None = None
    teacher_id: int | None = None
    teacher_name: str | None = None


# --- Student schemas ---
class StudentCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)
    roll_no: str = Field(min_length=1, max_length=40)
    class_id: int | None = None
    subject_ids: list[int] | None = None


class StudentUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=6, max_length=72)
    roll_no: str | None = Field(default=None, min_length=1, max_length=40)
    class_id: int | None = None
    subject_ids: list[int] | None = None


class StudentSubjectAssign(BaseModel):
    class_id: int | None = None
    subject_ids: list[int]


class SubjectBrief(BaseModel):
    id: int
    name: str
    teacher_name: str | None = None


class StudentOut(BaseModel):
    id: int
    user_id: int
    name: str
    email: EmailStr
    roll_no: str
    class_id: int | None = None
    class_name: str | None = None
    subjects: list[SubjectBrief] = []


# --- Exam schemas ---
class ExamCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    date: dt_date
    max_marks: float = Field(gt=0, le=1000)


class ExamUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    date: dt_date | None = None
    max_marks: float | None = Field(default=None, gt=0, le=1000)


class ExamOut(BaseModel):
    id: int
    name: str
    date: dt_date
    max_marks: float


# --- Marks schemas ---
class MarkEntryIn(BaseModel):
    student_id: int
    subject_id: int
    exam_id: int
    marks_obtained: float = Field(ge=0)


class MarkBulkIn(BaseModel):
    entries: list[MarkEntryIn] = Field(min_length=1)


class MarkOut(BaseModel):
    id: int
    student_id: int
    student_name: str
    roll_no: str
    subject_id: int
    subject_name: str
    exam_id: int
    exam_name: str
    exam_date: dt_date
    max_marks: float
    marks_obtained: float
    percentage: float


# --- Attendance schemas ---
class AttendanceEntryIn(BaseModel):
    student_id: int
    subject_id: int
    date: dt_date
    status: AttendanceStatus


class AttendanceBulkItem(BaseModel):
    student_id: int
    status: AttendanceStatus


class AttendanceBulkIn(BaseModel):
    subject_id: int
    date: dt_date
    entries: list[AttendanceBulkItem] = Field(min_length=1)


class AttendanceRecordOut(BaseModel):
    id: int
    student_id: int
    student_name: str
    subject_id: int
    subject_name: str
    date: dt_date
    status: AttendanceStatus


class SubjectAttendanceSummary(BaseModel):
    subject_id: int
    subject_name: str
    total: int
    present: int
    late: int
    absent: int
    attendance_rate_pct: float


class StudentAttendanceResponse(BaseModel):
    student_id: int
    total_classes: int
    present: int
    late: int
    absent: int
    attendance_rate_pct: float
    by_subject: list[SubjectAttendanceSummary]
    records: list[AttendanceRecordOut]


# --- Report Card & Analytics schemas ---
class SubjectReportSummary(BaseModel):
    subject_id: int
    subject_name: str
    teacher_name: str | None = None
    exams_taken: int
    total_obtained: float
    total_max: float
    average_pct: float
    grade: str
    attendance_rate_pct: float


class ExamTimelinePoint(BaseModel):
    exam_id: int
    exam_name: str
    exam_date: dt_date
    total_obtained: float
    total_max: float
    percentage: float


class ReportCardResponse(BaseModel):
    student: StudentOut
    overall_obtained: float
    overall_max: float
    overall_percentage: float
    overall_grade: str
    attendance_rate_pct: float
    subject_summaries: list[SubjectReportSummary]
    exam_timeline: list[ExamTimelinePoint]
    marks: list[MarkOut]


class StudentPerformanceRow(BaseModel):
    student_id: int
    name: str
    roll_no: str
    average_pct: float
    total_obtained: float
    total_max: float
    attendance_rate_pct: float


class ClassAnalyticsResponse(BaseModel):
    class_id: int
    class_name: str
    year: int
    threshold_pct: float
    total_students: int
    class_average_pct: float
    attendance_rate_pct: float
    top_scorer: StudentPerformanceRow | None = None
    students_below_threshold: list[StudentPerformanceRow]
    student_rankings: list[StudentPerformanceRow]


class ClassOverviewRow(BaseModel):
    id: int
    name: str
    year: int
    student_count: int
    subject_count: int
    average_marks_pct: float
    attendance_rate_pct: float


class AdminOverviewResponse(BaseModel):
    total_students: int
    total_teachers: int
    total_classes: int
    total_subjects: int
    total_exams: int
    average_marks_pct: float
    attendance_rate_pct: float
    class_breakdown: list[ClassOverviewRow]
