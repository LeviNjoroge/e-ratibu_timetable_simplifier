// Offline cache: the app shell and the PDF reader stay available without a connection.
const CACHE = 'eratibu-v3'
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg']

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE)
      await c.addAll(SHELL)
      // precache every built file (including the PDF reader) so a PDF can be opened offline on first use
      try {
        const m = await (await fetch('/.vite/manifest.json')).json()
        const files = new Set()
        for (const v of Object.values(m)) {
          files.add('/' + v.file)
          for (const x of [...(v.css || []), ...(v.assets || [])]) files.add('/' + x)
        }
        await c.addAll([...files])
      } catch {}
      await self.skipWaiting()
    })(),
  )
})
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  )
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  // hashed build assets never change: cache first
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res })))
    return
  }
  // the shared library is live data: never cached here
  if (url.pathname.startsWith('/api/')) return
  // pages: network first, fall back to the cache
  e.respondWith(
    fetch(req)
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)) } return res })
      .catch(() => caches.match(req).then((hit) => hit || (req.mode === 'navigate' ? caches.match('/index.html') : Response.error()))),
  )
})
