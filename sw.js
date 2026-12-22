/* Controle de Ponto — MK Audiovisual — service worker controle-de-ponto-v37
   Tempo real: navegação rede-primeiro (versão nova entra sem limpar cache),
   Supabase NUNCA em cache (dado sempre fresco), estáticos stale-while-revalidate.
   Instalação tolera arquivo ausente no destino (tutorial/ícone preservado). */
var CACHE = "controle-de-ponto-v37";
var FILES = [
    "./",
    "./index.html",
    "mk-face-auth.js",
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
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.allSettled(FILES.map(function (f) {
      return c.add(new Request(f, { cache: "reload" }));
    }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k.indexOf("controle-de-ponto-") === 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  var url = new URL(e.request.url);
  if (url.hostname.indexOf("supabase.co") !== -1) return; /* dados: sempre rede */
  if (url.origin !== self.location.origin) return; /* CDN etc.: rede */
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then(function (res) {
      if(!res.ok) return caches.match("index.html").then(function(c){ return c || res; });
      var copia = res.clone();
      caches.open(CACHE).then(function (c) { c.put("index.html", copia); });
      return res;
    }).catch(function () { return caches.match("index.html"); }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(function (hit) {
    var rede = fetch(e.request).then(function (res) {
      if (res && res.ok) {
        var copia = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
      }
      return res;
    }).catch(function () { return hit; });
    return hit || rede;
  }));
});
self.addEventListener("message", function (e) {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});
