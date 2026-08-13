import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import viteCompression from 'vite-plugin-compression';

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
      threshold: 1024, // Only compress files larger than 1KB
      deleteOriginFile: false, // Keep original files
    }),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      manifest: {
        name: 'Masar X',
        short_name: 'Masar X',
        description: 'A platform for sharing knowledge between students',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'logo.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'logo.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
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
          'ui-vendor': ['lucide-react'],
          'three-vendor': ['three', '@react-three/fiber', '@react-three/drei']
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
      'lucide-react'
    ]
  },
  resolve: {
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

  // Development server configuration
  server: {
    port: 5173,
    host: 'localhost',
    hmr: {
      port: 5173,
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
