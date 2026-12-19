import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { syncPluginInfo } from './scripts/sync-plugin-info.mjs'
import { syncPluginCode } from './scripts/sync-plugin-code.mjs'

/** Refresh version + changelog facts from the sibling plugin repo when it is present. */
function pluginMetaPlugin(): Plugin {
  return {
    name: 'sync-plugin-meta',
    buildStart() {
      try {
        syncPluginInfo({ quiet: true })
        syncPluginCode({ quiet: true })
      } catch (error) {
        this.warn(`[sync-plugin-meta] skipped: ${(error as Error).message}`)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  // Relative base keeps every asset reachable under the user-site sub-path
  // https://shuoweifu.github.io/dsh-theme-engine/ (or any other sub-path).
  base: './',
  plugins: [react(), tailwindcss(), pluginMetaPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
    // Nested under dist/ so scripts/postbuild.mjs can add the root redirect
    // page and .nojekyll next to it; uploaded as one Pages artifact.
    outDir: 'dist/dsh-theme-engine',
    emptyOutDir: true,
  },
  optimizeDeps: {
    include: ['motion/react', 'recharts', 'sonner'],
  },
})
