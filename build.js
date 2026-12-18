#!/usr/bin/env node
/* BUG HUNTER — build do arquivo único (item 51, v1.3.2;
   peso + PWA opcional no item 52, v1.3.3; index.html de
   deploy na v1.3.4; validação/probe na v1.3.5;
   performance/PWA na v1.3.6;
   divisão dos módulos 03/27 na v1.3.7)
   Uso:
     node build.js              gera jogo-fps-3d.html E index.html
                                (mesmo conteúdo, byte a byte: o
                                index é o nome que Vercel/Netlify
                                servem na raiz do deploy) +
                                arquivos opcionais do PWA ao lado
                                (manifest, sw, ícones)
     node build.js outra.html   gera no caminho indicado, mais
                                jogo-fps-3d.html, index.html e o
                                PWA ao lado dele
     node build.js --check      só confere se jogo-fps-3d.html,
                                index.html e os arquivos do PWA
                                já são idênticos ao que as fontes
                                geram
   As fontes vivem em src/ (head, body, vendor, as 28 seções
   do script do jogo — 03 e 27 divididas em submódulos
   a/b/c/d na v1.3.7, mesma ordem de concatenação — e
   src/pwa/). Desde a v1.3.3 o build também
   enxuga o gerado sem mudar comportamento: remove comentários e
   indentação do JS/CSS/HTML (linhas e nomes preservados, então
   ?smoke e tests/smoke.js continuam extraindo as funções puras)
   e imprime o peso antes/depois. O Three.js já vem minificado.
   Depois de gerar, valide nesta ordem (ou npm run release):
     node build.js --check
     node tests/validate-final-syntax.js
     node tests/smoke.js
   Nunca node --check src/game/*.js: são fragmentos de uma
   IIFE, não programas isolados (ver src/README.md). */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const zlib = require("zlib");

const root = __dirname;

/* ordem REAL das seções no script do jogo — várias dependem
   dessa ordem (constantes e modelos antes do estado e do loop),
   então não reordene sem conferir quem usa o que cada uma define */
const GAME_MODULES = [
  "00-prelude.js",
  "01-config.js",
  "02-base-utilidades.js",
  "03a-regras-save-desafio.js",
  "03b-regras-perfil-controles.js",
  "03c-save-migracao-persistencia.js",
  "03d-regras-pwa-equipe-lod.js",
  "04-audio.js",
  "05-renderer-cena.js",
  "06-mapas.js",
  "07-particulas.js",
  "08-pickups.js",
  "09-kit-visual.js",
  "10-inimigos-modelos.js",
  "11-armas-viewmodels.js",
  "12-estado.js",
  "13-inimigos-logica.js",
  "14-dano-pickups.js",
  "15-tiro-armas.js",
  "16-missoes-loja.js",
  "17-ondas.js",
  "18-jogador-camera.js",
  "19-radar.js",
  "20-qualidade.js",
  "21-fluxo.js",
  "22-ambiente-vivo.js",
  "23-entradas-teclado-mouse.js",
  "24-entradas-toque-controle.js",
  "25-botoes-opcoes.js",
  "26-loop-principal.js",
  "27a-autoteste.js",
  "27b-probe-boot.js",
  "27c-inicializacao.js",
  "28-validacao-performance-pwa.js"
];

function readPart(rel) {
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) {
    console.error("fonte faltando: " + rel);
    process.exit(1);
  }
  return fs.readFileSync(file, "utf8");
}

/* ---------- enxugamento seguro (item 52) ----------
   Remove comentários e indentação preservando: strings, regex,
   quebras de linha entre instruções (ASI igual ao original),
   nomes e os marcadores SMOKE-BEGIN/END. Nada de renomear ou
   juntar linhas — o ganho vem de comentário + espaço, que era
   onde o peso morava fora do Three.js. */
