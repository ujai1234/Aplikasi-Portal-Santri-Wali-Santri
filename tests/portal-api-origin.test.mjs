import test from 'node:test'
import assert from 'node:assert/strict'
import { resolvePortalApiOrigin } from '../config/portal-api-origin.mjs'

test('build needs explicit HTTPS; normalizes a trailing slash', () => {
  for (const value of [undefined, '', ' ', 'http://localhost:3000', 'http://api.example.test']) {
    assert.throws(() => resolvePortalApiOrigin(value, true), /VITE_API_URL/)
  }
  assert.equal(resolvePortalApiOrigin('https://stage-api.example.test/', true), 'https://stage-api.example.test')
})
test('configured origin rejects credentials, path, query and fragment', () => {
  for (const value of ['https://demo:secret@api.example.test','https://api.example.test/api',
    'https://api.example.test/?','https://api.example.test/#','javascript:alert(1)']) {
    assert.throws(() => resolvePortalApiOrigin(value, true), /VITE_API_URL/)
  }
})
test('loopback HTTP is only for development', () => {
  assert.equal(resolvePortalApiOrigin(undefined, false), 'http://localhost:3000')
  assert.equal(resolvePortalApiOrigin('http://127.0.0.1:4000', false), 'http://127.0.0.1:4000')
  assert.throws(() => resolvePortalApiOrigin('http://api.example.test', false), /VITE_API_URL/)
})
