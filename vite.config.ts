import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  // Base path. In CI the deploy workflow sets VITE_BASE to "/<repo-name>/" so the
  // build works under a GitHub Pages project subpath. Defaults to "/" for local dev.
  base: process.env.VITE_BASE ?? '/',
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  worker: { format: 'es' },
  // onnxruntime-web ships its own wasm; let it load as-is instead of pre-bundling.
  optimizeDeps: { exclude: ['onnxruntime-web'] },
})
