import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Standalone site for liquid-glass-js. It is built from the repo root via
// `npm run build:liquid-glass` and emitted to dist/liquid-glass-js/ so it can
// coexist with the DSH Theme Engine site at dist/dsh-theme-engine/ (isolated
// asset paths, isolated localStorage keys, isolated client-side routes).
export default defineConfig({
  root: import.meta.dirname,
  // Relative base keeps every asset reachable under /liquid-glass-js/.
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
    outDir: path.resolve(import.meta.dirname, '../dist/liquid-glass-js'),
    emptyOutDir: true,
  },
  optimizeDeps: {
    include: ['motion/react', 'recharts', 'sonner'],
  },
})
