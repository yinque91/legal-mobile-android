const CACHE_NAME = 'legal-mobile-shell-v1';
const INDEX_KEY = '/index.html';

// Assets to precache on install
const SHELL_ASSETS = [
  './index.html',
  './manifest.webmanifest',
  './icons/app-icon.svg',
];

// Build assets injected by vite plugin (JS, CSS, WASM) — cached best-effort
const BUILD_ASSETS = ['./assets/wllama-DTxmcCWH.wasm', './assets/wllama-JeypyGAC.wasm', './assets/index-D7ZAZP0C.css', './assets/index-Bs3T6C3F.js', './index.html'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => cacheBestEffort(BUILD_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'CACHE_URLS' && Array.isArray(event.data.urls)) {
    event.waitUntil(cacheBestEffort(event.data.urls));
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigate(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

// ── Strategies ──

async function handleNavigate(request) {
  const cache = await caches.open(CACHE_NAME);

  try {
    const res = await fetch(request);
    // Strip redirect — store a clean 200 copy under our canonical key
    const clean = stripRedirect(res);
    if (clean.ok) cache.put(INDEX_KEY, clean.clone());
    return clean;
  } catch (_) {
    // Offline — serve cached index.html
    const cached = await cache.match(INDEX_KEY);
    if (cached) return cached;

    return new Response(
      '<!DOCTYPE html><html><body style="font-family:system-ui;display:grid;place-items:center;height:100vh;margin:0">' +
      '<p>Open this app while online first to enable offline mode.</p></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html' } }
    );
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const res = await fetch(request);
    if (res.ok && !res.redirected) {
      cache.put(request, res.clone());
    }
    return res;
  } catch (_) {
    return new Response('', { status: 503 });
  }
}

// ── Helpers ──

/**
 * If a response went through a redirect, re-wrap it as a plain 200
 * so the service worker can serve it for navigation requests.
 */
function stripRedirect(response) {
  if (!response.redirected) return response;
  return new Response(response.body, {
    status: 200,
    statusText: 'OK',
    headers: response.headers,
  });
}

async function cacheBestEffort(urls) {
  const cache = await caches.open(CACHE_NAME);
  await Promise.allSettled(
    [...new Set(urls)].map(async (url) => {
      try {
        const res = await fetch(new Request(url, { credentials: 'same-origin' }));
        if (res.ok) {
          // Store a clean copy — never cache redirects
          await cache.put(url, stripRedirect(res));
        }
      } catch (_) {}
    })
  );
}

