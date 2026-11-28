import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['favicon.svg'],
    manifest: {
      name: 'Smart-Planner', short_name: 'Planner',
      description: 'ระบบวางแผนและจัดการกิจกรรมอัจฉริยะ',
      theme_color: '#0f766e', background_color: '#f8fafc',
      display: 'standalone', orientation: 'portrait',
      start_url: '/', scope: '/',
      icons: [
        { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }
      ]
    },
    workbox: { globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'], navigateFallback: '/index.html' }
  })]
});


