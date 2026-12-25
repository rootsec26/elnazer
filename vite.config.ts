import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import viteCompression from 'vite-plugin-compression';
import { VitePWA } from 'vite-plugin-pwa';
import { configDefaults } from 'vitest/config';

// Production-only plugin: strip data-testid and React debugging attributes from HTML
function stripTestAttributes() {
  return {
    name: 'strip-test-attributes',
    enforce: 'post' as const,
    transformIndexHtml(html: string) {
      if (process.env.NODE_ENV !== 'production') return html;
      return html
        .replace(/\s*data-testid="[^"]*"/g, '')
        .replace(/\s*data-test="[^"]*"/g, '')
        .replace(/\s*data-cy="[^"]*"/g, '')
        .replace(/\s*data-qa="[^"]*"/g, '')
        .replace(/\s*data-reactroot="[^"]*"/g, '')
        .replace(/\s*data-reactid="[^"]*"/g, '');
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    stripTestAttributes(),
    viteCompression({
      algorithm: 'gzip',
      ext: '.gz',
      threshold: 1024,
      deleteOriginFile: false,
    }),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      outDir: 'dist',
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      manifest: false,
      injectManifest: {
        globPatterns: [
          'index.html',
          'offline.html',
          'manifest.webmanifest',
          'manifest.json',
          'assets/**/*.{js,css,woff,woff2,ttf,otf}',
          'icon-16x16.png',
          'icon-32x32.png',
          'icon-192x192.png',
          'icon-512x512.png',
          'icon-maskable-192x192.png',
          'icon-maskable-512x512.png',
          'apple-touch-icon.png',
          'favicon.ico',
          'brand-logo.png',
          'logo.png',
        ],
        globIgnores: [
          'downloads/**',
          '.well-known/**',
          '**/*.apk',
          '**/*.{mp4,webm,mov,m4v,zip}',
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    })
  ],
  build: {
    // Increase chunk size warning limit
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'supabase-vendor': ['@supabase/supabase-js'],
          'ui-vendor': ['lucide-react']
        }
      }
    },
    // Belt-and-suspenders: esbuild drops console/debugger BEFORE Terser minifies
    esbuild: {
      drop: ['console', 'debugger'],
      pure: ['console.log', 'console.debug', 'console.warn', 'console.info'],
    },
    // Enable minification and compression
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        passes: 3,
        unsafe: false,
      },
      mangle: {
        safari10: true,
      },
      format: {
        comments: false,
      }
    },
    // Optimize CSS
    cssMinify: true,
    // Disable sourcemaps in production — no source code exposure
    sourcemap: false,
    // Additional optimizations
    reportCompressedSize: false, // Don't report compressed sizes to speed up build
  },
  optimizeDeps: {
    // Force pre-bundle React and related packages to prevent duplicate instances
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      '@supabase/supabase-js',
      'katex',
      'lucide-react',
      'react-markdown',
      'remark-gfm'
    ]
  },
  resolve: {
    alias: {
      '@': '/src',
    },
    // Deduplicate React packages to prevent multiple instances
    dedupe: [
      'react',
      'react-dom',
      'react-router-dom',
      'react/jsx-runtime',
      'react/jsx-dev-runtime'
    ]
  },
  // Ensure .env files are loaded from project root
  envPrefix: 'VITE_',

  // Strip dev-only globals from production builds
  define: {
    __DEV__: JSON.stringify(false),
  },

  test: {
    // Playwright specs live in e2e/ — they must not be collected by vitest.
    exclude: [...configDefaults.exclude, 'e2e/**', 'chat-app/**'],
  },

  // Development server configuration
  server: {
    port: 3000,
    host: 'localhost',
    watch: {
      // Electron build output lives inside the repo — don't watch it or
      // vite crashes on transient .tmp files during electron-builder runs.
      ignored: [
        '**/desktop/release/**',
        '**/desktop/node_modules/**',
        '**/desktop-chat/release/**',
        '**/desktop-chat/node_modules/**',
      ],
    },
    proxy: {
      // Local stand-in for Vercel serverless functions (see scripts/dev-api-server.mjs)
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
      },
    },
    hmr: {
      port: 3000,
      host: 'localhost'
    },
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'X-XSS-Protection': '1; mode=block',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'geolocation=(), microphone=(), camera=()'
    }
  }
});
