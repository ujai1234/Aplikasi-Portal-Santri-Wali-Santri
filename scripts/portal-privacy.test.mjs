import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { isPortalLogoutPending, protectPortalHistory, setPortalLogoutPending } from '../src/lib/portal-privacy.ts';

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
    entries: () => [...values.entries()],
  };
}

function fixture(pathname) {
  const target = new EventTarget();
  target.location = { pathname, reload: mock.fn(), replace: mock.fn() };
  target.localStorage = storage();
  target.sessionStorage = storage();
  globalThis.window = target;
  return target;
}

const event = (type, attributes) => Object.assign(new Event(type), attributes);

test('keeps only a boolean logout intent and releases it once logout is verified', () => {
  const target = fixture('/dashboard');
  assert.equal(isPortalLogoutPending(), false);
  setPortalLogoutPending(true);
  assert.deepEqual(target.localStorage.entries(), [['portal:logout-pending', '1']]);
  assert.equal(isPortalLogoutPending(), true);
  setPortalLogoutPending(false);
  assert.deepEqual(target.localStorage.entries(), []);
  assert.equal(isPortalLogoutPending(), false);
});

test('recognizes an existing logout intent on a newly opened page', () => {
  const target = fixture('/link-student');
  target.localStorage.setItem('portal:logout-pending', '1');
  assert.equal(isPortalLogoutPending(), true);
});

test('works with blocked localStorage without retaining any identity', () => {
  const target = fixture('/dashboard');
  Object.defineProperty(target, 'localStorage', { get() { throw new Error('storage blocked'); } });
  setPortalLogoutPending(true);
  assert.deepEqual(target.sessionStorage.entries(), [['portal:logout-pending', '1']]);
  setPortalLogoutPending(false);
  assert.deepEqual(target.sessionStorage.entries(), []);
  assert.equal(isPortalLogoutPending(), false);
});

test('hides a protected view before saving history and forces a fresh session request on restore', () => {
  const target = fixture('/Dashboard/');
  const root = { hidden: false };
  protectPortalHistory(root);
  target.dispatchEvent(event('pagehide', { persisted: true }));
  assert.equal(root.hidden, true);
  target.dispatchEvent(event('pageshow', { persisted: true }));
  assert.equal(target.location.reload.mock.callCount(), 1);
});

test('hides the old protected view when another tab signs out', () => {
  const target = fixture('/link-student');
  const root = { hidden: false };
  protectPortalHistory(root);
  target.dispatchEvent(event('storage', { key: 'portal:logout-pending', newValue: '1' }));
  assert.equal(root.hidden, true);
  assert.deepEqual(target.location.replace.mock.calls[0].arguments, ['/login']);
});

test('does not interrupt public login or Google callback history', () => {
  const target = fixture('/login');
  const root = { hidden: false };
  protectPortalHistory(root);
  target.dispatchEvent(event('pagehide', { persisted: true }));
  target.dispatchEvent(event('pageshow', { persisted: true }));
  target.dispatchEvent(event('storage', { key: 'portal:logout-pending', newValue: '1' }));
  assert.equal(root.hidden, false);
  assert.equal(target.location.reload.mock.callCount(), 0);
  assert.equal(target.location.replace.mock.callCount(), 0);
});
