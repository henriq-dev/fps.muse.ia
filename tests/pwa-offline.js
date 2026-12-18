#!/usr/bin/env node
/* BUG HUNTER - cenario PWA instalacao/atualizacao/offline
   (v1.3.6)
   Uso:
     node tests/pwa-offline.js [--static]
       Validacao estatica reforca (manifest, icones, precache,
       diagnostico sem catch silencioso, controllerchange na
       pagina) + simulacao do service worker gerado numa VM
       com CacheStorage/fetch falsos: instalacao completa,
       falha opcional registrada, falha critica derrubando a
       instalacao, ativacao removendo cache antigo do jogo
       (e mantendo outro app) e fetch de navegacao offline
       respondendo o index do cache. Sem rede, sem navegador.
     node tests/pwa-offline.js --browser
       Navegador real (Chrome/Chromium headless, CHROME_BIN;
       Node >= 22): serve a pasta, abre index.html?test=pwa
       (registro, ativacao/controllerchange, itens do cache,
       troca de versao removendo cache antigo, cache sem
       rede), depois emula offline no CDP, recarrega e
       confere o jogo abrindo do cache. Instalacao pelo
       prompt continua criterio do navegador/aparelho:
       roteiro manual no src/README.md.
   Saida: 0 ok, 1 falha, 2 ambiente sem navegador (--browser). */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { serveStatic, launchChrome } =
  require("./browser-cdp");