function stripJsComments(src) {
  let out = "";
  let i = 0;
  let prev = "";      /* último caractere significativo */
  let prevWord = "";  /* última palavra (return, typeof...) */
  const regexAfterWord = /^(return|typeof|case|delete|void|in|instanceof|new|do|else)$/;
  while (i < src.length) {
    const c = src[i], n = src[i + 1] || "";
    if (c === "/" && n === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && n === "*") {
      const end = src.indexOf("*/", i + 2);
      const body = src.slice(i, end < 0 ? src.length : end + 2);
      if (body.includes("SMOKE-BEGIN")) out += "/* SMOKE-BEGIN */";
      else if (body.includes("SMOKE-END")) out += "/* SMOKE-END */";
      else out += body.includes("\n") ? "\n" : " ";
      i = end < 0 ? src.length : end + 2;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\") j++;
        j++;
      }
      out += src.slice(i, j + 1);
      prev = c; prevWord = "";
      i = j + 1;
      continue;
    }
    if (c === "/" && (prev === "" ||
        "=(:,[!&|?{};+-*%<>^~".includes(prev) ||
        regexAfterWord.test(prevWord))) {
      /* regex literal: copia até a barra final fora de classe */
      let j = i + 1, cls = false;
      while (j < src.length) {
        const d = src[j];
        if (d === "\\") { j += 2; continue; }
        if (d === "[") cls = true;
        else if (d === "]") cls = false;
        else if (d === "/" && !cls) { j++; break; }
        else if (d === "\n") break;
        j++;
      }
      while (j < src.length && /[a-z]/i.test(src[j])) j++;
      out += src.slice(i, j);
      prev = "/"; prevWord = "";
      i = j;
      continue;
    }
    out += c;
    if (/[A-Za-z_$]/.test(c)) prevWord += c;
    else if (!/\s/.test(c)) { prev = c; prevWord = ""; }
    else if (prevWord && !/[A-Za-z0-9_$]/.test(c)) {
      /* mantém prevWord pra regex depois de return etc. */
    }
    if (/[0-9]/.test(c)) { prev = c; }
    i++;
  }
  return out;
}
function dedentLines(src) {
  return src.split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");
}
function minifyJs(src) {
  return dedentLines(stripJsComments(src));
}
function minifyCss(src) {
  let out = "", i = 0;
  while (i < src.length) {
    const c = src[i], n = src[i + 1] || "";
    if (c === "/" && n === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 2;
      out += " ";
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\") j++;
        j++;
      }
      out += src.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    out += c;
    i++;
  }
  return dedentLines(out);
}
function minifyHead(html) {
  const open = html.indexOf("<style>");
  const close = html.indexOf("</style>");
  if (open < 0 || close < 0) return dedentLines(html);
  return dedentLines(html.slice(0, open)) + "\n<style>\n" +
    minifyCss(html.slice(open + 7, close)) + "\n</style>\n" +
    dedentLines(html.slice(close + 8));
}

function buildHtml() {
  const three = readPart("src/vendor/three-r186.min.js");
  const gameRaw = GAME_MODULES
    .map((name) => readPart(path.join("src/game", name)))
    .join("");
  const headRaw = readPart("src/00-head.html");
  /* v1.4.2 (P2 da auditoria): o versionKicker do body usa o
     marcador __VERSION__, substituido aqui pela versao do
     CONFIG — fonte nao guarda versao estatica pra desatualizar
     (era v1.3.4 na v1.4.1). Marcador ausente ou versao literal
     no kicker derruba o build. */
  const bodySource = readPart("src/01-body.html");
  if (!bodySource.includes("__VERSION__")) {
    console.error("src/01-body.html sem o marcador __VERSION__ " +
      "no versionKicker; nao volte pra versao estatica");
    process.exit(1);
  }
  const bodyRaw = bodySource.replaceAll("__VERSION__",
    gameVersion());
  const game = minifyJs(gameRaw);
  /* um </script> dentro de módulo fecharia o bloco no navegador
     e quebraria o arquivo único — melhor falhar aqui */
  for (const [label, code] of [["vendor", three], ["jogo", game]]) {
    if (code.includes("</script>")) {
      console.error("módulo " + label + " contém </script>; " +
        "escape como <\\/script> na fonte");
      process.exit(1);
    }
  }
  const html = minifyHead(headRaw) + "\n" +
    dedentLines(bodyRaw) + "\n" +
    "<script>\n" + three.trim() + "\n</script>\n" +
    "<script>\n" + game + "\n</script>\n" +
    readPart("src/99-tail.html");
  if (/<(?:script|link|img)[^>]+(?:src|href)="https?:/i.test(html)) {
    console.error("o HTML gerado referencia rede externa; " +
      "o jogo é single-file offline");
    process.exit(1);
  }
  const rawBytes = Buffer.byteLength(
    headRaw + bodyRaw + three + gameRaw, "utf8");
  return { html, rawBytes };
}

