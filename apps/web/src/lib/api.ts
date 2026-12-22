import type { UserPublic } from '@krikbuzz/shared';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export function getToken(): string | null {
  try {
    return localStorage.getItem('krikbuzz-token');
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem('krikbuzz-token', token);
    else localStorage.removeItem('krikbuzz-token');
  } catch {
    // Ignore storage errors
  }
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data as { error?: { message?: string } })?.error?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function fetchMe(): Promise<{ user: UserPublic } | null> {
  if (!getToken()) return null;
  try {
    return await apiFetch<{ user: UserPublic }>('/api/auth/me');
  } catch {
    return null;
  }
}