const root = path.join(__dirname, "..");
const args = process.argv.slice(2);
let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? "ok    " : "FALHA ") + name +
    (detail ? " - " + detail : ""));
  if (!cond) failures++;
}
function readRel(rel) {
  const file = path.join(root, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

function staticChecks() {
  const html = readRel("index.html");
  const manifestText = readRel("manifest.webmanifest");
  const sw = readRel("sw.js");
  const version = (html.match(/version:"(v[0-9.]+)"/) || [])[1] || "";
  check("index.html presente com versao", !!version, version);
  check("index.html identico ao jogo-fps-3d.html",
    html.length > 0 && html === readRel("jogo-fps-3d.html"));
  let manifest = null;
  try { manifest = JSON.parse(manifestText); } catch (e) {}
  check("manifest e JSON valido", !!manifest);
  if (manifest) {
    check("manifest start_url/id/scope na raiz",
      manifest.start_url === "./index.html" &&
      manifest.id === "./index.html" &&
      manifest.scope === "./");
    check("manifest standalone paisagem",
      manifest.display === "standalone" &&
      manifest.orientation === "landscape");
    for (const size of [192, 512]) {
      const icon = (manifest.icons || []).find(
        (i) => i.sizes === size + "x" + size);
      const file = icon ? path.join(root, icon.src) : "";
      const buf = file && fs.existsSync(file)
        ? fs.readFileSync(file) : null;
      check("icone " + size + " PNG mede " + size + "px",
        !!buf && buf.readUInt32BE(16) === size &&
        buf.readUInt32BE(20) === size);
    }
  }
  check("service worker com cache da versao",
    sw.includes('"bug-hunter-' + version + '"'));
  for (const url of ["./index.html", "./jogo-fps-3d.html",
      "./manifest.webmanifest", "./icon-192.png",
      "./icon-512.png"])
    check("precache inclui " + url, sw.includes('"' + url + '"'));
  check("precache critico declarado",
    sw.includes("PRECACHE_CRITICAL") &&
    sw.includes("precache crítico incompleto"));
  check("falha de precache vira diagnostico",
    sw.includes("precache-failure") &&
    sw.includes("postMessage") &&
    sw.includes("console.warn"));
  check("sem catch silencioso no service worker",
    !/catch\(function\s*\(\)\s*\{\}\)/.test(sw) &&
    !/catch\(\(\)\s*=>\s*\{\}\)/.test(sw));
  check("ativacao limpa so caches do jogo e assume clientes",
    sw.includes("CACHE_PREFIX") &&
    sw.includes("caches.delete") &&
    sw.includes("clients.claim") &&
    sw.includes("skipWaiting"));
  check("fetch offline de navegacao cai pro index",
    sw.includes('req.mode === "navigate"') &&
    sw.includes('caches.match("./index.html")'));
  check("pagina escuta controllerchange e prompt",
    html.includes("controllerchange") &&
    html.includes("beforeinstallprompt") &&
    html.includes("pwaDiagnostics"));
  check("cenario executavel via ?test=pwa",
    html.includes("runPwaScenario") &&
    html.includes("__bugHunterPwaResult"));
  return { html, sw, version };
}

/* ----- simulacao do service worker numa VM ----- */
function makeSwWorld(swCode, options) {
  options = options || {};
  const origin = "http://127.0.0.1:8765";
  const handlers = {};
  const messages = [];
  const warnings = [];
  const state = { skipWaiting: false, claimed: false,
    offline: !!options.offline };
  const failUrls = new Set(options.failUrls || []);
  function abs(url) {
    return new URL(url, origin + "/").href;
  }
  function fakeFetch(url) {
    const href = abs(typeof url === "string" ? url : url.url);
    const rel = new URL(href).pathname.replace(/^\//, "");
    if (state.offline || failUrls.has("./" + rel) ||
        failUrls.has(rel))
      return Promise.reject(new Error("fetch falhou: " + rel));
    const file = path.join(root, rel);
    if (!fs.existsSync(file))
      return Promise.resolve(new Response("not found",
        { status: 404 }));
    return Promise.resolve(new Response(
      fs.readFileSync(file), { status: 200 }));
  }
  class FakeCache {
    constructor() { this.entries = new Map(); }
    add(url) {
      return fakeFetch(url).then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return this.put(url, res);
      });
    }
    put(req, res) {
      const href = abs(typeof req === "string" ? req : req.url);
      this.entries.set(href, res.clone());
      return Promise.resolve();
    }
    keys() {
      return Promise.resolve([...this.entries.keys()]
        .map((url) => ({ url })));
    }
    match(req, opts) {
      let href = abs(typeof req === "string" ? req : req.url);
      if (opts && opts.ignoreSearch) href = href.split("?")[0];
      for (const [key, res] of this.entries) {
        const candidate = opts && opts.ignoreSearch
          ? key.split("?")[0] : key;
        if (candidate === href)
          return Promise.resolve(res.clone());
      }
      return Promise.resolve(undefined);
    }
  }
  const cacheMap = new Map();
  const caches = {
    open(name) {
      if (!cacheMap.has(name)) cacheMap.set(name, new FakeCache());
      return Promise.resolve(cacheMap.get(name));
    },
    keys() { return Promise.resolve([...cacheMap.keys()]); },
    delete(name) { return Promise.resolve(cacheMap.delete(name)); },
    match(req, opts) {
      const list = [...cacheMap.values()];
      let chain = Promise.resolve(undefined);
      for (const cache of list)
        chain = chain.then((hit) => hit || cache.match(req, opts));
      return chain;
    }
  };
  const sandbox = {
    console: { warn: (...a) => warnings.push(a.join(" ")),
      log: () => {} },
    URL, Response, Promise, Error,
    caches,
    fetch: fakeFetch,
    location: { origin },
    clients: {
      claim: () => { state.claimed = true;
        return Promise.resolve(); },
      matchAll: () => Promise.resolve([{
        postMessage: (msg) => messages.push(msg)
      }])
    },
    skipWaiting: () => { state.skipWaiting = true;
      return Promise.resolve(); },
    addEventListener: (name, fn) => { handlers[name] = fn; }
  };
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(swCode, sandbox, { filename: "sw.js" });
  async function fire(name, event) {
    let waited = null;
    const ev = Object.assign({
      waitUntil(p) { waited = Promise.resolve(p); },
      respondWith(p) { waited = Promise.resolve(p); }
    }, event || {});
    handlers[name](ev);
    return waited;
  }
  return { handlers, messages, warnings, state, caches,
    cacheMap, fire, origin };
}

async function simulationChecks(sw, version) {
  const cacheName = "bug-hunter-" + version;
  /* instalacao completa */
  let world = makeSwWorld(sw);
  await world.fire("install");
  const installed = world.cacheMap.get(cacheName);
  check("simulacao: instalacao precacheia 5 itens",
    !!installed && installed.entries.size === 5,
    installed ? installed.entries.size + " itens" : "sem cache");
  check("simulacao: instalacao chama skipWaiting",
    world.state.skipWaiting);
  check("simulacao: instalacao sem diagnostico de falha",
    world.messages.length === 0);
  /* falha opcional registrada, instalacao segue */
  world = makeSwWorld(sw, { failUrls: ["./icon-512.png"] });
  await world.fire("install");
  check("simulacao: icone faltando nao derruba instalacao",
    world.state.skipWaiting &&
    world.cacheMap.get(cacheName).entries.size === 4);
  check("simulacao: falha opcional registrada e avisada",
    world.messages.some((m) =>
      m.event === "precache-failure" &&
      m.url === "./icon-512.png") &&
    world.warnings.some((w) => w.includes("icon-512")));
  /* falha critica derruba a instalacao */
  world = makeSwWorld(sw, { failUrls: ["./index.html"] });
  let criticalRejected = false;
  try { await world.fire("install"); }
  catch (e) {
    criticalRejected = /precache crítico/.test(e.message);
  }
  check("simulacao: index faltando falha a instalacao",
    criticalRejected && !world.state.skipWaiting);
  check("simulacao: falha critica registrada",
    world.messages.some((m) =>
      m.event === "precache-failure" &&
      m.url === "./index.html"));
  /* ativacao: troca de versao */
  world = makeSwWorld(sw);
  await world.fire("install");
  await world.caches.open("bug-hunter-v0.0.0-antigo");
  await world.caches.open("outro-app-v1");
  await world.fire("activate");
  const names = await world.caches.keys();
  check("simulacao: ativacao remove cache antigo do jogo",
    !names.includes("bug-hunter-v0.0.0-antigo"));
  check("simulacao: ativacao mantem atual e outro app",
    names.includes(cacheName) &&
    names.includes("outro-app-v1"));
  check("simulacao: ativacao assume clientes (claim)",
    world.state.claimed);
  /* offline: navegacao e asset pelo cache */
  world.state.offline = true;
  const navRes = await world.fire("fetch", {
    request: { url: world.origin + "/rota-qualquer",
      method: "GET", mode: "navigate" }
  });
  const navText = navRes ? await navRes.text() : "";
  check("simulacao: navegacao offline responde o index",
    navText.includes('version:"' + version + '"'));
  const assetRes = await world.fire("fetch", {
    request: { url: world.origin + "/icon-192.png",
      method: "GET", mode: "same-origin" }
  });
  check("simulacao: asset offline vem do cache",
    !!assetRes && assetRes.ok);
  const missRes = await world.fire("fetch", {
    request: { url: world.origin + "/nao-existe.txt",
      method: "GET", mode: "same-origin" }
  });
  check("simulacao: offline sem cache nao inventa resposta",
    !!missRes && !missRes.ok &&
    world.messages.some((m) =>
      m.event === "offline-fetch-failure"));
}

async function browserRun() {
  const served = await serveStatic(root);
  let browser = null;
  try {
    browser = await launchChrome({ width: 1280, height: 720 });
    await browser.navigate(served.origin +
      "/index.html?test=pwa");
    const result = await browser.waitFor(
      "window.__bugHunterPwaResult||null", 120000,
      "cenario PWA");
    for (const step of result.steps)
      console.log((step.status === "pass" ? "ok    " :
        step.status === "skip" ? "pula  " : "FALHA ") +
        step.label + " - " + step.detail);
    check("cenario PWA no navegador sem falhas", result.ok,
      result.passed + " ok, " + result.skipped +
      " pulados, " + result.failed + " falhas");
    /* abertura offline de verdade: rede emulada fora, reload */
    await browser.send("Network.emulateNetworkConditions", {
      offline: true, latency: 0,
      downloadThroughput: 0, uploadThroughput: 0
    });
    await browser.send("Page.reload", { ignoreCache: false });
    await new Promise((r) => setTimeout(r, 4000));
    const offlineState = await browser.evaluate(
      "({version:(document.getElementById('versionKicker')" +
      "||{}).textContent||''," +
      "menu:!!document.getElementById('menuOv')," +
      "controller:!!(navigator.serviceWorker&&" +
      "navigator.serviceWorker.controller)})");
    check("reload offline abre o jogo do cache",
      !!offlineState && offlineState.menu &&
      offlineState.controller &&
      offlineState.version.includes(result.version),
      JSON.stringify(offlineState));
    await browser.send("Network.emulateNetworkConditions", {
      offline: false, latency: 0,
      downloadThroughput: -1, uploadThroughput: -1
    });
  } catch (e) {
    console.error("PWA SEM NAVEGADOR: " +
      (e && e.message ? e.message : e));
    console.error("rode --static (estatico + simulacao) ou " +
      "o roteiro manual do src/README.md no aparelho.");
    process.exitCode = 2;
    return;
  } finally {
    if (browser) await browser.close();
    await served.close();
  }
  console.log(failures === 0 ? "PWA BROWSER OK"
    : "PWA BROWSER COM FALHAS");
  process.exitCode = failures === 0 ? 0 : 1;
}

async function main() {
  if (args.includes("--browser")) {
    await browserRun();
    return;
  }
  const { sw, version } = staticChecks();
  if (sw && version) await simulationChecks(sw, version);
  console.log(failures === 0
    ? "PWA STATIC+SIMULACAO OK (instalacao/reload offline " +
      "reais: --browser ou roteiro manual)"
    : "PWA STATIC+SIMULACAO COM FALHAS");
  process.exitCode = failures === 0 ? 0 : 1;
}
main();
