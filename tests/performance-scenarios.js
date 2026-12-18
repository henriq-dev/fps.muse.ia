#!/usr/bin/env node
/* BUG HUNTER - cenarios de performance reproduziveis (v1.3.6)
   Uso:
     node tests/performance-scenarios.js [--json]
       [--strict-targets] [--timeout-ms 240000]
       Sobe a pasta em 127.0.0.1, abre index.html?test=perf
       num Chrome/Chromium headless (CHROME_BIN pra apontar
       o binario; Node >= 22 pelo WebSocket global) e espera
       window.__bugHunterPerfResult.done. Imprime draws por
       passe, triangulos, frame time/FPS e geometrias dos 3
       perfis fixos (menu sem combate; onda cheia na Rua
       Neon; chefao com efeitos/projeteis), todos em Alta,
       1280x720, pixelRatio 1.
     node tests/performance-scenarios.js --static
       So valida que os 3 perfis estao declarados no HTML
       gerado (mapa/onda/composicao/qualidade/resolucao/
       camera/meta) e imprime o roteiro manual. Nao mede.
   Manual, sem script: sirva a pasta (ex.: python3 -m
   http.server) e abra index.html?test=perf no aparelho;
   o painel mostra o resultado e o objeto completo fica em
   window.__bugHunterPerfResult. O save do jogador e
   restaurado no fim do cenario.
   Saida: 0 = medicao completa (meta nao atingida e
   reportada, nao escondida; --strict-targets transforma
   meta perdida em falha), 1 = medicao incompleta/erro,
   2 = ambiente sem navegador compativel. */
"use strict";
const fs = require("fs");
const path = require("path");
const { serveStatic, launchChrome } =
  require("./browser-cdp");

const root = path.join(__dirname, "..");
const args = process.argv.slice(2);
const asJson = args.includes("--json");
const strictTargets = args.includes("--strict-targets");
const timeoutArg = args.indexOf("--timeout-ms");
const timeoutMs = timeoutArg >= 0
  ? Math.max(30000, +args[timeoutArg + 1] || 240000)
  : 240000;

