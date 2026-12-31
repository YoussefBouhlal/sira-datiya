import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { normalizeMeasurementId } from './src/lib/analytics.ts'
import { publicOverview } from './src/public/build.ts'

const base = `${(process.env.VITE_BASE_PATH || '/').replace(/\/+$/, '')}/`
const measurementId =
  process.env.PAGES_PUBLISH === 'true'
    ? normalizeMeasurementId(process.env.VITE_GA_MEASUREMENT_ID)
    : ''

// https://vite.dev/config/
export default defineConfig({
  base,
  cacheDir: 'node_modules/.cache/siravuno-vite',
  appType: 'mpa',
  build: {
    rollupOptions: {
      input: fileURLToPath(new URL('./builder/index.html', import.meta.url)),
    },
  },
  define: {
    'import.meta.env.VITE_GA_MEASUREMENT_ID': JSON.stringify(measurementId),
  },
  plugins: [react(), publicOverview(base, Boolean(measurementId))],
})
