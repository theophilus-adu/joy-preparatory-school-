const PAGES = 'joyprep-pages-v2'
const FILES = 'joyprep-files-v2'
const KEEP = [PAGES, FILES]
const MAX_FILES = 600
const NAVIGATION_WAIT_MS = 6000

const PRECACHE = ['/login', '/offline']
const STATIC_PREFIXES = ['/_next/static/', '/_next/image', '/joyprep-crest.png', '/school-campus.jpg', '/icon.png', '/apple-icon.png']

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PAGES)
      for (const path of PRECACHE) {
        try {
          await storePage(cache, path)
        } catch (error) {
          void error
        }
      }
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys()
      await Promise.all(names.filter((name) => !KEEP.includes(name)).map((name) => caches.delete(name)))
      await self.clients.claim()
    })(),
  )
})

function pageKey(url) {
  const parsed = new URL(url, self.location.origin)
  return new Request(parsed.origin + parsed.pathname)
}

function isHtml(response) {
  return response.ok && !response.redirected && (response.headers.get('content-type') || '').includes('text/html')
}

async function storePage(cache, path) {
  const response = await fetch(path, { credentials: 'same-origin' })
  if (!isHtml(response)) return null
  await cache.put(pageKey(path), response.clone())
  return response
}

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('slow')), ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

async function handleNavigation(request) {
  const cache = await caches.open(PAGES)
  const key = pageKey(request.url)
  const network = fetch(request)
  network
    .then((response) => {
      if (isHtml(response)) return cache.put(key, response.clone())
      return undefined
    })
    .catch(() => undefined)
  try {
    return await withTimeout(network.then((response) => response.clone()), NAVIGATION_WAIT_MS)
  } catch (error) {
    void error
    const hit = await cache.match(key)
    if (hit) return hit
    const path = new URL(request.url).pathname
    if (path === '/login' || path === '/') {
      const login = await cache.match(pageKey('/login'))
      if (login) return login
    }
    const fallback = await cache.match(pageKey('/offline'))
    if (fallback) return fallback
    return network
  }
}

async function trim(cache) {
  const keys = await cache.keys()
  if (keys.length <= MAX_FILES) return
  for (const key of keys.slice(0, keys.length - MAX_FILES)) await cache.delete(key)
}

async function handleStatic(request) {
  const cache = await caches.open(FILES)
  const hit = await cache.match(request)
  if (hit) return hit
  const response = await fetch(request)
  if (response.ok) {
    cache
      .put(request, response.clone())
      .then(() => trim(cache))
      .catch(() => undefined)
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  if (STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(handleStatic(request))
    return
  }

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request))
  }
})

function assetUrls(html) {
  const found = new Set()
  for (const match of html.matchAll(/\/_next\/static\/[^"'\s\\<>]+/g)) found.add(match[0])
  for (const match of html.matchAll(/static\/(?:chunks|css|media)\/[^"'\s\\<>]+\.(?:js|css|woff2?)/g)) {
    found.add('/_next/' + match[0])
  }
  return [...found]
}

async function warm(urls) {
  const pages = await caches.open(PAGES)
  const files = await caches.open(FILES)
  for (const path of urls) {
    try {
      const response = await storePage(pages, path)
      if (!response) continue
      const html = await response.clone().text()
      for (const asset of assetUrls(html)) {
        if (await files.match(asset)) continue
        try {
          const file = await fetch(asset)
          if (!file.ok) continue
          let plain = asset
          try {
            plain = decodeURI(asset)
          } catch (error) {
            void error
          }
          if (plain !== asset) await files.put(plain, file.clone())
          await files.put(asset, file)
        } catch (error) {
          void error
        }
      }
    } catch (error) {
      void error
    }
  }
  await trim(files)
}

self.addEventListener('message', (event) => {
  const data = event.data
  if (data && data.type === 'warm' && Array.isArray(data.urls)) {
    event.waitUntil(warm(data.urls.filter((u) => typeof u === 'string' && u.startsWith('/'))))
  }
})
