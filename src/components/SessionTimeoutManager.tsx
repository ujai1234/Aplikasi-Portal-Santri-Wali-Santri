import { useEffect, useRef, useState } from 'react';

const IDLE = 5 * 60 * 1000;
const WARNING = 60;
function readActivity(key: string) {
  try { return Number(sessionStorage.getItem(key)) || Date.now(); } catch { return Date.now(); }
}

export function SessionTimeoutManager({userId, onLogout}: {userId: string; onLogout: () => Promise<void>}) {
  const key = 'portal:last-active:' + userId;
  const last = useRef<number | null>(null);
  const onLogoutRef = useRef(onLogout);
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => { onLogoutRef.current = onLogout; }, [onLogout]);

  useEffect(() => {
    last.current = readActivity(key);
    let closing = false;
    const logout = () => {
      if (closing) return;
      closing = true;
      try { sessionStorage.removeItem(key); } catch { /* Browser may block storage. */ }
      void onLogoutRef.current();
    };
    const check = () => {
      if (closing || last.current === null) return;
      const remaining = Math.ceil((IDLE - (Date.now() - last.current)) / 1000);
      if (remaining <= 0) logout();
      else setSeconds(remaining <= WARNING ? remaining : null);
    };
    const activity = () => {
      if (closing || last.current === null) return;
      const age = Date.now() - last.current;
      if (age >= IDLE - WARNING * 1000) return check();
      if (age >= 1000) {
        last.current = Date.now();
        try { sessionStorage.setItem(key, String(last.current)); } catch { /* In-memory timer remains. */ }
      }
    };
    try { sessionStorage.setItem(key, String(last.current)); } catch { /* In-memory timer remains. */ }
    const interval = window.setInterval(check, 1000);
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach(event => window.addEventListener(event, activity, { passive: true }));
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      clearInterval(interval);
      events.forEach(event => window.removeEventListener(event, activity));
      document.removeEventListener('visibilitychange', check);
    };
  }, [key]);

  if (seconds === null) return null;
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4">
    <section role="alertdialog" aria-modal="true" aria-labelledby="session-heading" className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-lg">
      <h3 id="session-heading" className="font-bold">Sesi segera berakhir</h3>
      <p className="my-3 text-sm">Anda akan keluar dalam {seconds} detik karena tidak ada aktivitas.</p>
      <div className="flex justify-center gap-3">
        <button type="button" className="px-3 py-2 border rounded-lg" onClick={() => {
          try { sessionStorage.removeItem(key); } catch { /* Safe to continue logout. */ }
          void onLogout();
        }}>Keluar</button>
        <button type="button" className="px-3 py-2 bg-emerald-700 text-white rounded-lg" onClick={() => {
          if (last.current !== null && Date.now() - last.current >= IDLE) return;
          last.current = Date.now();
          try { sessionStorage.setItem(key, String(last.current)); } catch { /* In-memory timer remains. */ }
          setSeconds(null);
        }}>Lanjutkan sesi</button>
      </div>
    </section>
  </div>;
}