/* ---------- PWA opcional (item 52) ----------
   Manifest e service worker saem dos modelos em src/pwa/ com a
   versão do CONFIG; os ícones PNG são desenhados aqui (mesmo
   desenho do icon.svg/favIcon) sem dependência externa. */
function gameVersion() {
  const config = readPart("src/game/01-config.js");
  const m = config.match(/version:"(v[0-9]+\.[0-9]+\.[0-9]+)"/);
  if (!m) {
    console.error("versão não encontrada no CONFIG");
    process.exit(1);
  }
  return m[1];
}
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++)
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++)
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const ex = x1 + t * dx - px, ey = y1 + t * dy - py;
  return Math.sqrt(ex * ex + ey * ey);
}
/* desenho do ícone em coordenadas 64x64 (src/pwa/icon.svg) */
function iconPixel(x, y) {
  const legs = [[18,26,8,18],[18,38,7,38],[18,48,9,55],
    [46,26,56,18],[46,38,57,38],[46,48,55,55]];
  for (const [x1, y1, x2, y2] of legs)
    if (distToSegment(x, y, x1, y1, x2, y2) <= 2)
      return [0x22, 0xd3, 0xee];
  const eye = (cx) => Math.hypot(x - cx, y - 35) <= 3;
  if (eye(26) || eye(38)) return [0xfd, 0xe6, 0x8a];
  if (distToSegment(x, y, 32, 24, 32, 53) <= 1.5)
    return [0xf0, 0xab, 0xfc];
  const bodyR = Math.hypot((x - 32) / 15, (y - 38) / 17);
  if (bodyR <= 1)
    return bodyR > 0.86 ? [0xa5, 0xf3, 0xfc] : [0x0e, 0x74, 0x90];
  const headR = Math.hypot(x - 32, y - 17);
  if (headR <= 8)
    return headR > 6.5 ? [0xa5, 0xf3, 0xfc] : [0x15, 0x5e, 0x75];
  return [0x04, 0x06, 0x0e];
}
function makeIconPng(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const ss = 2; /* supersampling 2x2 nas bordas */
  for (let py = 0; py < size; py++) {
    const row = py * (size * 4 + 1);
    raw[row] = 0; /* filtro none */
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) {
          const c = iconPixel(
            (px + (sx + 0.5) / ss) / size * 64,
            (py + (sy + 0.5) / ss) / size * 64);
          r += c[0]; g += c[1]; b += c[2];
        }
      const o = row + 1 + px * 4, n = ss * ss;
      raw[o] = Math.round(r / n);
      raw[o + 1] = Math.round(g / n);
      raw[o + 2] = Math.round(b / n);
      raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  /* bit depth */
  ihdr[9] = 6;  /* RGBA */
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}
function buildPwaFiles() {
  const version = gameVersion();
  const cacheName = "bug-hunter-" + version;
  const manifest = readPart("src/pwa/manifest.template.json")
    .replaceAll("__VERSION__", version);
  JSON.parse(manifest); /* modelo inválido falha aqui, não no ar */
  const sw = readPart("src/pwa/sw.template.js")
    .replaceAll("__CACHE_NAME__", cacheName)
    .replaceAll("__VERSION__", version);
  return [
    { name: "manifest.webmanifest", data: Buffer.from(manifest, "utf8") },
    { name: "sw.js", data: Buffer.from(sw, "utf8") },
    { name: "icon-192.png", data: makeIconPng(192) },
    { name: "icon-512.png", data: makeIconPng(512) },
    { name: "icon.svg",
      data: Buffer.from(readPart("src/pwa/icon.svg"), "utf8") }
  ];
}

