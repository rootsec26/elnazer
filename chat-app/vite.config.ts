import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Standalone chat app that reuses the platform's src/lib modules (Supabase
// client, community + DM APIs, activation checks) without touching them.
// Built output lands in the main app's dist under /chat/ so a single Vercel
// deployment serves both the platform and the chat app.
const chatRoot = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = path.resolve(chatRoot, '..');

export default defineConfig({
  root: chatRoot,
  base: '/chat/',
  plugins: [react()],
  // Reuse the platform's env files (.env.local holds VITE_SUPABASE_*).
  envDir: repoRoot,
  publicDir: path.resolve(chatRoot, 'public'),
  resolve: {
    dedupe: ['react', 'react-dom', 'react-router-dom'],
  },
  server: {
    fs: { allow: [repoRoot] },
  },
  build: {
    outDir: path.resolve(chatRoot, '../dist/chat'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 1000,
    sourcemap: false,
    minify: 'esbuild',
  },
});
