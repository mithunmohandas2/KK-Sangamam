"use strict";
const CACHE = 'sangamam-v1';
const OFFLINE_PAGE = '/offline.html';
const PRECACHE = [
    '/', OFFLINE_PAGE, '/manifest.webmanifest',
    '/icon-192.png', '/icon-512.png', '/fonts/gayathri-malayalam-700.woff2',
];
const UNAVAILABLE_STATUSES = [502, 503, 504];
const worker = self;
worker.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);
        await cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' })));
        await worker.skipWaiting();
    })());
});
worker.addEventListener('activate', (event) => {
    event.waitUntil(worker.clients.claim());
});
async function navigate(request, url) {
    try {
        const response = await fetch(request);
        if (!UNAVAILABLE_STATUSES.includes(response.status))
            return response;
    }
    catch (_a) {
        // A stopped server or lost connection can reject the request.
    }
    const cache = await caches.open(CACHE);
    if (url.pathname === '/' && url.searchParams.get('offline') === '1') {
        const home = await cache.match('/');
        if (home)
            return home;
    }
    return (await cache.match(OFFLINE_PAGE)) || Response.error();
}
async function getStaticAsset(request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);
    if (cached)
        return cached;
    const response = await fetch(request);
    if (response.ok)
        await cache.put(request, response.clone());
    return response;
}
worker.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== worker.location.origin || url.pathname.startsWith('/api/')) {
        return;
    }
    if (request.mode === 'navigate') {
        event.respondWith(navigate(request, url));
    }
    else if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/fonts/')) {
        event.respondWith(getStaticAsset(request));
    }
});
