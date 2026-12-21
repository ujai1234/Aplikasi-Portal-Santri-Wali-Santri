// Persist only the user's intent to sign out, never the session or family data.
const logoutKey = 'portal:logout-pending';
let logoutPendingInMemory = false;

export function isPortalLogoutPending() {
  if (logoutPendingInMemory) return true;
  try { if (window.localStorage.getItem(logoutKey) === '1') return true; } catch { /* Try this tab's storage. */ }
  try { return window.sessionStorage.getItem(logoutKey) === '1'; } catch { return false; }
}

export function setPortalLogoutPending(pending: boolean) {
  logoutPendingInMemory = pending;
  try {
    if (pending) window.localStorage.setItem(logoutKey, '1');
    else window.localStorage.removeItem(logoutKey);
    if (pending) return;
  } catch { /* Cross-tab storage may be blocked. */ }
  try {
    if (pending) window.sessionStorage.setItem(logoutKey, '1');
    else window.sessionStorage.removeItem(logoutKey);
  } catch { /* The memory flag still protects this tab. */ }
}

export function protectPortalHistory(root: HTMLElement) {
  const isPrivatePage = () => ['/dashboard', '/link-student'].includes(window.location.pathname.replace(/\/+$/, '').toLowerCase());
  // A back/forward history restore can put a complete page back on screen
  // without an HTTP request. Cover it before the browser snapshots it.
  window.addEventListener('pagehide', (event) => {
    if (event.persisted && isPrivatePage()) root.hidden = true;
  });
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted || !isPrivatePage()) return;
    root.hidden = true;
    window.location.reload();
  });
  window.addEventListener('storage', (event) => {
    if (event.key === logoutKey && event.newValue === '1' && isPrivatePage()) {
      root.hidden = true;
      window.location.replace('/login');
    }
  });
}
