import type { ReactNode } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  LogOut,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { logout } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { clearBanner, toggleDarkMode } from '../store/uiSlice';
import type { UserRole } from '../types/portal';

const ROLE_STYLES: Record<UserRole, { label: string; classes: string }> = {
  admin: {
    label: 'Admin',
    classes: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300',
  },
  teacher: {
    label: 'Teacher',
    classes: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
  },
  student: {
    label: 'Student',
    classes: 'bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300',
  },
};

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const darkMode = useAppSelector((state) => state.ui.darkMode);
  const banner = useAppSelector((state) => state.ui.banner);

  if (!user) return null;
  const roleBadge = ROLE_STYLES[user.role];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 transition-colors dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-sm shadow-indigo-500/20">
              <GraduationCap size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                  EduPulse Portal
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${roleBadge.classes}`}
                >
                  {roleBadge.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {user.name}
                {user.roll_no ? ` · Roll ${user.roll_no}` : ''}
                {user.class_name ? ` · ${user.class_name}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => dispatch(toggleDarkMode())}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800"
            >
              {darkMode ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <button
              type="button"
              onClick={() => dispatch(logout())}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-rose-900 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
            >
              <LogOut size={15} />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        {banner && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
              banner.kind === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-200'
                : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {banner.kind === 'success' ? (
                <CheckCircle2 size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle size={18} className="shrink-0 text-rose-600 dark:text-rose-400" />
              )}
              <span className="font-medium">{banner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => dispatch(clearBanner())}
              aria-label="Dismiss message"
              className="rounded-lg p-1 opacity-70 transition hover:opacity-100"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {children}
      </main>
    </div>
  );
}
