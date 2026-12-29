import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  define: { __VERSION__: JSON.stringify(version) },
  build: {
    target: ['es2022', 'chrome111', 'firefox113', 'safari16.4'],
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
    copyPublicDir: !isSsrBuild,
    // Read, then removed, by scripts/prerender.ts.
    manifest: !isSsrBuild,
  },
  worker: { format: 'es' },
}));
