import { useEffect, useState } from 'react';
import { authClient } from './auth-client';
import { setPortalLogoutPending } from './portal-privacy';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
export class PortalApiError extends Error {
  readonly status: number;
  constructor(status: number) { super('Data tidak dapat dimuat.'); this.status = status; }
}

export function portalFetch(path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(API_URL + path, { ...init, credentials: 'include', redirect: 'error', cache: 'no-store', referrerPolicy: 'no-referrer' });
}

export async function apiJson<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await portalFetch(path, init);
  if (!response.ok) throw new PortalApiError(response.status);
  return response.json();
}

export function clearLegacyStorage() {
  try {
    localStorage.removeItem('portal_santri_user');
    localStorage.removeItem('portal_santri_session_activity');
  } catch { /* Storage may be unavailable. */ }
}

export async function endPortalSession() {
  setPortalLogoutPending(true);
  clearLegacyStorage();
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 6000);
  try {
    const result = await authClient.signOut({ fetchOptions: { signal: timeout.signal } });
    if (result.error) return false;
    setPortalLogoutPending(false);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

type StudentSummary = { id: string; nis: string; name: string; gender: string; className: string; status: string };
type State = { key: string; students: StudentSummary[]; pending: boolean; error?: PortalApiError };
export function useGuardianStudents(userId: string | undefined) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State>();
  const key = userId ? `${userId}:${version}` : '';
  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    apiJson<{ data: StudentSummary[]; pending?: boolean }>(`/api/parents/${encodeURIComponent(userId)}/students`, { signal: controller.signal })
      .then(response => {
        if (!Array.isArray(response.data)) throw new PortalApiError(502);
        if (!controller.signal.aborted) setState({ key, students: response.data, pending: response.pending === true });
      })
      .catch(error => {
        if (!controller.signal.aborted) setState({ key, students: [], pending: false,
          error: error instanceof PortalApiError ? error : new PortalApiError(503) });
      });
    return () => controller.abort();
  }, [key, userId]);
  const current = key && state?.key === key ? state : undefined;
  return { loading: Boolean(key && !current), students: current?.students ?? [], pending: current?.pending ?? false,
    error: current?.error, refresh: () => setVersion(value => value + 1) };
}