function staticCheck() {
  const htmlPath = path.join(root, "index.html");
  const html = fs.readFileSync(htmlPath, "utf8");
  let failures = 0;
  function check(name, cond, detail) {
    console.log((cond ? "ok    " : "FALHA ") + name +
      (detail ? " - " + detail : ""));
    if (!cond) failures++;
  }
  const version = (html.match(/version:"(v[0-9.]+)"/) || [])[1];
  check("versao no CONFIG", !!version, version || "?");
  check("cenario executavel via ?test=perf",
    html.includes("runPerfScenarios") &&
    html.includes("__bugHunterPerfResult"));
  const profiles = [
    ["menu-sem-combate", "map:0", "wave:0"],
    ["onda-cheia-rua-neon", "map:1", "wave:12"],
    ["chefao-efeitos-projeteis", "map:0", "wave:10"]
  ];
  for (const [id, map, wave] of profiles) {
    const at = html.indexOf('id:"' + id + '"');
    const slice = at >= 0 ? html.slice(at, at + 1600) : "";
    check("perfil declarado: " + id,
      at >= 0 && slice.includes(map) && slice.includes(wave) &&
      slice.includes('quality:"high"') &&
      slice.includes("width:1280") &&
      slice.includes("height:720") &&
      slice.includes("pixelRatio:1") &&
      slice.includes("composition:[") &&
      slice.includes("camera:{") &&
      slice.includes("targetDrawCalls:"),
      map + " " + wave + " high 1280x720@1");
  }
  check("meta da onda cheia segue <250 (nao maquiada)",
    html.includes("targetDrawCalls:249"));
  check("orcamento por subsistema nos 3 perfis (v1.4.6)",
    (html.match(/drawBudget:\{scene:/g) || []).length === 3 &&
    html.includes("perfBudgetEvaluation") &&
    html.includes("enemiesFx:"));
  check("estouro de parcela falha o cenario",
    html.includes("orçamento por subsistema estourado"));
  check("amostrador mede passes/triangulos/geometrias",
    html.includes("drawPassSnapshot") &&
    html.includes("renderer.info.render.triangles") &&
    html.includes("renderer.info.memory.geometries"));
  check("save restaurado no cenario",
    html.includes("validationRestoreSave"));
  console.log("roteiro manual: sirva a pasta e abra " +
    "index.html?test=perf; resultado em " +
    "window.__bugHunterPerfResult (done=true).");
  console.log(failures === 0
    ? "PERF STATIC OK (sem medicao; use o modo navegador)"
    : "PERF STATIC COM FALHAS");
  process.exit(failures === 0 ? 0 : 1);
}

function printResult(result) {
  if (asJson) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  console.log("BUG HUNTER " + result.version +
    " - cenarios de performance (" +
    (result.environment.softwareGL
      ? "WebGL por software" : "hardware grafico") +
    ", viewport " + result.environment.viewport + ")");
  for (const r of result.profiles) {
    const d = r.declared;
    console.log(
      (r.status === "pass" ? "ok    " : "FALHA ") + r.label +
      " | mapa " + d.map + " (" + r.mapName + ") onda " +
      d.wave + " | " + d.quality + " " +
      d.resolution.width + "x" + d.resolution.height +
      "@" + d.resolution.pixelRatio +
      " | composicao " + r.composition.total +
      " | frames " + r.sampleFrames + "/" +
      r.requestedFrames);
    console.log("      DRAW " + r.draws.total +
      " (cena " + r.draws.scene + " · sombra " +
      r.draws.shadow + " pico " + r.draws.shadowPeak +
      " · pos " + r.draws.post + " · arma " +
      r.draws.viewmodel + " · inim/fx " +
      r.draws.enemiesFx + ") | TRI " + r.triangles.mean +
      " | GEO " + r.geometries.mean +
      " | frame " + r.frame.meanMs + " ms medio, " +
      r.frame.medianMs + " mediana, " + r.frame.p95Ms +
      " p95 (" + r.frame.fpsMean + " FPS medio)");
    if (r.budgets) console.log("      orcamento por " +
      "subsistema: dominante " + r.budgets.dominant + " " +
      r.budgets.dominantValue + (r.budgets.met
        ? " | dentro dos tetos"
        : " | ESTOUROU " + r.budgets.over.join(", ")));
    console.log("      meta draws <= " +
      r.target.drawTarget + ": " +
      (r.target.drawMet ? "ATINGIDA" : "NAO atingida") +
      " | meta frame <= " + r.target.frameTargetMs +
      " ms: " + (r.target.frameMet === null
        ? "nao se aplica em WebGL por software"
        : r.target.frameMet ? "ATINGIDA" : "NAO atingida"));
  }
  console.log(result.note);
  console.log("save restaurado: " +
    (result.saveRestored ? "sim" : "NAO"));
  console.log(result.ok
    ? "PERF OK (medicao completa" +
      (result.drawTargetsMet
        ? ", metas de draws atingidas)"
        : ", meta de draws NAO fechada - ver perfis acima)")
    : "PERF COM FALHAS: " + result.failures.join(", "));
}

async function browserRun() {
  const served = await serveStatic(root);
  let browser = null;
  try {
    browser = await launchChrome({ width: 1280, height: 720 });
    await browser.navigate(served.origin +
      "/index.html?test=perf");
    const result = await browser.waitFor(
      "window.__bugHunterPerfResult||null",
      timeoutMs, "cenarios de performance");
    printResult(result);
    if (!result.ok) process.exitCode = 1;
    else if (strictTargets && !result.targetsMet)
      process.exitCode = 1;
  } catch (e) {
    console.error("PERF SEM NAVEGADOR: " +
      (e && e.message ? e.message : e));
    console.error("rode --static pra validar os perfis ou " +
      "abra index.html?test=perf manualmente no aparelho.");
    process.exitCode = 2;
  } finally {
    if (browser) await browser.close();
    await served.close();
  }
}

if (args.includes("--static")) staticCheck();
else browserRun();
