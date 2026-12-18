#!/usr/bin/env node
/* BUG HUNTER - validacao do artefato final (v1.3.5, auditoria; cenarios v1.3.6)
   Uso: node tests/validate-final-syntax.js [caminho-do-html]

   Por que nao `node --check src/game/*.js`: os modulos de
   src/game/ sao fragmentos concatenados dentro de uma IIFE
   (00-prelude.js abre, 28-validacao-performance-pwa.js fecha), entao
   isolados eles nao sao programas validos e o --check neles
   da falso erro. A sintaxe que importa e a do script final
   que vai pro navegador: este validador extrai cada bloco
   <script> do HTML gerado (vendor Three.js + jogo), grava em
   arquivo temporario e roda `node --check` de verdade nele.

   No mesmo espirito, confere os IDs do HTML:
   - nenhum id duplicado no documento;
   - toda referencia literal $("..."), getElementById("...")
     e querySelector("#...") do script do jogo resolve pra um
     id do documento ou pra um id criado em runtime (.id="...").
   Referencias montadas por concatenacao ($("wslot"+i)) nao sao
   literais e ficam fora - quem as cobre e o probe ?test.

   Tambem confere que package.json (se existir ao lado) esta na
   mesma versao do CONFIG do jogo. Sem rede, sem dependencias. */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");

const htmlPath = process.argv[2] ||
  path.join(__dirname, "..", "jogo-fps-3d.html");
const html = fs.readFileSync(htmlPath, "utf8");
let failures = 0;
function check(name, cond, detail) {
  console.log((cond ? "ok    " : "FALHA ") + name +
    (detail ? " - " + detail : ""));
  if (!cond) failures++;
}

/* ---------- sintaxe dos scripts finais ---------- */
const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((m) => m[1]);
check("blocos <script> encontrados", scripts.length >= 2,
  scripts.length + " blocos (vendor + jogo)");
const game = scripts.find((s) => s.includes("SMOKE-BEGIN"));
check("script do jogo identificado (SMOKE-BEGIN)", !!game);

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bh-syntax-"));
try {
  scripts.forEach((code, i) => {
    const label = code === game ? "jogo" :
      (code.includes("THREE") ? "vendor (Three.js)" : "script " + i);
    const file = path.join(tmpDir, "bloco-" + i + ".js");
    fs.writeFileSync(file, code, "utf8");
    const r = spawnSync(process.execPath, ["--check", file],
      { encoding: "utf8" });
    check("node --check no script final: " + label,
      r.status === 0,
      r.status === 0 ? code.length + " caracteres"
        : String(r.stderr || r.stdout || "").trim().split("\n")[0]);
  });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

/* ---------- IDs do documento x referencias do jogo ---------- */
const docHtml = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");
const ids = [...docHtml.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
const seen = new Set(), dups = [];
for (const id of ids) {
  if (seen.has(id) && !dups.includes(id)) dups.push(id);
  seen.add(id);
}
check("sem IDs duplicados no HTML", dups.length === 0,
  ids.length + " ids" + (dups.length ? "; duplicados: " +
    dups.join(", ") : ""));

if (game) {
  const dynamic = new Set(
    [...game.matchAll(/\.id="([A-Za-z0-9_-]+)"/g)].map((m) => m[1]));
  const refs = new Set();
  for (const m of game.matchAll(/\$\("([A-Za-z0-9_-]+)"\)/g))
    refs.add(m[1]);
  for (const m of game.matchAll(/getElementById\("([A-Za-z0-9_-]+)"\)/g))
    refs.add(m[1]);
  for (const m of game.matchAll(
    /querySelector(?:All)?\("#([A-Za-z0-9_-]+)"\)/g))
    refs.add(m[1]);
  const missing = [...refs].filter(
    (r) => !seen.has(r) && !dynamic.has(r));
  check("referencias literais de ID resolvem", missing.length === 0,
    refs.size + " referencias, " + dynamic.size +
    " ids dinamicos" + (missing.length ?
      "; faltando: " + missing.join(", ") : ""));
}

/* ---------- versao: CONFIG x package.json ---------- */
const version = (html.match(/version:"(v[0-9]+\.[0-9]+\.[0-9]+)"/) ||
  [])[1] || "";
check("versao visivel no CONFIG", !!version, version);
/* v1.4.2 (P2): versionKicker estatico sai do marcador
   __VERSION__ substituido pelo build — no HTML final ele tem
   que estar na versao do CONFIG, sem marcador sobrando */
const kicker = (html.match(
  /id="versionKicker"[^>]*>([^<]*)</) || [])[1] || "";
check("versionKicker na versao do CONFIG (sem marcador)",
  !!version && kicker.includes(version) &&
  !html.includes("__VERSION__"), kicker.trim());
const pkgPath = path.join(path.dirname(path.resolve(htmlPath)),
  "package.json");
if (fs.existsSync(pkgPath)) {
  let pkg = null;
  try { pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")); }
  catch (e) { /* check abaixo acusa */ }
  check("package.json e JSON valido", !!pkg);
  if (pkg) {
    check("package.json na mesma versao do jogo",
      "v" + pkg.version === version,
      "package.json " + pkg.version + " x jogo " + version);
    const deps = Object.keys(pkg.dependencies || {}).length +
      Object.keys(pkg.devDependencies || {}).length;
    check("package.json sem dependencias", deps === 0,
      "scripts: " + Object.keys(pkg.scripts || {}).join(", "));
    const scripts = pkg.scripts || {};
    check("package.json tem perf/pwa/release",
      !!scripts.perf && !!scripts["perf:static"] &&
      !!scripts.pwa && !!scripts["pwa:browser"] &&
      scripts.release.includes("performance-scenarios") &&
      scripts.release.includes("pwa-offline"));
    /* v1.4.2 (auditoria v1.4.1): gate static sem navegador e
       gate browser com perf + pwa:browser de verdade — cenario
       com status fail sai != 0 nos dois scripts, entao o gate
       browser nao passa com chefao quebrado */
    check("gate release:static (sem navegador)",
      !!scripts["release:static"] &&
      scripts["release:static"].includes("validate-final-syntax") &&
      scripts["release:static"].includes("smoke.js") &&
      scripts["release:static"].includes("--static"));
    check("gate release:browser (static + perf + pwa:browser)",
      !!scripts["release:browser"] &&
      scripts["release:browser"].includes("release:static") &&
      scripts["release:browser"].includes(
        "performance-scenarios.js") &&
      !scripts["release:browser"].includes(
        "performance-scenarios.js --static") &&
      scripts["release:browser"].includes("pwa-offline.js --browser"));
  }
} else {
  console.log("ok     package.json ausente (HTML solto, sem exigir)");
}

console.log(failures === 0 ? "VALIDATE OK" : "VALIDATE COM FALHAS");
process.exit(failures === 0 ? 0 : 1);
