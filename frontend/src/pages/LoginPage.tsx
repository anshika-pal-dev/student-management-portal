import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  GraduationCap,
  Link2,
  Loader2,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  getApiBaseUrl,
  hasConfiguredApiUrl,
  setCustomApiBaseUrl,
} from '../services/api';
import { clearAuthError, loginUser } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { toggleDarkMode } from '../store/uiSlice';

const DEMO_ACCOUNTS = [
  {
    role: 'Admin',
    label: 'Admin Demo',
    email: 'admin@portal.edu',
    password: 'Admin@123',
    icon: ShieldCheck,
    accent: 'hover:border-indigo-300 hover:bg-indigo-50/70 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40',
  },
  {
    role: 'Teacher',
    label: 'Teacher Demo',
    email: 'vikram@portal.edu',
    password: 'Teacher@123',
    icon: Users,
    accent: 'hover:border-emerald-300 hover:bg-emerald-50/70 dark:hover:border-emerald-700 dark:hover:bg-emerald-950/40',
  },
  {
    role: 'Student',
    label: 'Student Demo',
    email: 'aarav@portal.edu',
    password: 'Student@123',
    icon: UserCheck,
    accent: 'hover:border-sky-300 hover:bg-sky-50/70 dark:hover:border-sky-700 dark:hover:bg-sky-950/40',
  },
];

export function LoginPage() {
  const dispatch = useAppDispatch();
  const status = useAppSelector((state) => state.auth.status);
  const error = useAppSelector((state) => state.auth.error);
  const darkMode = useAppSelector((state) => state.ui.darkMode);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiConfigured, setApiConfigured] = useState(() => hasConfiguredApiUrl());
  const [showApiConfig, setShowApiConfig] = useState(() => !hasConfiguredApiUrl());
  const [apiUrlInput, setApiUrlInput] = useState(() =>
    hasConfiguredApiUrl() ? getApiBaseUrl() : '',
  );
  const [apiSavedMessage, setApiSavedMessage] = useState<string | null>(null);

  const isLoading = status === 'loading';

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return;
    dispatch(loginUser({ email: email.trim(), password }));
  }

  function handleSaveApiUrl() {
    setCustomApiBaseUrl(apiUrlInput);
    setApiConfigured(hasConfiguredApiUrl());
    setApiSavedMessage(
      apiUrlInput.trim() ? `Connected API: ${getApiBaseUrl()}` : 'Reset to default API URL.',
    );
    if (apiUrlInput.trim()) {
      setShowApiConfig(false);
    }
  }

  function handleDemoFill(demoEmail: string, demoPassword: string) {
    dispatch(clearAuthError());
    setEmail(demoEmail);
    setPassword(demoPassword);
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950 sm:px-6">
      <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-6 sm:top-6">
        <button
          type="button"
          onClick={() => setShowApiConfig((prev) => !prev)}
          aria-label="Configure backend API URL"
          title="Configure backend API URL"
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 shadow-xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Link2 size={15} />
          <span className="hidden sm:inline">API URL</span>
        </button>

        <button
          type="button"
          onClick={() => dispatch(toggleDarkMode())}
          aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800"
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-lg shadow-indigo-500/25">
            <GraduationCap size={28} />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            EduPulse Portal
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Sign in as Admin, Teacher, or Student to access your workspace
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          {(showApiConfig || !apiConfigured) && (
            <div className="mb-5 rounded-2xl border border-sky-200 bg-sky-50/80 p-3.5 text-xs text-sky-900 dark:border-sky-900/70 dark:bg-sky-950/40 dark:text-sky-100">
              <p className="font-semibold">
                {apiConfigured ? 'Backend API Endpoint' : 'Connect Your FastAPI Backend URL'}
              </p>
              <p className="mt-1 text-[11px] text-sky-700 dark:text-sky-300">
                Paste your deployed Render FastAPI URL (or set GitHub variable{' '}
                <code className="font-mono">VITE_API_URL</code>).
              </p>
              <div className="mt-2.5 flex gap-2">
                <input
                  type="url"
                  value={apiUrlInput}
                  onChange={(e) => setApiUrlInput(e.target.value)}
                  placeholder="https://student-portal-api.onrender.com"
                  className="min-w-0 flex-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-sky-500 dark:border-sky-800 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleSaveApiUrl}
                  className="shrink-0 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  Save
                </button>
              </div>
              {apiSavedMessage && (
                <p className="mt-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  {apiSavedMessage}
                </p>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertTriangle size={17} className="shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@portal.edu"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading && <Loader2 size={17} className="animate-spin" />}
              <span>{isLoading ? 'Signing in...' : 'Sign In'}</span>
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
              Quick-Fill Demo Accounts
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {DEMO_ACCOUNTS.map((acct) => {
                const Icon = acct.icon;
                return (
                  <button
                    key={acct.role}
                    type="button"
                    onClick={() => handleDemoFill(acct.email, acct.password)}
                    className={`flex flex-col items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-center transition dark:border-slate-800 dark:bg-slate-950/60 ${acct.accent}`}
                  >
                    <Icon size={16} className="text-slate-600 dark:text-slate-300" />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {acct.role}
                    </span>
                    <span className="max-w-full truncate text-[10px] text-slate-500 dark:text-slate-400">
                      {acct.email}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
