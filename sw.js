/* Controle de Ponto — MK Audiovisual — service worker v17 */
const CACHE_NAME = "controle-de-ponto-v17";
const APP_SHELL = [
    "./",
    "./index.html","mk-face-auth.js",
    "./manifest.webmanifest",
    "./icon-192.png",
    "./icon-512.png",
    "./icon-180.png",
    "./icon-144.png",
    "./icon-512-maskable.png",
    "./tutorial-ponto.mp4",
    "./gravacoes/bem-vindo.mp3",
    "./gravacoes/enquadre-rosto.mp3",
    "./gravacoes/aguardando-rosto.mp3",
    "./gravacoes/confirmando-rosto.mp3",
    "./gravacoes/reconhecido.mp3",
    "./gravacoes/ponto-registrado.mp3",
    "./gravacoes/desconhecido.mp3",
    "./gravacoes/offline-salvo.mp3",
    "./gravacoes/sincronizado.mp3",
    "./gravacoes/dia-completo.mp3",
    "./gravacoes/ja-registrado.mp3",
    "./gravacoes/erro-camera.mp3"
];
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => Promise.allSettled(APP_SHELL.map((u) => cache.add(u))))
    );
    self.skipWaiting();
});
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
    );
    self.clients.claim();
});
self.addEventListener("fetch", (event) => {
    const url = event.request.url;
    // Supabase: nunca cachear — sempre rede (dados frescos).
    if (url.indexOf("supabase.co") !== -1) {
        event.respondWith(fetch(event.request));
        return;
    }
    if (event.request.mode === "navigate") {
        event.respondWith(
            fetch(event.request)
                .then((r) => {
                    const copy = r.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
                    return r;
                })
                .catch(() => caches.match("./index.html"))
        );
        return;
    }
    event.respondWith(
        caches.match(event.request).then((cached) => {
            const net = fetch(event.request)
                .then((r) => {
                    if (r && r.ok) {
                        const copy = r.clone();
                        caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
                    }
                    return r;
                })
                .catch(() => cached);
            return cached || net;
        })
    );
});
