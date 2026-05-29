/**
 * sw.js — Service Worker do Celeridade OS (PWA)
 * Estratégia segura para SPA + Supabase:
 *  - Ignora requisições cross-origin (Supabase, Google, etc.) → vão direto à rede
 *  - Ignora não-GET
 *  - Navegações (HTML): network-first com fallback ao index em cache (offline)
 *  - Assets estáticos same-origin: cache-first com atualização em background
 */
const CACHE = 'celeridade-os-v1'
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(APP_SHELL)).catch(() => {})
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)

  // Só same-origin GET — Supabase/Google passam direto
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // Navegações → network-first, fallback offline ao index
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put('/index.html', copy)).catch(() => {})
          return res
        })
        .catch(() => caches.match('/index.html').then((r) => r || caches.match('/')))
    )
    return
  }

  // Assets → cache-first com revalidação
  event.respondWith(
    caches.match(request).then((cached) => {
      const fetchPromise = fetch(request)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {})
          }
          return res
        })
        .catch(() => cached)
      return cached || fetchPromise
    })
  )
})
