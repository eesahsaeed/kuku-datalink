import dotenv from 'dotenv';
dotenv.config();

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';
import tailwindcss from '@tailwindcss/vite';
import jsconfigPaths from 'vite-jsconfig-paths';
import { fileURLToPath } from 'node:url';

const appRoot = fileURLToPath(new URL('./src/app', import.meta.url));

const LIVE_BACKEND_URL = 'https://kuku-datalink.onrender.com';

const normalizeBackendUrl = (value = '') =>
  String(value || '')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api$/i, '');

const proxyBackendTarget =
  normalizeBackendUrl(process.env.VITE_BACKEND_URL || process.env.VITE_API_BASE_URL) ||
  'http://10.126.160.239:3001';

// https://vitejs.dev/config/
export default defineConfig({
  publicDir: 'src/app/assets',
  define: {
    'import.meta.env.ERUDA_LOAD': JSON.stringify(
      process.env.ERUDA_LOAD || 'false'
    ),
  },
  plugins: [
    tailwindcss(),
    react({
      // Ensures the compiler automatically imports the JSX runtime
      jsxRuntime: 'automatic',
    }),
    jsconfigPaths(),
    legacy({
      targets: ['Android >= 4.4', 'Chrome >= 30'],
      modernTargets: [
        'Chrome >= 67',
        'Edge >= 79',
        'Firefox >= 68',
        'Safari >= 14',
      ],
      additionalLegacyPolyfills: ['regenerator-runtime/runtime'],
    }),
  ],
  resolve: {
    alias: {
      '@': appRoot,
    },
  },
  esbuild: {
    // This forces esbuild to use the JSX loader for .js files
    loader: 'jsx',
    include: /src\/.*\.(js|jsx)$/, // Apply JSX parsing to app JavaScript and JSX files
    exclude: [],
  },
  optimizeDeps: {
    esbuildOptions: {
      loader: {
        '.js': 'jsx',
      },
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        quietDeps: true,
        silenceDeprecations: ['abs-percent'],
      },
    },
  },
  server: {
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    },
    proxy: {
      '/api': {
        target: proxyBackendTarget,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist/app',
  },
});
