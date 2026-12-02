import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// /api/* is forwarded to the FastAPI server (ml/api.py).
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': process.env.API_URL ?? 'http://localhost:8000' },
  },
  build: {
    // Split vendor code by package so each chunk stays small and caches independently.
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (/[\/](recharts|d3-[^\/]+|victory-vendor|lodash)[\/]/.test(id)) return 'charts'
          if (/[\/](react|react-dom|scheduler)[\/]/.test(id)) return 'react'
          return 'vendor'
        },
      },
    },
  },
})
