import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  server: {
    port: 17850,
    strictPort: true,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png', 'apple-touch-icon.png', 'assets/*.png'],
      manifest: {
        name: '爆速タイプクリッカー 〜ババアと伝説のキーボード〜',
        short_name: '爆速タイパー',
        description: '広告ゼロ・脳汁全開のCookie Clicker風高速タイピングゲーム！',
        theme_color: '#06040d',
        background_color: '#06040d',
        display: 'standalone',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
    }),
  ],
});
