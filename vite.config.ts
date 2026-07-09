import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // ES module workers so `new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })` works.
  worker: { format: 'es' },
  // transformers.js is loaded lazily via dynamic import; don't pre-bundle its
  // heavy onnxruntime-web dependency at dev startup.
  optimizeDeps: { exclude: ['@huggingface/transformers'] },
});
