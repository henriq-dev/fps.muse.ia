#!/usr/bin/env node
/* BUG HUNTER - helper de navegador real via CDP (v1.3.6)
   Sem dependencias: serve a pasta do projeto em 127.0.0.1,
   sobe o Chrome/Chromium headless com remote debugging e
   conversa pelo WebSocket global do Node (>= 22). Usado por
   tests/performance-scenarios.js e tests/pwa-offline.js
   --browser. Sem Chrome disponivel, quem chama recebe erro
   claro e pode cair pra validacao estatica/manual. */
"use strict";
const fs = require("fs");
const http = require("http");
const path = require("path");
const { spawn } = require("child_process");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8"
};

function serveStatic(root, overrides) {
  overrides = overrides || {};
  const server = http.createServer((req, res) => {
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      let rel = decodeURIComponent(url.pathname);
      if (rel === "/") rel = "/index.html";
      const key = rel.replace(/^\//, "");
      if (Object.prototype.hasOwnProperty.call(overrides, key)) {
        const value = typeof overrides[key] === "function"
          ? overrides[key](url) : overrides[key];
        if (value === null) {
          res.writeHead(404); res.end("not found"); return;
        }
        res.writeHead(200, {
          "Content-Type": MIME[path.extname(key)] ||
            "application/octet-stream",
          "Cache-Control": "no-store"
        });
        res.end(value);
        return;
      }
      const file = path.join(root, key);
      if (!file.startsWith(root) || !fs.existsSync(file) ||
          !fs.statSync(file).isFile()) {
        res.writeHead(404); res.end("not found"); return;
      }
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(file)] ||
          "application/octet-stream",
        "Cache-Control": "no-store"
      });
      fs.createReadStream(file).pipe(res);
    } catch (e) {
      res.writeHead(500); res.end(String(e && e.message || e));
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolve({
        server,
        origin: "http://127.0.0.1:" + server.address().port,
        close: () => new Promise((r) => server.close(r))
      });
    });
  });
}

function findChrome() {
  const candidates = [
    process.env.CHROME_BIN,
    "google-chrome", "google-chrome-stable",
    "chromium", "chromium-browser", "chrome"
  ].filter(Boolean);
  const { spawnSync } = require("child_process");
  for (const candidate of candidates) {
    if (candidate.includes("/") && fs.existsSync(candidate))
      return candidate;
    const r = spawnSync("which", [candidate],
      { encoding: "utf8" });
    if (r.status === 0 && r.stdout.trim())
      return r.stdout.trim().split("\n")[0];
  }
  return null;
}

async function launchChrome(options) {
  options = options || {};
  if (typeof WebSocket === "undefined")
    throw new Error("WebSocket global ausente: use Node >= 22 " +
      "pros scripts de navegador, ou rode o cenario manual " +
      "com ?test=perf / ?test=pwa");
  const chromeBin = options.chromeBin || findChrome();
  if (!chromeBin)
    throw new Error("Chrome/Chromium nao encontrado: defina " +
      "CHROME_BIN=/caminho/do/chrome ou rode o cenario manual");
  const profile = fs.mkdtempSync(
    path.join(require("os").tmpdir(), "bh-chrome-"));
  const args = [
    "--headless=new", "--no-sandbox", "--disable-dev-shm-usage",
    "--remote-debugging-port=0",
    "--user-data-dir=" + profile,
    "--window-size=" + (options.width || 1280) + "," +
      (options.height || 720),
    "about:blank"
  ];
  if (options.extraArgs) args.splice(2, 0, ...options.extraArgs);
  const chrome = spawn(chromeBin, args,
    { stdio: ["ignore", "pipe", "pipe"] });
  let stderr = "";
  chrome.stderr.on("data", (d) => { stderr += d; });
  let port = 0;
  for (let i = 0; i < 150 && !port; i++) {
    const m = stderr.match(
      /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
    if (m) port = +m[1];
    else if (chrome.exitCode !== null) break;
    else await new Promise((r) => setTimeout(r, 100));
  }
  if (!port) {
    chrome.kill("SIGTERM");
    throw new Error("Chrome nao abriu o DevTools: " +
      stderr.trim().split("\n").slice(-3).join(" | "));
  }
  const targets = await (await fetch(
    "http://127.0.0.1:" + port + "/json/list")).json();
  const target = targets.find((t) => t.type === "page") ||
    targets[0];
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let nextId = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    } else events.push(msg);
  };
  function send(method, params) {
    const id = ++nextId;
    ws.send(JSON.stringify({ id, method, params: params || {} }));
    return new Promise((resolve) => pending.set(id, resolve));
  }
  async function evaluate(expression) {
    const r = await send("Runtime.evaluate", {
      expression: "(()=>{try{return (" + expression +
        ")}catch(e){return {__error:String(e&&e.message||e)}}})()",
      returnByValue: true,
      awaitPromise: true
    });
    const result = r.result && r.result.result;
    if (result && result.value && result.value.__error)
      throw new Error(result.value.__error);
    return result ? result.value : undefined;
  }
  async function waitFor(expression, timeoutMs, label) {
    const started = Date.now();
    let last = null;
    while (Date.now() - started < timeoutMs) {
      last = await evaluate(expression);
      if (last && last.done) return last;
      await new Promise((r) => setTimeout(r, 500));
    }
    throw new Error((label || "resultado") +
      " nao ficou pronto em " + timeoutMs + " ms; ultimo=" +
      JSON.stringify(last).slice(0, 400));
  }
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Network.enable");
  await send("Log.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: options.width || 1280,
    height: options.height || 720,
    deviceScaleFactor: 1,
    mobile: false
  });
  return {
    chrome, ws, events, send, evaluate, waitFor,
    async navigate(url) {
      await send("Page.navigate", { url });
    },
    async close() {
      try { ws.close(); } catch (e) {}
      chrome.kill("SIGTERM");
      await new Promise((r) => setTimeout(r, 250));
      try {
        fs.rmSync(profile, { recursive: true, force: true });
      } catch (e) {}
    }
  };
}

module.exports = { serveStatic, findChrome, launchChrome };
