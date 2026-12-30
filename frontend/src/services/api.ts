const API_STORAGE_KEY = 'smp:api-url';
const ENV_API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function getStoredApiBaseUrl(): string {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get('api');
      if (fromQuery && /^https?:\/\//i.test(fromQuery.trim())) {
        const cleaned = normalizeBaseUrl(fromQuery);
        localStorage.setItem(API_STORAGE_KEY, cleaned);
        return cleaned;
      }
    }
    return normalizeBaseUrl(localStorage.getItem(API_STORAGE_KEY) || '');
  } catch {
    return '';
  }
}

export function setCustomApiBaseUrl(url: string): void {
  try {
    const cleaned = normalizeBaseUrl(url);
    if (cleaned) {
      localStorage.setItem(API_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(API_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function getApiBaseUrl(): string {
  const stored = getStoredApiBaseUrl();
  if (stored) return stored;
  if (ENV_API_URL) return ENV_API_URL;
  return 'http://127.0.0.1:8000';
}

export function hasConfiguredApiUrl(): boolean {
  if (getStoredApiBaseUrl() || ENV_API_URL) return true;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '';
  }
  return true;
}

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed (HTTP ${response.status})`;
    try {
      const data = (await response.json()) as { detail?: unknown };
      if (typeof data.detail === 'string') {
        message = data.detail;
      } else if (Array.isArray(data.detail) && data.detail.length > 0) {
        const first = data.detail[0] as { msg?: string };
        if (first?.msg) message = first.msg;
      }
    } catch {
      // Keep fallback message
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function downloadReportCardPdf(
  studentId: number,
  rollNo: string,
  token: string,
): Promise<void> {
  const response = await fetch(`${getApiBaseUrl()}/students/${studentId}/report-card/pdf`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new ApiError('Unable to download PDF report card.', response.status);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = `report-card-${rollNo}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}
