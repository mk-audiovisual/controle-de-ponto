/* Controle de Ponto — MK Audiovisual — service worker controle-de-ponto-v43
   Tempo real: navegação rede-primeiro (versão nova entra sem limpar cache),
   Supabase NUNCA em cache (dado sempre fresco), estáticos stale-while-revalidate.
   Instalação tolera arquivo ausente no destino (tutorial/ícone preservado). */
var CACHE = "controle-de-ponto-v43";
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
    "./gravacoes/erro-camera.mp3",
    "./gravacoes/batida-fora-hora.mp3",
    "./gravacoes/boa-noite.mp3",
    "./gravacoes/boa-tarde.mp3",
    "./gravacoes/bom-dia.mp3",
    "./gravacoes/facial-entrada-sucesso.mp3",
    "./gravacoes/facial-saida-sucesso.mp3",
    "./gravacoes/nome-adilton.mp3",
    "./gravacoes/nome-alisson.mp3",
    "./gravacoes/nome-andre.mp3",
    "./gravacoes/nome-carlos.mp3",
    "./gravacoes/nome-claudinei.mp3",
    "./gravacoes/nome-claudinho.mp3",
    "./gravacoes/nome-cleidson.mp3",
    "./gravacoes/nome-dani.mp3",
    "./gravacoes/nome-daniel.mp3",
    "./gravacoes/nome-eduardo.mp3",
    "./gravacoes/nome-erivaldo.mp3",
    "./gravacoes/nome-francisco.mp3",
    "./gravacoes/nome-ivan.mp3",
    "./gravacoes/nome-jackson.mp3",
    "./gravacoes/nome-joao.mp3",
    "./gravacoes/nome-jorge.mp3",
    "./gravacoes/nome-jose.mp3",
    "./gravacoes/nome-josimar.mp3",
    "./gravacoes/nome-juilo.mp3",
    "./gravacoes/nome-julio.mp3",
    "./gravacoes/nome-luan.mp3",
    "./gravacoes/nome-luiz.mp3",
    "./gravacoes/nome-maicon.mp3",
    "./gravacoes/nome-marcos.mp3",
    "./gravacoes/nome-mayara.mp3",
    "./gravacoes/nome-mikael.mp3",
    "./gravacoes/nome-mikaelly.mp3",
    "./gravacoes/nome-rafhael.mp3",
    "./gravacoes/nome-renato.mp3",
    "./gravacoes/nome-rodrigo.mp3",
    "./gravacoes/nome-ryan.mp3",
    "./gravacoes/nome-stephanie.mp3",
    "./gravacoes/nome-thiago.mp3",
    "./gravacoes/nome-wellison.mp3",
    "./gravacoes/nome-wesley.mp3",
    "./gravacoes/nome-yago.mp3",
    "./gravacoes/salva-aparelho.mp3"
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
