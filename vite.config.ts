import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const basePath = (globalThis as any).process?.env?.VITE_BASE_PATH || '/';

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: basePath,
        name: 'CONTROL RESTAURANTE',
        short_name: 'CONTROL RESTAURANTE',
        description: 'Gestión de almacén, equipo, mensajes, eventos y tareas de restaurante',
        start_url: basePath,
        scope: basePath,
        display: 'standalone',
        theme_color: '#0F172A',
        background_color: '#0F172A',
        icons: [
          { src: `${basePath}pwa-192x192.png`, sizes: '192x192', type: 'image/png' },
          { src: `${basePath}pwa-512x512.png`, sizes: '512x512', type: 'image/png' },
          { src: `${basePath}pwa-maskable-512x512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { maximumFileSizeToCacheInBytes: 6 * 1024 * 1024 },
    }),
  ],
});
