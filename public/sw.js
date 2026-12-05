const BUILD = "dev"
const ASSETS = []
const CACHE = `crayon-castle-v2-${BUILD}`
const SHELL = ["/", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll([...SHELL, ...ASSETS]))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  )
})

const isBuiltAsset = (url) => url.pathname.startsWith("/assets/")

const cacheFirst = (request) =>
  caches.match(request, { ignoreVary: true }).then(
    (cached) =>
      cached ??
      fetch(request).then((response) => {
        const type = response.headers.get("content-type") ?? ""
        if (response.ok && !type.includes("text/html")) {
          const copy = response.clone()
          caches.open(CACHE).then((cache) => cache.put(request, copy))
        }
        return response
      })
  )

const networkFirst = (request) =>
  fetch(request)
    .then((response) => {
      const copy = response.clone()
      caches.open(CACHE).then((cache) => cache.put(request, copy))
      return response
    })
    .catch(() => caches.match(request).then((cached) => cached ?? caches.match("/")))

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== "GET" || url.origin !== location.origin) return
  event.respondWith(isBuiltAsset(url) ? cacheFirst(event.request) : networkFirst(event.request))
})
