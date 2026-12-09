import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // supabase-js (client + realtime) pèse ~150 Ko gzip : acceptable pour une app interne.
  build: { chunkSizeWarningLimit: 700 },
})
