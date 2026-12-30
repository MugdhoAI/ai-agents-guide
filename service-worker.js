const CACHE_PREFIX = 'ai-agents-guide-';
const CACHE_NAME = `${CACHE_PREFIX}v3`;

const ASSETS = [
    './',
    './index.html',
    './concepts.html',
    './codex.html',
    './claude-code.html',
    './hermes.html',
    './gemini-cli.html',
    './freebuff.html',
    './404.html',
    './style.css',
    './script.js',
    './manifest.webmanifest',
    './assets/favicon.svg',
    './assets/ai-agents-guide-hero.svg'
];
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(
                ASSETS.map(asset => new Request(
                    new URL(asset, self.registration.scope),
                    { cache: 'reload' }
                ))
            ))
    );
});
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key =>
                        key.startsWith(CACHE_PREFIX) &&
                        key !== CACHE_NAME
                    )
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});
const assetURLs = new Set(
    ASSETS.map(asset => new URL(asset, self.registration.scope).href)
);

self.addEventListener('fetch', event => {
    const request = event.request;

    if (request.method !== 'GET') return;

    const url = new URL(request.url);
    url.search = '';

    if (!assetURLs.has(url.href)) return;

    event.respondWith(
        (async () => {
            const cache = await caches.open(CACHE_NAME);

            try {
                const response = await fetch(request, {
                    cache: 'no-cache'
                });

                if (response.ok) {
                    try {
                        await cache.put(url.href, response.clone());
                    } catch {
                        // Cache failures must not block online content.
                    }
                }

                return response;
            } catch {
                return await cache.match(url.href) || Response.error();
            }
        })()
    );
});
