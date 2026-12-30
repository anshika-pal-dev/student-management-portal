import { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Download,
  FileText,
  GraduationCap,
  Loader2,
} from 'lucide-react';
import { PerformanceChart } from '../components/PerformanceChart';
import { StatCard } from '../components/StatCard';
import { apiRequest, downloadReportCardPdf } from '../services/api';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { showBanner } from '../store/uiSlice';
import type { ReportCardResponse, StudentAttendanceResponse } from '../types/portal';

export function StudentDashboard() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.auth.token);
  const user = useAppSelector((state) => state.auth.user);

  const [loading, setLoading] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [reportCard, setReportCard] = useState<ReportCardResponse | null>(null);
  const [attendance, setAttendance] = useState<StudentAttendanceResponse | null>(null);

  const loadStudentData = useCallback(async () => {
    if (!token || !user?.student_id) return;
    setLoading(true);
    try {
      const [rc, att] = await Promise.all([
        apiRequest<ReportCardResponse>(`/students/${user.student_id}/report-card`, {}, token),
        apiRequest<StudentAttendanceResponse>(`/students/${user.student_id}/attendance`, {}, token),
      ]);
      setReportCard(rc);
      setAttendance(att);
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to load your academic records.',
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [token, user?.student_id, dispatch]);

  useEffect(() => {
    loadStudentData();
  }, [loadStudentData]);

  async function handleDownloadPdf() {
    if (!token || !user?.student_id) return;
    setDownloadingPdf(true);
    try {
      await downloadReportCardPdf(user.student_id, user.roll_no || 'student', token);
      dispatch(showBanner({ kind: 'success', text: 'Report card PDF downloaded.' }));
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Could not download report card PDF.',
        }),
      );
    } finally {
      setDownloadingPdf(false);
    }
  }

  if (loading && !reportCard) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={28} className="animate-spin text-sky-600" />
      </div>
    );
  }

  if (!reportCard) return null;

  return (
    <div className="space-y-6">
      {/* Header Banner with PDF Download */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-sky-600 via-indigo-600 to-indigo-800 p-6 text-white shadow-lg sm:flex-row sm:items-center sm:p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-100">
            Student Academic Portal
          </p>
          <h2 className="mt-1 text-2xl font-extrabold">{reportCard.student.name}</h2>
          <p className="mt-1 text-sm text-sky-100">
            Roll {reportCard.student.roll_no} · {reportCard.student.class_name || 'Unassigned Class'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloadingPdf}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-bold text-indigo-700 shadow-sm transition hover:bg-sky-50 disabled:opacity-60"
        >
          {downloadingPdf ? (
            <Loader2 size={17} className="animate-spin" />
          ) : (
            <Download size={17} />
          )}
          <span>{downloadingPdf ? 'Generating PDF...' : 'Download Report Card (PDF)'}</span>
        </button>
      </div>

      {/* KPI summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Overall Average"
          value={`${reportCard.overall_percentage.toFixed(1)}%`}
          subtext={`${reportCard.overall_obtained.toFixed(0)} / ${reportCard.overall_max.toFixed(0)} marks`}
          icon={Award}
          accentClasses="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
        />
        <StatCard
          label="Overall Grade"
          value={reportCard.overall_grade}
          subtext="Cumulative assessment"
          icon={GraduationCap}
          accentClasses="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
        />
        <StatCard
          label="Attendance Rate"
          value={`${reportCard.attendance_rate_pct.toFixed(1)}%`}
          subtext={
            attendance
              ? `${attendance.present} present · ${attendance.late} late · ${attendance.absent} absent`
              : ''
          }
          icon={CalendarCheck}
          accentClasses="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
        />
        <StatCard
          label="Enrolled Subjects"
          value={reportCard.subject_summaries.length}
          subtext={`${reportCard.marks.length} exam entries recorded`}
          icon={BookOpen}
          accentClasses="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
      </div>

      {/* Performance Chart Over Time */}
      <PerformanceChart timeline={reportCard.exam_timeline} />

      {/* Subject-wise Report Card + Attendance */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold">
            <FileText size={18} className="text-indigo-500" />
            Report Card Summary
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-3 font-semibold">Subject</th>
                  <th className="pb-3 font-semibold">Teacher</th>
                  <th className="pb-3 font-semibold">Score</th>
                  <th className="pb-3 font-semibold">Avg %</th>
                  <th className="pb-3 font-semibold">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {reportCard.subject_summaries.map((sub) => (
                  <tr key={sub.subject_id}>
                    <td className="py-3 font-semibold">{sub.subject_name}</td>
                    <td className="py-3 text-xs text-slate-500">{sub.teacher_name || 'TBA'}</td>
                    <td className="py-3 tabular-nums">
                      {sub.total_obtained.toFixed(0)}/{sub.total_max.toFixed(0)}
                    </td>
                    <td className="py-3 font-bold text-sky-600 tabular-nums dark:text-sky-400">
                      {sub.average_pct.toFixed(1)}%
                    </td>
                    <td className="py-3">
                      <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                        {sub.grade}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Attendance by Subject */}
        <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 flex items-center gap-2 text-base font-bold">
            <CalendarCheck size={18} className="text-emerald-500" />
            Attendance by Subject
          </h3>
          <div className="space-y-4">
            {attendance?.by_subject.map((sub) => (
              <div key={sub.subject_id}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {sub.subject_name}
                  </span>
                  <span className="font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                    {sub.attendance_rate_pct.toFixed(1)}% ({sub.present + sub.late}/{sub.total})
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500"
                    style={{ width: `${Math.min(100, sub.attendance_rate_pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Detailed Exam Marks */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-base font-bold">Detailed Exam Marks</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="pb-3 font-semibold">Exam</th>
                <th className="pb-3 font-semibold">Date</th>
                <th className="pb-3 font-semibold">Subject</th>
                <th className="pb-3 font-semibold">Score</th>
                <th className="pb-3 font-semibold">Percentage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {reportCard.marks.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 font-semibold">{m.exam_name}</td>
                  <td className="py-3 text-xs text-slate-500">{m.exam_date}</td>
                  <td className="py-3">{m.subject_name}</td>
                  <td className="py-3 tabular-nums">
                    {m.marks_obtained} / {m.max_marks}
                  </td>
                  <td className="py-3 font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                    {m.percentage.toFixed(1)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
