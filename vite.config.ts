import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig({
  plugins: [react(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['favicon.svg', 'ceo-planner-avatar.webp', 'ceo-planner-icon.svg'],
    manifest: {
      name: 'Ceo Planner', short_name: 'Ceo Planner',
      description: 'ระบบวางแผนและจัดการกิจกรรมโรงเรียน',
      theme_color: '#00552d', background_color: '#f7f7ef',
      display: 'standalone', orientation: 'portrait',
      start_url: '/', scope: '/',
      icons: [
        { src: '/ceo-planner-icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        { src: '/ceo-planner-avatar.webp', sizes: '192x192', type: 'image/webp' }
      ]
    },
    workbox: { importScripts: ['/push-handler.js'], globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,woff2}'], navigateFallback: '/index.html' }
  })]
});


