import { useCallback, useEffect, useState } from 'react';
import { authClient } from './auth-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
export class PortalApiError extends Error {
  readonly status: number;
  constructor(status: number) { super('Data tidak dapat dimuat.'); this.status = status; }
}

export async function apiJson<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(API_URL + path, { ...init, credentials: 'include', cache: 'no-store' });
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
  clearLegacyStorage();
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), 6000);
  try {
    const result = await authClient.signOut({ fetchOptions: { signal: timeout.signal } });
    return !result.error;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

type StudentSummary = { id: string; nis: string; name: string; gender: string; className: string; status: string };
type State = { key: string; userId: string; students: StudentSummary[]; pending: boolean; observedPending: boolean; error?: PortalApiError };
const APPROVAL_CHECK_MS = 5_000;

export function useGuardianStudents(
  userId: string | undefined,
  { watchApproval = false, justRequested = false } = {},
) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<State>();
  const refresh = useCallback(() => setVersion(value => value + 1), []);
  const key = userId ? `${userId}:${version}` : '';

  useEffect(() => {
    if (!userId) return;
    const owner = userId;
    const controller = new AbortController();
    let timer: number | undefined;
    let inFlight = false;
    let watching = watchApproval && justRequested;
    let resolvedOnce = false;

    const schedule = () => {
      window.clearTimeout(timer);
      if (watching && !controller.signal.aborted && !document.hidden) {
        timer = window.setTimeout(check, APPROVAL_CHECK_MS);
      }
    };
    async function check() {
      if (inFlight || controller.signal.aborted) return;
      window.clearTimeout(timer);
      inFlight = true;
      try {
        const response = await apiJson<{ data: StudentSummary[]; pending?: boolean }>(
          `/api/parents/${encodeURIComponent(owner)}/students`, { signal: controller.signal },
        );
        if (!Array.isArray(response.data)) throw new PortalApiError(502);
        if (controller.signal.aborted) return;
        resolvedOnce = true;
        const pending = response.pending === true;
        watching = watchApproval && (!response.data.length && (pending || justRequested));
        setState(previous => ({
          key, userId: owner, students: response.data, pending,
          observedPending: pending || (previous?.userId === owner && previous.observedPending),
        }));
      } catch (error) {
        if (controller.signal.aborted) return;
        const failure = error instanceof PortalApiError ? error : new PortalApiError(503);
        if (failure.status === 401 || failure.status === 403) watching = false;
        // Keep the waiting panel visible through a temporary background failure.
        if (!resolvedOnce || !watching) setState(previous => ({
          key, userId: owner, students: [], pending: false, error: failure,
          observedPending: failure.status !== 401 && failure.status !== 403
            && previous?.userId === owner && previous.observedPending,
        }));
      } finally {
        inFlight = false;
        schedule();
      }
    }
    function onVisibility() {
      window.clearTimeout(timer);
      if (watching && !document.hidden) void check();
    }
    if (watchApproval) document.addEventListener('visibilitychange', onVisibility);
    void check();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [key, userId, watchApproval, justRequested]);

  const current = key && state?.key === key ? state : undefined;
  return {
    loading: Boolean(key && !current),
    students: current?.students ?? [],
    pending: current?.pending ?? false,
    observedPending: current?.observedPending ?? false,
    error: current?.error,
    refresh,
  };
}
