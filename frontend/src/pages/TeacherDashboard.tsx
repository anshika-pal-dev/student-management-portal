import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  ClipboardEdit,
  Loader2,
  Trophy,
  Users,
} from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { apiRequest } from '../services/api';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { showBanner } from '../store/uiSlice';
import { useHashTabRoute } from '../utils/routing';
import type {
  AttendanceRecord,
  AttendanceStatus,
  ClassAnalyticsResponse,
  Exam,
  MarkRecord,
  SchoolClass,
  Student,
  Subject,
} from '../types/portal';

type TeacherTab = 'analytics' | 'marks' | 'attendance';

const TEACHER_ROUTE_TO_TAB: Record<string, TeacherTab> = {
  '/teacher': 'analytics',
  '/teacher/analytics': 'analytics',
  '/teacher/marks': 'marks',
  '/teacher/attendance': 'attendance',
};

const TEACHER_TAB_TO_ROUTE: Record<TeacherTab, string> = {
  analytics: '/teacher/analytics',
  marks: '/teacher/marks',
  attendance: '/teacher/attendance',
};

export function TeacherDashboard() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.auth.token);

  const [tab, setTab] = useHashTabRoute<TeacherTab>(
    TEACHER_ROUTE_TO_TAB,
    TEACHER_TAB_TO_ROUTE,
    'analytics',
  );
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);
  const [classStudents, setClassStudents] = useState<Student[]>([]);
  const [analytics, setAnalytics] = useState<ClassAnalyticsResponse | null>(null);
  const [threshold, setThreshold] = useState<number>(60);

  // Marks entry state
  const [markSubjectId, setMarkSubjectId] = useState<number | null>(null);
  const [markExamId, setMarkExamId] = useState<number | null>(null);
  const [markDrafts, setMarkDrafts] = useState<Record<number, string>>({});
  const [savingMarks, setSavingMarks] = useState(false);

  // Attendance entry state
  const [attSubjectId, setAttSubjectId] = useState<number | null>(null);
  const [attDate, setAttDate] = useState<string>('2026-12-18');
  const [attDrafts, setAttDrafts] = useState<Record<number, AttendanceStatus>>({});
  const [savingAtt, setSavingAtt] = useState(false);

  const loadBootstrap = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [cls, sub, ex] = await Promise.all([
        apiRequest<SchoolClass[]>('/classes', {}, token),
        apiRequest<Subject[]>('/subjects', {}, token),
        apiRequest<Exam[]>('/exams', {}, token),
      ]);
      setClasses(cls);
      setSubjects(sub);
      setExams(ex);
      if (cls.length > 0 && selectedClassId === null) {
        setSelectedClassId(cls[0].id);
      }
      if (ex.length > 0 && markExamId === null) {
        setMarkExamId(ex[0].id);
      }
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to load teacher classes.',
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [token, dispatch, selectedClassId, markExamId]);

  useEffect(() => {
    loadBootstrap();
  }, [loadBootstrap]);

  const classSubjects = subjects.filter((s) => s.class_id === selectedClassId);

  useEffect(() => {
    if (classSubjects.length > 0) {
      if (!classSubjects.some((s) => s.id === markSubjectId)) {
        setMarkSubjectId(classSubjects[0].id);
      }
      if (!classSubjects.some((s) => s.id === attSubjectId)) {
        setAttSubjectId(classSubjects[0].id);
      }
    }
  }, [selectedClassId, classSubjects, markSubjectId, attSubjectId]);

  const loadClassContext = useCallback(async () => {
    if (!token || selectedClassId === null) return;
    try {
      const [studentsRes, analyticsRes] = await Promise.all([
        apiRequest<Student[]>(`/classes/${selectedClassId}/students`, {}, token),
        apiRequest<ClassAnalyticsResponse>(
          `/classes/${selectedClassId}/analytics?threshold=${threshold}`,
          {},
          token,
        ),
      ]);
      setClassStudents(studentsRes);
      setAnalytics(analyticsRes);
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to load class analytics.',
        }),
      );
    }
  }, [token, selectedClassId, threshold, dispatch]);

  useEffect(() => {
    loadClassContext();
  }, [loadClassContext]);

  // Pre-fill existing marks for selected subject + exam
  useEffect(() => {
    async function loadExistingMarks() {
      if (!token || !markSubjectId || !markExamId) return;
      try {
        const rows = await apiRequest<MarkRecord[]>(
          `/marks?subject_id=${markSubjectId}&exam_id=${markExamId}`,
          {},
          token,
        );
        const next: Record<number, string> = {};
        classStudents.forEach((st) => {
          const found = rows.find((r) => r.student_id === st.id);
          next[st.id] = found ? String(found.marks_obtained) : '';
        });
        setMarkDrafts(next);
      } catch {
        // ignore
      }
    }
    loadExistingMarks();
  }, [token, markSubjectId, markExamId, classStudents]);

  // Pre-fill existing attendance for selected subject + date
  useEffect(() => {
    async function loadExistingAtt() {
      if (!token || !attSubjectId || !attDate) return;
      try {
        const rows = await apiRequest<AttendanceRecord[]>(
          `/attendance?subject_id=${attSubjectId}&date=${attDate}`,
          {},
          token,
        );
        const next: Record<number, AttendanceStatus> = {};
        classStudents.forEach((st) => {
          const found = rows.find((r) => r.student_id === st.id);
          next[st.id] = found ? found.status : 'present';
        });
        setAttDrafts(next);
      } catch {
        // ignore
      }
    }
    loadExistingAtt();
  }, [token, attSubjectId, attDate, classStudents]);

  async function handleSaveMarks(e: FormEvent) {
    e.preventDefault();
    if (!token || !markSubjectId || !markExamId) return;
    const entries = classStudents
      .filter((st) => markDrafts[st.id] !== undefined && markDrafts[st.id] !== '')
      .map((st) => ({
        student_id: st.id,
        subject_id: markSubjectId,
        exam_id: markExamId,
        marks_obtained: Number(markDrafts[st.id]),
      }));
    if (entries.length === 0) return;

    setSavingMarks(true);
    try {
      await apiRequest(
        '/marks/bulk',
        { method: 'POST', body: JSON.stringify({ entries }) },
        token,
      );
      dispatch(showBanner({ kind: 'success', text: `Saved ${entries.length} mark entries.` }));
      await loadClassContext();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to save marks.',
        }),
      );
    } finally {
      setSavingMarks(false);
    }
  }

  async function handleSaveAttendance(e: FormEvent) {
    e.preventDefault();
    if (!token || !attSubjectId || !attDate || classStudents.length === 0) return;
    setSavingAtt(true);
    try {
      const entries = classStudents.map((st) => ({
        student_id: st.id,
        status: attDrafts[st.id] || 'present',
      }));
      await apiRequest(
        '/attendance/bulk',
        {
          method: 'POST',
          body: JSON.stringify({
            subject_id: attSubjectId,
            date: attDate,
            entries,
          }),
        },
        token,
      );
      dispatch(showBanner({ kind: 'success', text: `Attendance saved for ${attDate}.` }));
      await loadClassContext();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to save attendance.',
        }),
      );
    } finally {
      setSavingAtt(false);
    }
  }

  const activeExam = exams.find((e) => e.id === markExamId);

  if (loading && classes.length === 0) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={28} className="animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top class selector + tabs */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Class:
          </label>
          <select
            aria-label="Select class"
            value={selectedClassId ?? ''}
            onChange={(e) => setSelectedClassId(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.year})
              </option>
            ))}
          </select>
        </div>

        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              ['analytics', 'Class Performance'],
              ['marks', 'Enter Marks'],
              ['attendance', 'Mark Attendance'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                tab === key
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* ANALYTICS TAB */}
      {tab === 'analytics' && analytics && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Class Average"
              value={`${analytics.class_average_pct.toFixed(1)}%`}
              subtext={`${analytics.total_students} students enrolled`}
              icon={BarChart3}
              accentClasses="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            />
            <StatCard
              label="Top Scorer"
              value={analytics.top_scorer ? `${analytics.top_scorer.average_pct.toFixed(1)}%` : 'N/A'}
              subtext={
                analytics.top_scorer
                  ? `${analytics.top_scorer.name} (${analytics.top_scorer.roll_no})`
                  : 'No marks yet'
              }
              icon={Trophy}
              accentClasses="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
            />
            <StatCard
              label="Attendance Rate"
              value={`${analytics.attendance_rate_pct.toFixed(1)}%`}
              subtext="Class daily attendance"
              icon={CalendarCheck}
              accentClasses="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
            />
            <StatCard
              label={`Below ${threshold}%`}
              value={analytics.students_below_threshold.length}
              subtext="Students needing support"
              icon={AlertTriangle}
              accentClasses="bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
            />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Threshold watch list */}
            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-base font-bold">Students Below Threshold</h2>
                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="threshold-input" className="font-medium text-slate-500">
                    Threshold %:
                  </label>
                  <input
                    id="threshold-input"
                    type="number"
                    min={0}
                    max={100}
                    value={threshold}
                    onChange={(e) => setThreshold(Math.max(0, Math.min(100, Number(e.target.value))))}
                    className="w-16 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-center font-semibold dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              {analytics.students_below_threshold.length === 0 ? (
                <div className="flex items-center gap-2.5 rounded-2xl bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                  <CheckCircle2 size={18} />
                  <span>All students are currently above {threshold}%!</span>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {analytics.students_below_threshold.map((st) => (
                    <li
                      key={st.student_id}
                      className="flex items-center justify-between rounded-2xl border border-rose-200/80 bg-rose-50/70 px-4 py-3 dark:border-rose-900/60 dark:bg-rose-950/30"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {st.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          Roll {st.roll_no} · Attendance {st.attendance_rate_pct.toFixed(1)}%
                        </p>
                      </div>
                      <span className="rounded-xl bg-rose-600 px-2.5 py-1 text-xs font-bold text-white tabular-nums">
                        {st.average_pct.toFixed(1)}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Full class rankings */}
            <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
                <Users size={18} className="text-emerald-500" />
                Class Student Rankings
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      <th className="pb-3 font-semibold">Rank</th>
                      <th className="pb-3 font-semibold">Roll</th>
                      <th className="pb-3 font-semibold">Student</th>
                      <th className="pb-3 font-semibold">Marks</th>
                      <th className="pb-3 font-semibold">Avg %</th>
                      <th className="pb-3 font-semibold">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {analytics.student_rankings.map((row, idx) => (
                      <tr key={row.student_id}>
                        <td className="py-3 font-bold text-slate-500">#{idx + 1}</td>
                        <td className="py-3 font-mono text-xs">{row.roll_no}</td>
                        <td className="py-3 font-semibold">{row.name}</td>
                        <td className="py-3 text-xs text-slate-500 tabular-nums">
                          {row.total_obtained.toFixed(0)}/{row.total_max.toFixed(0)}
                        </td>
                        <td className="py-3 font-bold text-emerald-600 tabular-nums dark:text-emerald-400">
                          {row.average_pct.toFixed(1)}%
                        </td>
                        <td className="py-3 tabular-nums">{row.attendance_rate_pct.toFixed(1)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ENTER MARKS TAB */}
      {tab === 'marks' && (
        <form
          onSubmit={handleSaveMarks}
          className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <ClipboardEdit size={18} className="text-emerald-500" />
              Enter Exam Marks
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Subject for marks"
                value={markSubjectId ?? ''}
                onChange={(e) => setMarkSubjectId(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {classSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Exam for marks"
                value={markExamId ?? ''}
                onChange={(e) => setMarkExamId(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} (Max {ex.max_marks})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-3 font-semibold">Roll No</th>
                  <th className="pb-3 font-semibold">Student</th>
                  <th className="pb-3 font-semibold">
                    Marks Obtained {activeExam ? `(0–${activeExam.max_marks})` : ''}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {classStudents.map((st) => (
                  <tr key={st.id}>
                    <td className="py-3 font-mono text-xs">{st.roll_no}</td>
                    <td className="py-3 font-semibold">{st.name}</td>
                    <td className="py-3">
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        max={activeExam?.max_marks ?? 100}
                        value={markDrafts[st.id] ?? ''}
                        onChange={(e) =>
                          setMarkDrafts((prev) => ({ ...prev, [st.id]: e.target.value }))
                        }
                        placeholder="Enter marks"
                        className="w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm tabular-nums outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingMarks || classStudents.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {savingMarks ? <Loader2 size={16} className="animate-spin" /> : <Award size={16} />}
              Save Exam Marks
            </button>
          </div>
        </form>
      )}

      {/* MARK ATTENDANCE TAB */}
      {tab === 'attendance' && (
        <form
          onSubmit={handleSaveAttendance}
          className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <CalendarCheck size={18} className="text-sky-500" />
              Mark Daily Attendance
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Subject for attendance"
                value={attSubjectId ?? ''}
                onChange={(e) => setAttSubjectId(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {classSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                aria-label="Attendance date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />

              <button
                type="button"
                onClick={() => {
                  const allPresent: Record<number, AttendanceStatus> = {};
                  classStudents.forEach((st) => {
                    allPresent[st.id] = 'present';
                  });
                  setAttDrafts(allPresent);
                }}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                Mark All Present
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {classStudents.map((st) => {
              const currentStatus = attDrafts[st.id] || 'present';
              return (
                <div
                  key={st.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold">{st.name}</p>
                    <p className="text-xs text-slate-500">Roll {st.roll_no}</p>
                  </div>

                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950">
                    {(['present', 'late', 'absent'] as const).map((statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() =>
                          setAttDrafts((prev) => ({ ...prev, [st.id]: statusOption }))
                        }
                        className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition ${
                          currentStatus === statusOption
                            ? statusOption === 'present'
                              ? 'bg-emerald-600 text-white'
                              : statusOption === 'late'
                                ? 'bg-amber-500 text-white'
                                : 'bg-rose-600 text-white'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                        }`}
                      >
                        {statusOption}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingAtt || classStudents.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-60"
            >
              {savingAtt ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <CalendarCheck size={16} />
              )}
              Save Daily Attendance
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
