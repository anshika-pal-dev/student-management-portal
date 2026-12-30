import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Edit3,
  GraduationCap,
  Layers,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { StatCard } from '../components/StatCard';
import { apiRequest } from '../services/api';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { showBanner } from '../store/uiSlice';
import { useHashTabRoute } from '../utils/routing';
import type {
  AdminOverviewResponse,
  Exam,
  SchoolClass,
  Student,
  Subject,
  Teacher,
} from '../types/portal';

type AdminTab = 'overview' | 'students' | 'teachers' | 'academics';

const ADMIN_ROUTE_TO_TAB: Record<string, AdminTab> = {
  '/admin': 'overview',
  '/admin/overview': 'overview',
  '/admin/students': 'students',
  '/admin/teachers': 'teachers',
  '/admin/academics': 'academics',
};

const ADMIN_TAB_TO_ROUTE: Record<AdminTab, string> = {
  overview: '/admin/overview',
  students: '/admin/students',
  teachers: '/admin/teachers',
  academics: '/admin/academics',
};

export function AdminDashboard() {
  const dispatch = useAppDispatch();
  const token = useAppSelector((state) => state.auth.token);

  const [tab, setTab] = useHashTabRoute<AdminTab>(
    ADMIN_ROUTE_TO_TAB,
    ADMIN_TAB_TO_ROUTE,
    'overview',
  );
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);

  // Student filters & modal state
  const [studentSearch, setStudentSearch] = useState('');
  const [filterClassId, setFilterClassId] = useState<string>('');
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [sName, setSName] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sPassword, setSPassword] = useState('');
  const [sRollNo, setSRollNo] = useState('');
  const [sClassId, setSClassId] = useState<string>('');
  const [sSubjectIds, setSSubjectIds] = useState<number[]>([]);
  const [savingStudent, setSavingStudent] = useState(false);

  // Teacher form state
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [tName, setTName] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tPassword, setTPassword] = useState('');

  // Academics forms (Class, Subject, Exam)
  const [cName, setCName] = useState('');
  const [cYear, setCYear] = useState('2026');
  const [subName, setSubName] = useState('');
  const [subClassId, setSubClassId] = useState('');
  const [subTeacherId, setSubTeacherId] = useState('');
  const [exName, setExName] = useState('');
  const [exDate, setExDate] = useState('2026-12-20');
  const [exMaxMarks, setExMaxMarks] = useState('100');

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [ov, st, te, cl, su, ex] = await Promise.all([
        apiRequest<AdminOverviewResponse>('/admin/overview', {}, token),
        apiRequest<Student[]>('/students', {}, token),
        apiRequest<Teacher[]>('/teachers', {}, token),
        apiRequest<SchoolClass[]>('/classes', {}, token),
        apiRequest<Subject[]>('/subjects', {}, token),
        apiRequest<Exam[]>('/exams', {}, token),
      ]);
      setOverview(ov);
      setStudents(st);
      setTeachers(te);
      setClasses(cl);
      setSubjects(su);
      setExams(ex);
      if (!subClassId && cl.length > 0) setSubClassId(String(cl[0].id));
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to load admin data.',
        }),
      );
    } finally {
      setLoading(false);
    }
  }, [token, dispatch, subClassId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openAddStudent() {
    setEditingStudent(null);
    setSName('');
    setSEmail('');
    setSPassword('');
    setSRollNo('');
    const defaultClass = classes[0]?.id ? String(classes[0].id) : '';
    setSClassId(defaultClass);
    setSSubjectIds(
      defaultClass
        ? subjects.filter((s) => s.class_id === Number(defaultClass)).map((s) => s.id)
        : [],
    );
    setStudentModalOpen(true);
  }

  function openEditStudent(student: Student) {
    setEditingStudent(student);
    setSName(student.name);
    setSEmail(student.email);
    setSPassword('');
    setSRollNo(student.roll_no);
    setSClassId(student.class_id ? String(student.class_id) : '');
    setSSubjectIds(student.subjects.map((s) => s.id));
    setStudentModalOpen(true);
  }

  function handleClassChangeInModal(nextClassId: string) {
    setSClassId(nextClassId);
    if (!editingStudent && nextClassId) {
      setSSubjectIds(
        subjects.filter((s) => s.class_id === Number(nextClassId)).map((s) => s.id),
      );
    }
  }

  function toggleSubjectId(id: number) {
    setSSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSaveStudent(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSavingStudent(true);
    try {
      if (editingStudent) {
        const body: Record<string, unknown> = {
          name: sName.trim(),
          email: sEmail.trim(),
          roll_no: sRollNo.trim(),
          class_id: sClassId ? Number(sClassId) : null,
          subject_ids: sSubjectIds,
        };
        if (sPassword.trim()) body.password = sPassword;
        await apiRequest<Student>(
          `/students/${editingStudent.id}`,
          { method: 'PUT', body: JSON.stringify(body) },
          token,
        );
        dispatch(showBanner({ kind: 'success', text: `Updated student ${sName.trim()}.` }));
      } else {
        await apiRequest<Student>(
          '/students',
          {
            method: 'POST',
            body: JSON.stringify({
              name: sName.trim(),
              email: sEmail.trim(),
              password: sPassword,
              roll_no: sRollNo.trim(),
              class_id: sClassId ? Number(sClassId) : null,
              subject_ids: sSubjectIds,
            }),
          },
          token,
        );
        dispatch(showBanner({ kind: 'success', text: `Added student ${sName.trim()}.` }));
      }
      setStudentModalOpen(false);
      await loadAll();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to save student.',
        }),
      );
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleDeleteStudent(student: Student) {
    if (!token) return;
    try {
      await apiRequest(`/students/${student.id}`, { method: 'DELETE' }, token);
      dispatch(showBanner({ kind: 'success', text: `Deleted student ${student.name}.` }));
      await loadAll();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to delete student.',
        }),
      );
    }
  }

  async function handleSaveTeacher(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      if (editingTeacher) {
        const body: Record<string, unknown> = {
          name: tName.trim(),
          email: tEmail.trim(),
        };
        if (tPassword.trim()) body.password = tPassword;
        await apiRequest(
          `/teachers/${editingTeacher.id}`,
          { method: 'PUT', body: JSON.stringify(body) },
          token,
        );
        dispatch(showBanner({ kind: 'success', text: `Updated teacher ${tName.trim()}.` }));
      } else {
        await apiRequest(
          '/teachers',
          {
            method: 'POST',
            body: JSON.stringify({
              name: tName.trim(),
              email: tEmail.trim(),
              password: tPassword,
            }),
          },
          token,
        );
        dispatch(showBanner({ kind: 'success', text: `Added teacher ${tName.trim()}.` }));
      }
      setEditingTeacher(null);
      setTName('');
      setTEmail('');
      setTPassword('');
      await loadAll();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to save teacher.',
        }),
      );
    }
  }

  async function handleDeleteTeacher(teacher: Teacher) {
    if (!token) return;
    try {
      await apiRequest(`/teachers/${teacher.id}`, { method: 'DELETE' }, token);
      dispatch(showBanner({ kind: 'success', text: `Removed teacher ${teacher.name}.` }));
      await loadAll();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to remove teacher.',
        }),
      );
    }
  }

  async function handleCreateClass(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      await apiRequest(
        '/classes',
        {
          method: 'POST',
          body: JSON.stringify({ name: cName.trim(), year: Number(cYear) }),
        },
        token,
      );
      setCName('');
      dispatch(showBanner({ kind: 'success', text: 'Class created.' }));
      await loadAll();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to create class.',
        }),
      );
    }
  }

  async function handleCreateSubject(e: FormEvent) {
    e.preventDefault();
    if (!token || !subClassId) return;
    try {
      await apiRequest(
        '/subjects',
        {
          method: 'POST',
          body: JSON.stringify({
            name: subName.trim(),
            class_id: Number(subClassId),
            teacher_id: subTeacherId ? Number(subTeacherId) : null,
          }),
        },
        token,
      );
      setSubName('');
      dispatch(showBanner({ kind: 'success', text: 'Subject created.' }));
      await loadAll();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to create subject.',
        }),
      );
    }
  }

  async function handleCreateExam(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    try {
      await apiRequest(
        '/exams',
        {
          method: 'POST',
          body: JSON.stringify({
            name: exName.trim(),
            date: exDate,
            max_marks: Number(exMaxMarks),
          }),
        },
        token,
      );
      setExName('');
      dispatch(showBanner({ kind: 'success', text: 'Exam scheduled.' }));
      await loadAll();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to create exam.',
        }),
      );
    }
  }

  async function handleDeleteResource(path: string, label: string) {
    if (!token) return;
    try {
      await apiRequest(path, { method: 'DELETE' }, token);
      dispatch(showBanner({ kind: 'success', text: `${label} deleted.` }));
      await loadAll();
    } catch (err) {
      dispatch(
        showBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : `Unable to delete ${label.toLowerCase()}.`,
        }),
      );
    }
  }

  const filteredStudents = students.filter((s) => {
    const matchesClass = !filterClassId || s.class_id === Number(filterClassId);
    const q = studentSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q) ||
      s.roll_no.toLowerCase().includes(q);
    return matchesClass && matchesSearch;
  });

  if (loading && !overview) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={28} className="animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              ['overview', 'Overview'],
              ['students', `Students (${students.length})`],
              ['teachers', `Teachers (${teachers.length})`],
              ['academics', 'Classes, Subjects & Exams'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                tab === key
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* OVERVIEW TAB */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Students"
              value={overview.total_students}
              subtext={`Across ${overview.total_classes} active classes`}
              icon={GraduationCap}
            />
            <StatCard
              label="Average Marks"
              value={`${overview.average_marks_pct.toFixed(1)}%`}
              subtext={`${overview.total_exams} exams recorded`}
              icon={Award}
              accentClasses="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            />
            <StatCard
              label="Attendance Rate"
              value={`${overview.attendance_rate_pct.toFixed(1)}%`}
              subtext="Present + late overall"
              icon={CalendarCheck}
              accentClasses="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
            />
            <StatCard
              label="Faculty & Subjects"
              value={`${overview.total_teachers} / ${overview.total_subjects}`}
              subtext="Teachers / assigned subjects"
              icon={BookOpen}
              accentClasses="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
            />
          </div>

          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-white">
              Class-by-Class Academic Summary
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    <th className="pb-3 font-semibold">Class</th>
                    <th className="pb-3 font-semibold">Year</th>
                    <th className="pb-3 font-semibold">Students</th>
                    <th className="pb-3 font-semibold">Subjects</th>
                    <th className="pb-3 font-semibold">Avg Marks</th>
                    <th className="pb-3 font-semibold">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {overview.class_breakdown.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3.5 font-semibold text-slate-900 dark:text-white">
                        {row.name}
                      </td>
                      <td className="py-3.5 text-slate-600 dark:text-slate-300">{row.year}</td>
                      <td className="py-3.5 tabular-nums">{row.student_count}</td>
                      <td className="py-3.5 tabular-nums">{row.subject_count}</td>
                      <td className="py-3.5 font-semibold text-indigo-600 tabular-nums dark:text-indigo-400">
                        {row.average_marks_pct.toFixed(1)}%
                      </td>
                      <td className="py-3.5 font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                        {row.attendance_rate_pct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* STUDENTS TAB */}
      {tab === 'students' && (
        <section className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 flex-wrap items-center gap-2.5">
              <div className="relative flex-1 sm:max-w-xs">
                <Search
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Search name, roll no, email..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>

              <select
                aria-label="Filter by class"
                value={filterClassId}
                onChange={(e) => setFilterClassId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="">All Classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={openAddStudent}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus size={16} />
              Add Student
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-3 font-semibold">Roll No</th>
                  <th className="pb-3 font-semibold">Student</th>
                  <th className="pb-3 font-semibold">Class</th>
                  <th className="pb-3 font-semibold">Assigned Subjects</th>
                  <th className="pb-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredStudents.map((st) => (
                  <tr key={st.id}>
                    <td className="py-3.5 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {st.roll_no}
                    </td>
                    <td className="py-3.5">
                      <p className="font-semibold text-slate-900 dark:text-white">{st.name}</p>
                      <p className="text-xs text-slate-500">{st.email}</p>
                    </td>
                    <td className="py-3.5 text-slate-700 dark:text-slate-300">
                      {st.class_name || 'Unassigned'}
                    </td>
                    <td className="py-3.5">
                      <div className="flex flex-wrap gap-1">
                        {st.subjects.length === 0 ? (
                          <span className="text-xs text-slate-400">None</span>
                        ) : (
                          st.subjects.map((sub) => (
                            <span
                              key={sub.id}
                              className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {sub.name}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditStudent(st)}
                          aria-label={`Edit ${st.name}`}
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/60"
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(st)}
                          aria-label={`Delete ${st.name}`}
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TEACHERS TAB */}
      {tab === 'teachers' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveTeacher}
            className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {editingTeacher ? 'Edit Teacher' : 'Add Teacher'}
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Full Name</label>
              <input
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="Prof. Sarah Jenkins"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">Email</label>
              <input
                type="email"
                required
                value={tEmail}
                onChange={(e) => setTEmail(e.target.value)}
                placeholder="sarah@portal.edu"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-500">
                {editingTeacher ? 'New Password (optional)' : 'Password'}
              </label>
              <input
                type="password"
                required={!editingTeacher}
                minLength={6}
                value={tPassword}
                onChange={(e) => setTPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                {editingTeacher ? 'Save Changes' : 'Create Teacher'}
              </button>
              {editingTeacher && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingTeacher(null);
                    setTName('');
                    setTEmail('');
                    setTPassword('');
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium dark:border-slate-700"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <Users size={18} className="text-indigo-500" />
              Faculty Directory
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {teachers.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{t.name}</p>
                    <p className="text-xs text-slate-500">
                      {t.email} · {t.subject_count} subject(s) assigned
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTeacher(t);
                        setTName(t.name);
                        setTEmail(t.email);
                        setTPassword('');
                      }}
                      aria-label={`Edit ${t.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-950/50"
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTeacher(t)}
                      aria-label={`Delete ${t.name}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ACADEMICS TAB */}
      {tab === 'academics' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Classes */}
          <section className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Layers size={18} className="text-indigo-500" />
              Classes
            </h2>
            <form onSubmit={handleCreateClass} className="flex gap-2">
              <input
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Grade 11 - A"
                className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                type="number"
                required
                value={cYear}
                onChange={(e) => setCYear(e.target.value)}
                className="w-20 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <button
                type="submit"
                aria-label="Add class"
                className="rounded-xl bg-indigo-600 px-3 py-2 text-white hover:bg-indigo-700"
              >
                <Plus size={16} />
              </button>
            </form>
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {classes.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      Year {c.year} · {c.student_count} students · {c.subject_count} subjects
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteResource(`/classes/${c.id}`, c.name)}
                    aria-label={`Delete class ${c.name}`}
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Subjects */}
          <section className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <BookOpen size={18} className="text-emerald-500" />
              Subjects
            </h2>
            <form onSubmit={handleCreateSubject} className="space-y-2">
              <input
                required
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Subject name (e.g. Biology)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex gap-2">
                <select
                  required
                  value={subClassId}
                  onChange={(e) => setSubClassId(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">Select Class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={subTeacherId}
                  onChange={(e) => setSubTeacherId(e.target.value)}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">Assign Teacher</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                Add Subject
              </button>
            </form>
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {subjects.map((sub) => (
                <li key={sub.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold">{sub.name}</p>
                    <p className="text-xs text-slate-500">
                      {sub.class_name} · {sub.teacher_name || 'Unassigned'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteResource(`/subjects/${sub.id}`, sub.name)}
                    aria-label={`Delete subject ${sub.name}`}
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Exams */}
          <section className="space-y-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Award size={18} className="text-sky-500" />
              Exams
            </h2>
            <form onSubmit={handleCreateExam} className="space-y-2">
              <input
                required
                value={exName}
                onChange={(e) => setExName(e.target.value)}
                placeholder="Exam name (e.g. Term Quiz)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  required
                  value={exDate}
                  onChange={(e) => setExDate(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  type="number"
                  required
                  min={1}
                  max={1000}
                  value={exMaxMarks}
                  onChange={(e) => setExMaxMarks(e.target.value)}
                  placeholder="Max"
                  className="w-24 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-sky-600 px-3 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                Schedule Exam
              </button>
            </form>
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {exams.map((ex) => (
                <li key={ex.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold">{ex.name}</p>
                    <p className="text-xs text-slate-500">
                      {ex.date} · Max {ex.max_marks} marks
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteResource(`/exams/${ex.id}`, ex.name)}
                    aria-label={`Delete exam ${ex.name}`}
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* STUDENT ADD / EDIT / ASSIGN MODAL */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold">
                {editingStudent ? 'Edit & Assign Student' : 'Add New Student'}
              </h3>
              <button
                type="button"
                onClick={() => setStudentModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">
                    Full Name
                  </label>
                  <input
                    required
                    value={sName}
                    onChange={(e) => setSName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">
                    Roll Number
                  </label>
                  <input
                    required
                    value={sRollNo}
                    onChange={(e) => setSRollNo(e.target.value)}
                    placeholder="CS-105"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">Email</label>
                  <input
                    type="email"
                    required
                    value={sEmail}
                    onChange={(e) => setSEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-500">
                    {editingStudent ? 'New Password (optional)' : 'Password'}
                  </label>
                  <input
                    type="password"
                    required={!editingStudent}
                    minLength={6}
                    value={sPassword}
                    onChange={(e) => setSPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-500">
                  Assign Class
                </label>
                <select
                  value={sClassId}
                  onChange={(e) => handleClassChangeInModal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="">Unassigned</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.year})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                  Assign Subjects
                </label>
                <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-2 dark:border-slate-700">
                  {subjects.map((sub) => (
                    <label
                      key={sub.id}
                      className="flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={sSubjectIds.includes(sub.id)}
                        onChange={() => toggleSubjectId(sub.id)}
                        className="rounded border-slate-300 text-indigo-600"
                      />
                      <span>
                        {sub.name}{' '}
                        <span className="text-slate-400">({sub.class_name})</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {savingStudent && <Loader2 size={14} className="animate-spin" />}
                  {editingStudent ? 'Save Student' : 'Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