function sha(buf) {
  return crypto.createHash("sha256").update(buf)
    .digest("hex").slice(0, 16);
}

const arg = process.argv[2];
const { html, rawBytes } = buildHtml();
const htmlBuf = Buffer.from(html, "utf8");
const bytes = htmlBuf.length;
const gzipBytes = zlib.gzipSync(htmlBuf, { level: 9 }).length;
const pwaFiles = buildPwaFiles();

/* os dois nomes do mesmo HTML (v1.3.4): jogo-fps-3d.html é o
   nome histórico do arquivo único; index.html é o que a raiz
   de um deploy estático (Vercel/Netlify) serve sem digitar o
   nome do arquivo. Conteúdo idêntico, gerado da mesma fonte. */
const HTML_NAMES = ["jogo-fps-3d.html", "index.html"];

if (arg === "--check") {
  let ok = true;
  for (const name of HTML_NAMES) {
    const p = path.join(root, name);
    const cur = fs.existsSync(p) ? fs.readFileSync(p) : null;
    if (!cur || !cur.equals(htmlBuf)) {
      ok = false;
      console.error("build --check FALHOU: " + name + " difere " +
        "das fontes — rode `node build.js` pra regenerar");
    }
  }
  for (const f of pwaFiles) {
    const p = path.join(root, f.name);
    const cur = fs.existsSync(p) ? fs.readFileSync(p) : null;
    if (!cur || !cur.equals(f.data)) {
      ok = false;
      console.error("build --check FALHOU: " + f.name +
        " difere das fontes — rode `node build.js` pra regenerar");
    }
  }
  if (ok) {
    console.log("build --check OK: jogo-fps-3d.html + " +
      "index.html + PWA idênticos às fontes (" + bytes +
      " bytes, gzip " + gzipBytes + ", sha256 " +
      sha(htmlBuf) + ")");
    process.exit(0);
  }
  process.exit(1);
}

const out = arg ? path.resolve(arg)
  : path.join(root, "jogo-fps-3d.html");
const outDir = path.dirname(out);
const written = new Set();
for (const name of HTML_NAMES) {
  const p = path.join(outDir, name);
  fs.writeFileSync(p, htmlBuf);
  written.add(p);
}
if (!written.has(out)) fs.writeFileSync(out, htmlBuf);
for (const f of pwaFiles)
  fs.writeFileSync(path.join(outDir, f.name), f.data);
const saved = rawBytes - bytes;
console.log("gerado " +
  HTML_NAMES.map((n) => path.relative(process.cwd(),
    path.join(outDir, n))).join(" + ") +
  (written.has(out) ? "" :
    " + " + path.relative(process.cwd(), out)) +
  " (" + bytes + " bytes cada, sha256 " + sha(htmlBuf) + ")");
console.log("peso: fontes " + rawBytes + " -> HTML " + bytes +
  " (-" + saved + ", " +
  (saved / rawBytes * 100).toFixed(1) + "%), gzip " + gzipBytes);
console.log("PWA opcional ao lado: " +
  pwaFiles.map((f) => f.name + " (" + f.data.length + ")")
    .join(", "));
console.log("valide com: node build.js --check && " +
  "node tests/validate-final-syntax.js && " +
  "node tests/smoke.js && " +
  "node tests/pwa-offline.js --static (ou npm run release)");
