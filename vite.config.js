import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { createPhotoHandler } from './netlify/functions/photo.mjs'
import { isSecretKey } from './src/lib/keys.js'

/** Adds a Content Security Policy to the built page. */
function contentSecurityPolicy(serverUrl) {
  const server = serverUrl ? ` ${serverUrl} ${serverUrl.replace(/^http/, 'ws')}` : ''
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://images.unsplash.com",
    "font-src 'self' data: blob:",
    `connect-src 'self'${server}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ')

  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  }
}

/** Serves the photo search during `npm run dev`, as Netlify does online. */
function photoSearch(env) {
  const handle = createPhotoHandler({ env })
  return {
    name: 'photo-search',
    configureServer(server) {
      server.middlewares.use('/api/photo', async (req, res) => {
        const { authorization } = req.headers
        const request = new Request(new URL(req.originalUrl, 'http://localhost'), {
          method: req.method,
          headers: authorization ? { authorization } : {},
        })
        const response = await handle(request).catch(() => new Response(null, { status: 502 }))
        res.writeHead(response.status, Object.fromEntries(response.headers))
        res.end(await response.text())
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  // All variables, for the photo search. Only VITE_ ones reach the browser.
  const env = loadEnv(mode, process.cwd(), '')
  if (isSecretKey(env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY contains a secret key. Use the publishable key.')
  }
  if (env.VITE_UNSPLASH_ACCESS_KEY) {
    throw new Error('Rename VITE_UNSPLASH_ACCESS_KEY to UNSPLASH_ACCESS_KEY, or it is public.')
  }

  return {
    plugins: [
      react(),
      photoSearch(env),
      contentSecurityPolicy(env.VITE_SUPABASE_URL?.replace(/\/$/, '')),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon-192.png', 'icon-512.png'],
        workbox: {
          // Everything needed to run offline, including the PDF worker and formula fonts.
          globPatterns: ['**/*.{js,mjs,css,html,png,jpg,woff2}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
        manifest: {
          name: 'StudyFlash',
          short_name: 'StudyFlash',
          description: 'Karteikarten mit verteilter Wiederholung',
          lang: 'de',
          theme_color: '#0f172a',
          background_color: '#0f172a',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          ],
        },
      }),
    ],
  }
})
