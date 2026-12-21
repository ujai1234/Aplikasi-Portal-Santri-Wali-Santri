import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { resolvePortalApiOrigin } from './config/portal-api-origin.mjs'

export default defineConfig(({ command, mode }) => {
  const configured = loadEnv(mode, process.cwd(), 'VITE_API_URL').VITE_API_URL
  const origin = resolvePortalApiOrigin(configured, command === 'build')
  return {
    plugins: [react()],
    define: { 'import.meta.env.VITE_API_URL': JSON.stringify(origin) },
  }
})
