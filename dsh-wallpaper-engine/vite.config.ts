import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Standalone site for DSH-Wallpaper-Engine. It is built from the repo root via
// `npm run build:dsh-wallpaper-engine` and emitted to dist/dsh-wallpaper-engine/
// so it coexists with the liquid-glass-js site at dist/liquid-glass-js/
// (isolated asset paths, isolated localStorage keys, isolated client-side routes).
export default defineConfig({
  root: import.meta.dirname,
  // Relative base keeps every asset reachable under /dsh-wallpaper-engine/.
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    outDir: path.resolve(import.meta.dirname, '../dist/dsh-wallpaper-engine'),
    emptyOutDir: true,
  },
  optimizeDeps: {
    include: ['motion/react', 'recharts', 'sonner'],
  },
})
