import { URL } from 'node:url'
export function resolvePortalApiOrigin(value, isBuild) {
  const raw = value?.trim()
  if (!raw) {
    if (!isBuild) return 'http://localhost:3000'
    throw new Error('VITE_API_URL must be set to the HRIS HTTPS origin before building Portal.')
  }
  const invalid = () => new Error('VITE_API_URL must be an HTTPS origin without credentials, a path, query, or fragment.')
  if (!/^[a-z][a-z0-9+.-]*:\/\/[^/?#\\\s]+\/?$/i.test(raw)) throw invalid()
  let url
  try { url = new URL(raw) } catch { throw invalid() }
  const localDev = !isBuild && url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !localDev) || url.username || url.password || url.pathname !== '/') throw invalid()
  return url.origin
}
