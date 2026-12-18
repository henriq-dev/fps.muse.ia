/* BUG HUNTER — service worker do PWA opcional (item 52,
   v1.3.3; index.html de deploy na v1.3.4; diagnóstico de
   precache e troca de versão testáveis na v1.3.6)
   Gerado pelo build.js a partir de src/pwa/sw.template.js.
   Só existe quando o jogo é hospedado em http(s) junto do
   manifest e dos ícones; o HTML solto não registra nada.
   Estratégia: precache do jogo e dos arquivos do PWA na
   instalação, cache-first depois — abrir offline funciona e
   uma versão nova troca o cache inteiro pelo nome.
   O precache guarda os dois nomes do mesmo HTML: index.html
   (raiz do deploy, start_url do manifest) e jogo-fps-3d.html
   (nome histórico — link antigo continua abrindo offline).
   Falha de precache NÃO é silenciosa: vai pro console do
   service worker e pras páginas por postMessage (a página
   guarda em pwaDiagnostics; em ?test também avisa no
   console). Item crítico faltando (index/manifest) falha a
   instalação pra não mascarar pacote incompleto; item
   opcional faltando é registrado e o resto instala. */
"use strict";
var CACHE = "__CACHE_NAME__";
var VERSION = "__VERSION__";
var CACHE_PREFIX = "bug-hunter-";
var PRECACHE = [
  "./index.html",
  "./jogo-fps-3d.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png"
];
var PRECACHE_CRITICAL = ["./index.html", "./manifest.webmanifest"];
function reportDiagnostic(event, url, error) {
  var rec = {
    type: "bug-hunter-pwa",
    event: event,
    url: url || "",
    error: error && error.message ? String(error.message)
      : (error ? String(error) : ""),
    version: VERSION,
    cache: CACHE
  };
  if (self.console && console.warn)
    console.warn("[BUG HUNTER PWA] " + event +
      (url ? " " + url : "") +
      (rec.error ? ": " + rec.error : ""));
  if (self.clients && clients.matchAll) {
    clients.matchAll({ includeUncontrolled: true })
      .then(function (list) {
        list.forEach(function (client) {
          try { client.postMessage(rec); } catch (e) {
            if (self.console && console.warn)
              console.warn("[BUG HUNTER PWA] " +
                "diagnostic-post-failure: " +
                (e && e.message ? e.message : e));
          }
        });
      })
      .catch(function (err) {
        if (self.console && console.warn)
          console.warn("[BUG HUNTER PWA] " +
            "diagnostic-clients-failure: " +
            (err && err.message ? err.message : err));
      });
  }
  return rec;
}
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      var failures = [];
      /* um por um: arquivo opcional faltando não derruba o
         resto, mas cada falha fica registrada */
      return Promise.all(PRECACHE.map(function (url) {
        return cache.add(url).catch(function (err) {
          failures.push(reportDiagnostic(
            "precache-failure", url, err));
        });
      })).then(function () {
        var critical = failures.filter(function (f) {
          return PRECACHE_CRITICAL.indexOf(f.url) >= 0;
        });
        if (critical.length)
          throw new Error("precache crítico incompleto: " +
            critical.map(function (f) { return f.url; })
              .join(", "));
        return null;
      });
    }).then(function () { return self.skipWaiting(); })
  );
});
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      /* troca de versão: só caches antigos do próprio jogo;
         cache de outro app na mesma origem fica intacto */
      return Promise.all(names.map(function (name) {
        if (name !== CACHE &&
            name.indexOf(CACHE_PREFIX) === 0)
          return caches.delete(name);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) {
            return cache.put(req, copy);
          }).catch(function (err) {
            reportDiagnostic("runtime-cache-failure",
              url.pathname, err);
          });
        }
        return res;
      }).catch(function (err) {
        if (req.mode === "navigate")
          return caches.match("./index.html").then(function (hit) {
            return hit || caches.match("./jogo-fps-3d.html");
          });
        reportDiagnostic("offline-fetch-failure",
          url.pathname, err);
        return Response.error();
      });
    })
  );
});
