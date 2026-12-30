import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { getApiBaseUrl, setCustomApiBaseUrl } from '../../services/api';
import { resolveInitialRoute } from '../../utils/routing';
import { createAppStore } from '../index';
import { logout } from '../authSlice';
import { toggleDarkMode } from '../uiSlice';

describe('EduPulse Portal Redux & UI integration', () => {
  it('supports demo quick-fill login and student report card + chart rendering', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);

      if (url.endsWith('/auth/login')) {
        return new Response(
          JSON.stringify({
            access_token: 'jwt-student-token',
            token_type: 'bearer',
            user: {
              id: 4,
              name: 'Aarav Mehta',
              email: 'aarav@portal.edu',
              role: 'student',
              student_id: 1,
              roll_no: 'CS-101',
              class_id: 1,
              class_name: 'Grade 10 - A',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.endsWith('/students/1/report-card')) {
        return new Response(
          JSON.stringify({
            student: {
              id: 1,
              user_id: 4,
              name: 'Aarav Mehta',
              email: 'aarav@portal.edu',
              roll_no: 'CS-101',
              class_id: 1,
              class_name: 'Grade 10 - A',
              subjects: [{ id: 1, name: 'Mathematics', teacher_name: 'Prof. Vikram Verma' }],
            },
            overall_obtained: 256,
            overall_max: 300,
            overall_percentage: 85.3,
            overall_grade: 'A',
            attendance_rate_pct: 93.3,
            subject_summaries: [
              {
                subject_id: 1,
                subject_name: 'Mathematics',
                teacher_name: 'Prof. Vikram Verma',
                exams_taken: 3,
                total_obtained: 256,
                total_max: 300,
                average_pct: 85.3,
                grade: 'A',
                attendance_rate_pct: 93.3,
              },
            ],
            exam_timeline: [
              {
                exam_id: 1,
                exam_name: 'Unit Test 1',
                exam_date: '2026-08-18',
                total_obtained: 76,
                total_max: 100,
                percentage: 76,
              },
              {
                exam_id: 2,
                exam_name: 'Midterm Exam',
                exam_date: '2026-10-14',
                total_obtained: 85,
                total_max: 100,
                percentage: 85,
              },
            ],
            marks: [
              {
                id: 1,
                student_id: 1,
                student_name: 'Aarav Mehta',
                roll_no: 'CS-101',
                subject_id: 1,
                subject_name: 'Mathematics',
                exam_id: 1,
                exam_name: 'Unit Test 1',
                exam_date: '2026-08-18',
                max_marks: 100,
                marks_obtained: 76,
                percentage: 76,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      if (url.endsWith('/students/1/attendance')) {
        return new Response(
          JSON.stringify({
            student_id: 1,
            total_classes: 15,
            present: 13,
            late: 1,
            absent: 1,
            attendance_rate_pct: 93.3,
            by_subject: [
              {
                subject_id: 1,
                subject_name: 'Mathematics',
                total: 5,
                present: 5,
                late: 0,
                absent: 0,
                attendance_rate_pct: 100,
              },
            ],
            records: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }

      return new Response(JSON.stringify({ detail: 'Not found' }), { status: 404 });
    });

    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    const store = createAppStore();

    render(
      <Provider store={store}>
        <App />
      </Provider>,
    );

    // Quick-fill Student demo credentials and sign in
    await user.click(screen.getByRole('button', { name: /student.*aarav@portal\.edu/i }));
    expect(screen.getByLabelText(/email address/i)).toHaveValue('aarav@portal.edu');

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Performance Over Time')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /download report card \(pdf\)/i })).toBeInTheDocument();
    expect(screen.getAllByText('85.3%').length).toBeGreaterThan(0);
    expect(screen.getByText('Report Card Summary')).toBeInTheDocument();
  });

  it('renders admin overview KPIs and toggles dark mode + logout', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return new Response(
          JSON.stringify({
            access_token: 'jwt-admin-token',
            token_type: 'bearer',
            user: {
              id: 1,
              name: 'Dr. Ananya Sharma',
              email: 'admin@portal.edu',
              role: 'admin',
              student_id: null,
              roll_no: null,
              class_id: null,
              class_name: null,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/admin/overview')) {
        return new Response(
          JSON.stringify({
            total_students: 6,
            total_teachers: 2,
            total_classes: 2,
            total_subjects: 5,
            total_exams: 3,
            average_marks_pct: 77.4,
            attendance_rate_pct: 91.2,
            class_breakdown: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    const store = createAppStore();

    render(
      <Provider store={store}>
        <App />
      </Provider>,
    );

    await user.click(screen.getByRole('button', { name: /admin.*admin@portal\.edu/i }));
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Total Students')).toBeInTheDocument();
    expect(screen.getByText('77.4%')).toBeInTheDocument();

    await act(async () => {
      store.dispatch(toggleDarkMode());
    });
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });

    await act(async () => {
      store.dispatch(logout());
    });
    expect(await screen.findByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders teacher class performance analytics with top scorer and threshold alerts', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/login')) {
        return new Response(
          JSON.stringify({
            access_token: 'jwt-teacher-token',
            token_type: 'bearer',
            user: {
              id: 2,
              name: 'Prof. Vikram Verma',
              email: 'vikram@portal.edu',
              role: 'teacher',
              student_id: null,
              roll_no: null,
              class_id: null,
              class_name: null,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith('/classes')) {
        return new Response(
          JSON.stringify([{ id: 1, name: 'Grade 10 - A', year: 2026, student_count: 4, subject_count: 3 }]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/analytics')) {
        return new Response(
          JSON.stringify({
            class_id: 1,
            class_name: 'Grade 10 - A',
            year: 2026,
            threshold_pct: 60,
            total_students: 4,
            class_average_pct: 76.2,
            attendance_rate_pct: 91.7,
            top_scorer: {
              student_id: 2,
              name: 'Riya Kapoor',
              roll_no: 'CS-102',
              average_pct: 92.6,
              total_obtained: 833,
              total_max: 900,
              attendance_rate_pct: 100,
            },
            students_below_threshold: [
              {
                student_id: 3,
                name: 'Kabir Patel',
                roll_no: 'CS-103',
                average_pct: 51.3,
                total_obtained: 462,
                total_max: 900,
                attendance_rate_pct: 60,
              },
            ],
            student_rankings: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    const store = createAppStore();

    render(
      <Provider store={store}>
        <App />
      </Provider>,
    );

    await user.click(screen.getByRole('button', { name: /teacher.*vikram@portal\.edu/i }));
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Students Below Threshold')).toBeInTheDocument();
    expect(screen.getByText('92.6%')).toBeInTheDocument();
    expect(screen.getByText('Kabir Patel')).toBeInTheDocument();
  });

  it('persists custom backend API URL overrides cleanly', () => {
    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8000');
    setCustomApiBaseUrl('https://student-portal-api.onrender.com///');
    expect(getApiBaseUrl()).toBe('https://student-portal-api.onrender.com');
    setCustomApiBaseUrl('');
    expect(getApiBaseUrl()).toBe('http://127.0.0.1:8000');
  });

  it('restores inner admin routes from hash and direct path fallback', () => {
    const routeMap = {
      '/admin/overview': 'overview',
      '/admin/students': 'students',
    } as const;

    window.location.hash = '#/admin/students';
    expect(resolveInitialRoute(routeMap, 'overview')).toBe('students');

    window.location.hash = '';
    window.history.replaceState(null, '', '/admin/students');
    expect(resolveInitialRoute(routeMap, 'overview')).toBe('students');
    expect(window.location.hash).toBe('#/admin/students');
    window.history.replaceState(null, '', '/');
  });
});
