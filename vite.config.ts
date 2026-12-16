import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
export default defineConfig({
  base: process.env.PAGES_BASE || '/',
  plugins: [
    react(),
    tailwind(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Winter Arc',
        short_name: 'Winter Arc',
        description: 'A little better every day.',
        theme_color: '#142333',
        background_color: '#142333',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: { globPatterns: ['**/*.{html,js,css,svg,png,jpg,woff2}'] },
    }),
  ],
})
