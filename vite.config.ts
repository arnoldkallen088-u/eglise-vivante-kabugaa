import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      legacy({
        targets: ['defaults', 'not IE 11'],
        renderLegacyChunks: true,
        modernPolyfills: false,
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        react: path.resolve(__dirname, 'node_modules/react'),
        'react-dom': path.resolve(__dirname, 'node_modules/react-dom'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      target: 'es2020',
      cssMinify: true,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router/') || id.includes('/scheduler/') || id.includes('/react-is/')) {
                return 'vendor-core';
              }
              if (id.includes('/i18next')) {
                return 'vendor-i18n';
              }
              if (id.includes('/lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('/motion')) {
                return 'vendor-animation';
              }
              return 'vendor-other';
            }
            // Route-based chunks
            if (id.includes('/pages/')) {
              const match = id.match(/\/pages\/(\w+)\./);
              if (match) return `page-${match[1].toLowerCase()}`;
            }
          },
          compact: true,
        }
      },
      chunkSizeWarningLimit: 1000,
      sourcemap: false,
    },
  };
});
