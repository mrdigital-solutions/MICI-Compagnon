import { rmSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// `--mode android` : interface embarquée dans l'APK Google Play (dossier android/),
// sans service worker (l'appli Android sert déjà les fichiers hors connexion).
export default defineConfig(({ mode }) => ({
  base: './',
  build: mode === 'android' ? { outDir: 'dist-android', emptyOutDir: true } : undefined,
  server: {
    port: 5175,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  plugins: [
    react(),
    tailwindcss(),
    // Visuels réseaux sociaux : jamais affichés dans l'appli Android
    mode === 'android' && {
      name: 'sans-visuels-sociaux',
      closeBundle() {
        for (const f of ['fb-cover.png', 'fb-tuto-install.png']) rmSync(`dist-android/${f}`, { force: true })
      },
    },
    VitePWA({
      disable: mode === 'android',
      registerType: 'autoUpdate',
      includeAssets: ['logo-round.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'MICI Compagnon — Suivi & Biothérapie',
        short_name: 'MICI Compagnon',
        description:
          'Application mobile-first de suivi des MICI (Crohn, RCH), des injections de biothérapie et des bilans biologiques.',
        theme_color: '#f7f9f8',
        background_color: '#fbf8f4',
        display: 'standalone',
        orientation: 'portrait',
        scope: './',
        start_url: './',
        lang: 'fr',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,ico,woff2,mp3}'],
        // Visuels réseaux sociaux : inutiles dans l'app. Images des conseils : mises en
        // cache à la première consultation plutôt que téléchargées à l'installation.
        globIgnores: ['**/fb-*.png', '**/tips/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/tips/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'tips-images',
              expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
          {
            // Worker pdf.js (.mjs, ~1,3 Mo) : mis en cache au premier import de PDF
            urlPattern: ({ url }) => url.pathname.endsWith('.mjs'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'pdf-worker',
              expiration: { maxEntries: 4 },
            },
          },
        ],
      },
    }),
  ],
}))
