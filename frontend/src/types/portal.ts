export type UserRole = 'admin' | 'teacher' | 'student';
export type AttendanceStatus = 'present' | 'absent' | 'late';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  student_id: number | null;
  roll_no: string | null;
  class_id: number | null;
  class_name: string | null;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
}

export interface SubjectBrief {
  id: number;
  name: string;
  teacher_name: string | null;
}

export interface Student {
  id: number;
  user_id: number;
  name: string;
  email: string;
  roll_no: string;
  class_id: number | null;
  class_name: string | null;
  subjects: SubjectBrief[];
}

export interface Teacher {
  id: number;
  name: string;
  email: string;
  subject_count: number;
}

export interface SchoolClass {
  id: number;
  name: string;
  year: number;
  student_count: number;
  subject_count: number;
}

export interface Subject {
  id: number;
  name: string;
  class_id: number;
  class_name: string | null;
  teacher_id: number | null;
  teacher_name: string | null;
}

export interface Exam {
  id: number;
  name: string;
  date: string;
  max_marks: number;
}

export interface MarkRecord {
  id: number;
  student_id: number;
  student_name: string;
  roll_no: string;
  subject_id: number;
  subject_name: string;
  exam_id: number;
  exam_name: string;
  exam_date: string;
  max_marks: number;
  marks_obtained: number;
  percentage: number;
}

export interface AttendanceRecord {
  id: number;
  student_id: number;
  student_name: string;
  subject_id: number;
  subject_name: string;
  date: string;
  status: AttendanceStatus;
}

export interface SubjectAttendanceSummary {
  subject_id: number;
  subject_name: string;
  total: number;
  present: number;
  late: number;
  absent: number;
  attendance_rate_pct: number;
}

export interface StudentAttendanceResponse {
  student_id: number;
  total_classes: number;
  present: number;
  late: number;
  absent: number;
  attendance_rate_pct: number;
  by_subject: SubjectAttendanceSummary[];
  records: AttendanceRecord[];
}

export interface SubjectReportSummary {
  subject_id: number;
  subject_name: string;
  teacher_name: string | null;
  exams_taken: number;
  total_obtained: number;
  total_max: number;
  average_pct: number;
  grade: string;
  attendance_rate_pct: number;
}

export interface ExamTimelinePoint {
  exam_id: number;
  exam_name: string;
  exam_date: string;
  total_obtained: number;
  total_max: number;
  percentage: number;
}

export interface ReportCardResponse {
  student: Student;
  overall_obtained: number;
  overall_max: number;
  overall_percentage: number;
  overall_grade: string;
  attendance_rate_pct: number;
  subject_summaries: SubjectReportSummary[];
  exam_timeline: ExamTimelinePoint[];
  marks: MarkRecord[];
}

export interface StudentPerformanceRow {
  student_id: number;
  name: string;
  roll_no: string;
  average_pct: number;
  total_obtained: number;
  total_max: number;
  attendance_rate_pct: number;
}

export interface ClassAnalyticsResponse {
  class_id: number;
  class_name: string;
  year: number;
  threshold_pct: number;
  total_students: number;
  class_average_pct: number;
  attendance_rate_pct: number;
  top_scorer: StudentPerformanceRow | null;
  students_below_threshold: StudentPerformanceRow[];
  student_rankings: StudentPerformanceRow[];
}

export interface ClassOverviewRow {
  id: number;
  name: string;
  year: number;
  student_count: number;
  subject_count: number;
  average_marks_pct: number;
  attendance_rate_pct: number;
}

export interface AdminOverviewResponse {
  total_students: number;
  total_teachers: number;
  total_classes: number;
  total_subjects: number;
  total_exams: number;
  average_marks_pct: number;
  attendance_rate_pct: number;
  class_breakdown: ClassOverviewRow[];
}
