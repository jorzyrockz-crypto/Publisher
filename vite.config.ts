import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import pixabayHandler from './api/pixabay.js'
import unsplashHandler from './api/unsplash.js'
import aiHandler from './api/ai.js'
import openAccessHandler from './api/openaccess.js'
import pexelsHandler from './api/pexels.js'
import openclipartHandler from './api/openclipart.js'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    tailwindcss(),
    react(),
    {
      // Serve the real Vercel functions in dev, so `npm run dev` and the
      // deployed site use identical routing and the same environment variables.
      name: 'stock-api-dev-functions',
      configureServer(server) {
        const mount = (path: string, handler: typeof pixabayHandler) => {
          server.middlewares.use(path, (req, res, _next) => {
            handler(req, res).catch((error: unknown) => {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: String(error) }));
            });
          });
        };
        mount('/api/pixabay', pixabayHandler);
        mount('/api/unsplash', unsplashHandler);
        mount('/api/ai', aiHandler);
        mount('/api/openaccess', openAccessHandler);
        mount('/api/pexels', pexelsHandler);
        mount('/api/openclipart', openclipartHandler);
      },
    },
  ],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // Keep the React runtime in its own long-lived cache chunk.
        manualChunks(id: string) {
          if (
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          if (id.includes('/src/context/PublisherContext')) {
            return 'PublisherContext';
          }
          if (
            id.includes('/src/components/workspace/PicturePanel') ||
            id.includes('/src/components/workspace/TablePanel') ||
            id.includes('/src/components/workspace/QrPanel') ||
            id.includes('/src/components/workspace/ShapePanel') ||
            id.includes('/src/components/workspace/StickerPanel') ||
            id.includes('/src/components/workspace/TextEffectsPanel') ||
            id.includes('/src/components/workspace/BatchPicturePanel') ||
            id.includes('/src/components/workspace/BatchArrangePanel')
          ) {
            return 'edit-panels';
          }
          if (
            id.includes('@kittl/little-cms') ||
            id.includes('/src/utils/iccProfiles') ||
            id.includes('/src/utils/iccCmykTransform') ||
            id.includes('/src/components/modals/IccProfileSection')
          ) {
            return 'icc-cmyk';
          }
          if (
            id.includes('/src/components/modals/ShortcutsModal') ||
            id.includes('/src/components/modals/BrandBoardModal') ||
            id.includes('/src/components/modals/BrandKitModal') ||
            id.includes('/src/components/modals/WordArtPickerModal') ||
            id.includes('/src/components/modals/MailMergeModal') ||
            id.includes('/src/components/modals/TarpapelModal')
          ) {
            return 'studio-modals';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api/clipart-free': {
        target: 'https://clipart.free',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/clipart-free/, ''),
      },
      '/api/wikimedia-upload': {
        target: 'https://upload.wikimedia.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/wikimedia-upload/, ''),
        headers: {
          'User-Agent': 'StudioPress/1.0 (Desktop Publishing Studio)',
        },
      },
      '/api/wikimedia-thumb': {
        target: 'https://thumb.wikimedia.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/wikimedia-thumb/, ''),
        headers: {
          'User-Agent': 'StudioPress/1.0 (Desktop Publishing Studio)',
        },
      },
    },
  },
})
