import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  ssr: false,
  devtools: { enabled: false },

  modules: ['@vite-pwa/nuxt'],

  css: [
    '@fontsource-variable/inter',
    '@fontsource-variable/fraunces',
    '~/assets/css/main.css',
  ],

  vite: {
    plugins: [tailwindcss()],
  },

  app: {
    pageTransition: false,
    layoutTransition: false,
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'CaloriBOO',
      meta: [
        { name: 'description', content: 'A calm, beautiful calorie and nutrient diary.' },
        { name: 'theme-color', content: '#0a0f0d' },
        { name: 'mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' },
        { name: 'apple-mobile-web-app-title', content: 'CaloriBOO' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'apple-touch-icon', href: '/icons/icon-192.png' },
      ],
    },
  },

  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'CaloriBOO',
      short_name: 'CaloriBOO',
      description: 'A calm, beautiful calorie and nutrient diary.',
      lang: 'en',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      orientation: 'portrait',
      background_color: '#0a0f0d',
      theme_color: '#0a0f0d',
      icons: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    generateSW: {
      globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      navigateFallback: '/',
      navigateFallbackDenylist: [/^\/api\//],
      cleanupOutdatedCaches: true,
      clientsClaim: true,
      skipWaiting: true,
    },
    devOptions: { enabled: false },
  },

  nitro: {
    compressPublicAssets: { gzip: true, brotli: true },
  },

  runtimeConfig: {
    dataDir: process.env.DATA_DIR || './data',
    inviteCode: process.env.APP_INVITE_CODE || 'caloriboo',
    // Calendar day and daily AI quota reset timezone. Keep this in sync with TZ
    // in docker-compose.yml so server logs and day keys agree.
    appTimezone: process.env.APP_TIMEZONE || 'Europe/Kyiv',
    // Public copy lets the client resolve "today" in the same timezone as the server.
    public: {
      appTimezone: process.env.APP_TIMEZONE || 'Europe/Kyiv',
    },
    // Server-only Gemini settings. Private runtimeConfig keys are never sent to the client bundle.
    // The API key is intentionally not inlined at build time: the server reads
    // process.env.GEMINI_API_KEY (or NUXT_GEMINI_API_KEY) at runtime.
    geminiApiKey: '',
    geminiModel: 'gemini-3.8-flash',
    geminiFallbackModel: 'gemini-3.6-flash',
    geminiMaxDailyRequests: 25,
  },

  devServer: { port: 5879 },
})
