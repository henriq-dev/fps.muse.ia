#!/usr/bin/env node
/* BUG HUNTER - teste automatico (item 38 do roadmap, v1.2.6)
   Uso: node tests/smoke.js [caminho-do-jogo-fps-3d.html]
   Extrai do HTML o CONFIG, as tabelas literais e as funcoes puras
   declaradas no topo do script do jogo, roda a suite embutida
   (bloco SMOKE-BEGIN..SMOKE-END, a mesma do ?smoke no navegador)
   e sai com codigo 1 se qualquer assercao falhar. Sem rede. */
"use strict";
const fs=require("fs"),path=require("path"),vm=require("vm");
const htmlPath=process.argv[2]||path.join(__dirname,"..","jogo-fps-3d.html");
const html=fs.readFileSync(htmlPath,"utf8");
let failures=0;
function check(name,cond){console.log((cond?"ok   ":"FALHA")+" "+name);if(!cond)failures++;}
check("versao visivel no CONFIG",/version:"v\d+\.\d+\.\d+"/.test(html));
check("bloco smoke presente",html.includes("/* SMOKE-BEGIN */")&&html.includes("/* SMOKE-END */"));
check("sem src/href externo",!/<(?:script|link|img)[^>]+(?:src|href)="https?:/i.test(html));
/* revisao de innerHTML (v1.3.8): inventario travado — 39
   atribuicoes no script do jogo (9 limpando container com "",
   2 genericas internas hudHTML/feed e 28 templates internos
   controlados). Dado do jogador/save/codigo importado so via
   textContent ou escapeHTML; uso novo quebra este check e
   exige revisao + atualizacao do inventario no src/README.md */
(function checkInnerHTML(){
  const gameScript=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m=>m[1]).find(x=>x.includes("SMOKE-BEGIN"))||"";
  const assigns=(gameScript.match(/\.innerHTML\s*=/g)||[]).length;
  check("innerHTML: inventario de 39 atribuicoes revisadas",
    assigns===39);
  check("innerHTML: sem outerHTML/insertAdjacentHTML/write",
    !/outerHTML|insertAdjacentHTML|document\.write/.test(gameScript));
  check("innerHTML: escapeHTML nos pontos de dado do jogador",
    gameScript.includes("escapeHTML(r.name")&&
    gameScript.includes("escapeHTML(runChallenge.name)")&&
    gameScript.includes("function escapeHTML"));
})();
/* P1 chefões (v1.4.2, auditoria v1.4.1): builder roda antes de
   e.group existir (createEnemyEntity atribui apos o build), entao
   addBossDetails/addVariantDetails recebem o grupo explicito.
   Trava estatica: nenhuma chamada sem o 3o argumento e as duas
   funcoes resolvem group||e.group. O spawn real dos 4 chefões
   (grupo/hitMeshes/barra/detalhes/fases) e provado no probe
   ?test (passo chefao-spawn-fases) e no perfil de chefao do
   ?test=perf; esta trava pega a regressao sem navegador. */
(function checkBossBuilders() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  for (const fn of ["addBossDetails", "addVariantDetails"]) {
    const calls = [...gameScript.matchAll(
      new RegExp(fn + "\\(e,\"([a-z]+)\"(,g)?\\)", "g"))];
    check(fn + ": toda chamada passa o grupo explicito (" +
      calls.length + " builders)",
      calls.length >= 3 && calls.every(m => m[2] === ",g"));
    check(fn + ": resolve group||e.group",
      gameScript.includes("function " + fn + "(e,kind,group)") &&
      gameScript.includes("var g=group||e.group"));
  }
  check("probe ?test exercita spawn dos 4 chefões e fases",
    gameScript.includes("chefao-spawn-fases") &&
    gameScript.includes("BOSS_CYCLE.forEach") &&
    gameScript.includes("bossDetailMeshes"));
})();
/* Pacote visual 1 (v1.4.3): trava estatica do que o smoke puro
   nao alcanca — decals colocados por mapa dentro do teto
   declarado (1 batch transparente/mapa depois da fusao),
   texturas de chao/parede sem 512, kit cinza presente e
   impacto fiado nos tres caminhos (inimigo, cenario, vidro/
   barril). Draws reais continuam medidos nos perfis ?test=perf
   ou no overlay de diagnostico, nao aqui. */
(function checkVisualPackage() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  const cap = 24;
  for (let map = 0; map < 4; map++) {
    const n = (gameScript.match(
      new RegExp("addDecal\\(" + map + ",", "g")) || []).length;
    check("decals mapa " + map + " dentro do teto (" + n +
      "/" + cap + ")", n >= 4 && n <= cap);
  }
  check("sem textura de chao/parede 512x512",
    !gameScript.includes("canvasTex(512,512"));
  check("kit cinza procedural presente",
    ["noiseTex", "rustTex", "grateTex", "circuitTex",
     "concreteTex", "decalAtlasTex"].every(
       n => gameScript.includes("var " + n + "=")));
  check("materiais por classe em uso",
    (gameScript.match(/classStd\(|sharedClassStd\(/g) || [])
      .length >= 40);
  check("impacto fiado: inimigo/cenario/barril/vidro",
    gameScript.includes('shielded?"shield"') &&
    gameScript.includes('"concrete":"metal"') &&
    gameScript.includes('spawnImpactFx(damagePointV') &&
    gameScript.includes('spawnImpactFx(point,"glass")'));
  check("assinatura de mapa no clima e na exposicao",
    gameScript.includes("MAP_VISUAL_COLORS") &&
    gameScript.includes("mapVisualDef(currentMap).exposure"));
})();
/* Pacote visual 2 (v1.4.4): trava estatica do fiado que o
   smoke puro nao alcanca — silhueta lida nos builders, dano
   visual aplicado na animacao, fases com paleta declarada,
   efeito por arma no tiro e pools com teto. Draws por
   inimigo/arma antes/depois medidos com builders reais +
   mergeDynamicGroup em harness Node (depois == antes em toda
   linha); aparelho real continua nos perfis ?test=perf. */
(function checkVisualPackage2() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("silhueta lida nos builders (bug/bot/drone/variantes/chefao)",
    (gameScript.match(/silhouetteFor\(/g) || []).length >= 10);
  check("dano visual aplicado e resetado no pool",
    gameScript.includes("applyEnemyDamageStage(e)") &&
    gameScript.includes("e.dmgStage=0") &&
    gameScript.includes("spawnSmokePuff(e.pos.x"));
  check("fases do chefao com paleta e orbita",
    gameScript.includes("bossPhaseVisualFor(phase,settings.colorblind)") &&
    gameScript.includes("phaseVis.orbitPerFrame") &&
    gameScript.includes("phaseVis.heat"));
  check("escudo sem escala NaN (t antes da atribuicao)",
    !gameScript.includes("Math.sin(t*4.2)") &&
    gameScript.includes("Math.sin(e.animT*4.2)"));
  check("efeito por arma fiado no tiro",
    gameScript.includes("weaponFxProfileFor(w.kind)") &&
    gameScript.includes("spawnPlasmaOrb(muzzleWorld,shotEndV,fx)") &&
    gameScript.includes("fx.tracer,fx.tracerLife") &&
    gameScript.includes("muzzleFlashDecay=1/"));
  check("personalidade nas 6 armas (desgaste+luva)",
    (gameScript.match(/weaponWearKit\(g,pulse\.mat/g) || [])
      .length === 6 &&
    (gameScript.match(/glovePresence\(g,pulse\.mat/g) || [])
      .length === 6);
  check("animacoes por tipo (carga/pavio/revelacao/pisada)",
    gameScript.includes("e.revealPulseT=0.35") &&
    gameScript.includes("spawnGroundRing(e.pos.x,e.pos.z") &&
    gameScript.includes("CONFIG.enemies.sniper.aimSeconds,0,1)*0.9"));
  check("probe exercita dano visual e fases",
    gameScript.includes("dano-visual-fx") &&
    gameScript.includes("bossPhaseVisualFor(2,settings.colorblind).shield"));
})();
/* Pacote visual 3 (v1.4.5): trava estatica do fiado que o
   smoke puro nao alcanca — camadas por mapa, fundo/detalhe no
   batch, dinamicos fora dele, detalhe sem colisor/alvo, chuva e
   poças refinadas e menu com previa. Draws dinamicos por
   qualidade sao provados no grupo puro; draws reais de cena
   continuam nos perfis ?test=perf/aparelho. */
(function checkVisualPackage3() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("atmosfera construida e atualizada por mapa",
    gameScript.includes("buildVisual3Atmosphere();") &&
    gameScript.includes("function updateAtmosphere(dt,t)") &&
    gameScript.includes("syncAtmosphereVisibility();"));
  check("tres fachadas e texturas de atmosfera",
    ["buildingTexB", "buildingTexC", "cloudTex", "moonHoloTex",
     "paperTex", "crackTex", "puddleTex"].every(
       n => gameScript.includes("var " + n + "=")));
  check("skyline com antena/painel/chamine/cabo suspenso",
    gameScript.includes("backdropTowerSpec(map,i)") &&
    gameScript.includes("spec.antenna") &&
    gameScript.includes("spec.panel") &&
    gameScript.includes("spec.chimney") &&
    gameScript.includes("TubeGeometry"));
  const nearStart = gameScript.indexOf("function buildVisual3NearDetails");
  const nearEnd = gameScript.indexOf("function buildVisual3Layer");
  const nearCode = nearStart >= 0 && nearEnd > nearStart
    ? gameScript.slice(nearStart, nearEnd) : "";
  check("detalhe proximo sem colisor nem alvo escondido",
    nearCode.length > 0 && !nearCode.includes("addCollider") &&
    !nearCode.includes("shootTargets.push"));
  check("dinamicos fora do batch estatico",
    gameScript.includes(
      "visual3DynamicObjects.forEach(function(o){dynamicSet.add(o);});"));
  check("chuva com vento e poças com ondulacao",
    gameScript.includes("var wind=1.4+2.4*intensity") &&
    gameScript.includes("puddleDataByMap[1].push") &&
    gameScript.includes("puddleDataByMap[2].push") &&
    gameScript.includes("puddleRipplePhase(t,pud.seed)"));
  check("menu com camera lenta, luz e previa arma/skin",
    gameScript.includes("menuCameraPose(menuTime,reducedMotion)") &&
    gameScript.includes("updateMenuVisual(dt,menuTime)") &&
    gameScript.includes("menuPreviewLabel") &&
    gameScript.includes("settings.skinEquipped"));
  check("probe exercita atmosfera e menu visual",
    gameScript.includes("atmosfera-cenario") &&
    gameScript.includes("visual3Stats.perMap"));
})();
/* Pacote visual 4 (v1.4.6): trava estatica do fiado que o
   smoke puro nao alcanca — orcamento por subsistema nos
   perfis, FX instanciado, contato/feixes, bloom seletivo
   desligavel, FXAA no composer e politica adaptativa. */
(function checkVisualPackage4() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("orcamento por subsistema nos 3 perfis perf",
    (gameScript.match(/drawBudget:\{scene:/g) || []).length === 3 &&
    gameScript.includes("perfBudgetEvaluation") &&
    gameScript.includes("orçamento por subsistema estourado"));
  check("FX instanciado (marca/flash/anel/plasma/contato)",
    ["scorchMesh", "impactFlashMesh", "impactRingMesh",
     "plasmaMesh", "contactShadowMesh"].every(
       n => gameScript.includes("makeFxInstances") &&
         gameScript.includes(n)));
  check("oclusao falsa estatica e feixes por mapa",
    gameScript.includes("buildVisual4Static();") &&
    gameScript.includes("syncBeamVisibility") &&
    gameScript.includes("visual4Stats.aoPerMap"));
  check("bloom seletivo com lista branca e opcao",
    gameScript.includes("bloomWhitelist") &&
    gameScript.includes("threshold:1.0") &&
    html.includes('data-setting-toggle="bloom"') &&
    gameScript.includes("settings.bloom"));
  check("FXAA so dentro do composer",
    gameScript.includes("FXAA_SHADER") &&
    gameScript.includes("fxaaPass.enabled=useBloom&&prof.fxaa"));
  check("adaptativo desliga pos/sombra antes da resolucao",
    gameScript.includes('"post-off"') &&
    gameScript.includes('"shadow-off"') &&
    gameScript.indexOf('"post-off"') <
      gameScript.indexOf('"scale-down"'));
  check("sombra inteligente: chefao mantem, particula nao projeta",
    gameScript.includes("shadowDistanceFor(") &&
    gameScript.includes("particles.castShadow=false"));
  check("vinheta contextual chefao/elevador",
    gameScript.includes('triggerFxVignette("boss")') &&
    gameScript.includes('triggerFxVignette("elevator")') &&
    html.includes('id="fxVin"'));
  check("probe exercita otimizacao visual",
    gameScript.includes("otimizacao-visual") &&
    gameScript.includes("visual4Stats.beamsPerMap"));
})();
/* Meta de draws (v1.4.7): batches vivos e pecas keep dos
   inimigos instanciados entre entidades (cor/emissivo/alfa
   por instancia), peca unica de escopo fundindo pra virar
   descritor e batch estatico sem separar por cast/receive
   nem por rugosidade/metal (media do grupo). */
(function checkDrawGoal147() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("instancing vivo de inimigos (cor/emissivo/alfa)",
    gameScript.includes("enemyLiveSharedMaterial") &&
    gameScript.includes("enemyLiveInstanceValues") &&
    gameScript.includes("aEmissive") &&
    gameScript.includes("aAlpha") &&
    gameScript.includes("registerEnemyKeepInstances"));
  check("peca unica de escopo funde no inimigo",
    gameScript.includes("mergeSingles:true"));
  check("batch estatico com media de rugosidade/metal",
    gameScript.includes("material.envMapIntensity=env/items.length") &&
    !gameScript.includes("mat.roughness,mat.metalness"));
  check("vercel.json na raiz do projeto (deploy)",
    (() => {
      try {
        const v = JSON.parse(fs.readFileSync(
          path.join(path.dirname(path.resolve(htmlPath)),
            "vercel.json"), "utf8"));
        return v.buildCommand === "npm run build" &&
          v.outputDirectory === ".";
      } catch (e) { return false; }
    })());
})();
/* Meta de draws, fatia 2 (v1.4.8): vidros/barris instanciados
   por mapa (proxy de tiro na layer 1, sync por escala zero) e
   bloom com mips cortados 5->3 (pos 15->11). */
(function checkDrawGoal148() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("interativos instanciados por mapa (vidro/barril)",
    gameScript.includes("buildInteractableInstances();") &&
    gameScript.includes("syncInteractableInstances") &&
    gameScript.includes("interactableDrawPlan"));
  check("quebrar/explodir/restaurar sincroniza instancia",
    (gameScript.match(/syncInteractableInstances\(\);/g) || [])
      .length >= 5);
  check("bloom com mips cortados no composer",
    gameScript.includes("trimBloomMips(bloomPass,CONFIG.render.bloom.mips)") &&
    gameScript.includes("mips:3"));
  check("probe exercita interativos e mips",
    gameScript.includes("interactableStats.drawsAfter") &&
    gameScript.includes("bloomPass.nMips===CONFIG.render.bloom.mips"));
})();
/* Meta de draws, fatia 3 (v1.4.9): emissivo por vertice no
   batch estatico/dinamico, batch de escopo do inimigo com
   papel por vertice + vivo por instancia e fusao dos
   materiais vivos da arma por papel de skin. */
(function checkDrawGoal149() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("emissivo por vertice no batch fundido",
    gameScript.includes("aVertexEmissive") &&
    gameScript.includes("patchVertexEmissiveMaterial") &&
    gameScript.includes("batchEmissiveOf"));
  check("batch de escopo do inimigo por papel",
    gameScript.includes("enemyScopeMaterial") &&
    gameScript.includes("enemyScopeInstanceValues") &&
    gameScript.includes("aLiveRole") &&
    gameScript.includes("enemyRoles:enemyRoles"));
  check("arma funde material vivo por papel de skin",
    gameScript.includes("liveRoleGroups:roleGroups") &&
    gameScript.includes("weaponRoleVertexColor") &&
    gameScript.includes("baseColor:d.mat.color.clone()"));
  check("probe exercita escopo e papel de skin",
    gameScript.includes("dynamicBatchStats.enemyScopeSets") &&
    gameScript.includes("dynamicBatchStats.weaponRoleBatches"));
})();
/* Item 54, fatia 1 (v1.5.0): apresentacao DOM + mod JSON
   de sessao. Trava estatica do fiado e dos guardas de
   isolamento (recorde/ranking/historia/conquista/replay). */
(function checkItem54Slice1() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("apresentacao: F8, letterbox e saida visivel",
    html.includes('id="presentationTop"') &&
    html.includes('id="presentationExit"') &&
    (html.match(/data-action="presentation"/g) || []).length >= 2 &&
    gameScript.includes('CONFIG.item54.presentation.key') &&
    gameScript.includes("togglePresentationMode"));
  check("mod JSON: UI de sessao no menu",
    html.includes('id="modBox"') &&
    html.includes('id="modJsonInput"') &&
    html.includes('id="modApplyBtn"') &&
    gameScript.includes("parseModConfig") &&
    gameScript.includes("applySessionModFromText"));
  check("mod congela no startGame e BH2 ignora",
    gameScript.includes("runMod=(!runChallenge&&sessionModActive())") &&
    gameScript.includes("cloneModConfig(sessionMod)"));
  check("mod fora de recorde/desafio/conquista/lifetime",
    gameScript.includes("runIsolated()||runMode") &&
    gameScript.includes("if(tutorialRun||runIsolated())return false") &&
    gameScript.includes("if(!runIsolated()){") &&
    gameScript.includes("settings.lifetime.games=") &&
    gameScript.includes(
      "function runIsolated(){return runModActive()||runCoopActive();}"));
  check("mod sem replay/BH2 e sem skin permanente",
    gameScript.includes("if(runIsolated()){replayRec=null;return;}") &&
    gameScript.includes("Skin permanente") &&
    gameScript.includes("runChallenge||runIsolated()"));
  check("multiplicadores nos pontos centrais",
    gameScript.includes('modMultiplier("weaponDamage")') &&
    gameScript.includes('modMultiplier("enemyHp")') &&
    gameScript.includes('modMultiplier("enemySpeed")') &&
    gameScript.includes("modEnemyDamageMultiplier(attackerType)") &&
    gameScript.includes('modMultiplier("score")'));
  check("probe exercita apresentacao e mod",
    gameScript.includes("apresentacao-mod-json"));
})();
/* Item 54, fatia 2 (v1.5.1): procedural semeado + worker
   com fallback. Trava estatica do fiado: layout pela seed
   da partida/data, grade remontada, instancia por matriz
   local, worker Blob das mesmas funcoes puras e fallback
   sincrono identico (sem rede, sem arquivo externo). */
(function checkItem54Slice2() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("procedural: caixa e status no menu",
    html.includes('id="proceduralBox"') &&
    html.includes('id="proceduralStatus"') &&
    gameScript.includes("syncProceduralUI"));
  check("layout sai da seed da partida e da data do dia",
    gameScript.includes("layoutSeedForRun") &&
    gameScript.includes("layout-daily:") &&
    gameScript.includes("applyCurrentLayout(currentMap)") &&
    gameScript.includes("restoreOriginalLayout()"));
  check("layout move grupo, colisor e grade juntos",
    gameScript.includes("ent.collider.x=ent.x") &&
    gameScript.includes("rebuildColliderGrid()") &&
    gameScript.includes("collider.interactable=true"));
  check("instancia acompanha o grupo (matriz local)",
    gameScript.includes("en.ent.group.matrixWorld,en.local"));
  check("worker Blob das mesmas funcoes puras",
    gameScript.includes("computeWorkerSource") &&
    gameScript.includes("fn.toString()") &&
    gameScript.includes("new Worker(computeWorkerUrl)") &&
    gameScript.includes("URL.createObjectURL(new Blob("));
  check("fallback sincrono identico e timeout declarado",
    gameScript.includes("takeWavePlan") &&
    gameScript.includes("computeWavePlanSync") &&
    gameScript.includes("validWavePlanResult") &&
    gameScript.includes("validLayoutResult") &&
    gameScript.includes("disableComputeWorker"));
  check("prefetch fora do caminho critico",
    gameScript.includes("prefetchRunCompute(n+1)") &&
    gameScript.includes("prefetchLayouts"));
  check("probe exercita procedural e worker",
    gameScript.includes("procedural-worker"));
})();
/* Item 54, fatia 3 (v1.5.2): coop local de tela
   compartilhada. Trava estatica do fiado: opt-in de sessao
   congelado no startGame, BH2/tutorial ignoram, avatar so
   no coop (solo = zero draw novo), IA mirando o P2, dano/
   queda/retorno e isolamento pelo mesmo runIsolated(). */
(function checkItem54Slice3() {
  const gameScript = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(m => m[1]).find(x => x.includes("SMOKE-BEGIN")) || "";
  check("coop: caixa, botao e placa do P2 no menu/HUD",
    html.includes('id="coopBox"') &&
    html.includes('id="coopToggleBtn"') &&
    html.includes('id="hudCoop"') &&
    gameScript.includes("syncCoopUI") &&
    gameScript.includes("setSessionCoop"));
  check("coop congela no startGame e BH2 ignora",
    gameScript.includes("runCoop=!runChallenge&&!!sessionCoop") &&
    gameScript.includes("runCoop=false;"));
  check("coop isolado de recorde/ranking/historia/skin",
    gameScript.includes("score>0&&!runIsolated()") &&
    gameScript.includes("!survival||runIsolated()") &&
    gameScript.includes("runChallenge||runIsolated()") &&
    gameScript.includes("sem compra em coop"));
  check("avatar so renderiza em coop (solo sem draw novo)",
    gameScript.includes("coopGroup.visible=runCoopActive()") &&
    gameScript.includes("else coopGroup.visible=false"));
  check("P2 move/atira/cai/volta pelos donos certos",
    gameScript.includes("updateCoopP2(stepDt)") &&
    gameScript.includes("coopAimIndex(coopP2.pos.x") &&
    gameScript.includes("function damageCoopP2") &&
    gameScript.includes("coopDownTick(coopP2.downT") &&
    gameScript.includes("placeCoopP2BesideP1()"));
  check("IA persegue o P2 e orbe/projetil acertam o P2",
    gameScript.includes("coopTargetFor(coopOn?Math.random():1") &&
    gameScript.includes("coopTarget?coopP2.pos:null") &&
    gameScript.includes('hitKind="coop"') &&
    gameScript.includes("damageCoopP2(e.def.dmg"));
  check("setas sao do P2 sem arrastar o P1",
    gameScript.includes("noArrows") &&
    gameScript.includes("coopKeysInput(keys,settings.keyBindings)"));
  check("segundo controle e do P2, primeiro fica do P1",
    gameScript.includes("pad.index!==padState.index") &&
    gameScript.includes("function coopGamepad()"));
  check("probe exercita coop local",
    gameScript.includes("coop-local"));
})();
check("botao de instalar presente (oculto sem PWA)",
  html.includes('id="installBtn"'));
/* PWA opcional (v1.3.3, item 52; index.html de deploy na
   v1.3.4): se o manifest gerado estiver ao lado do HTML, ele,
   os icones/SW e o index.html identico precisam estar validos;
   sem ele (HTML solto), o jogo segue offline e nada e exigido */
(function checkPwa(){
  const dir=path.dirname(path.resolve(htmlPath));
  const manifestPath=path.join(dir,"manifest.webmanifest");
  if(!fs.existsSync(manifestPath)){
    console.log("ok    PWA opcional ausente (HTML solto, sem exigir)");
    return;
  }
  let manifest=null;
  try{manifest=JSON.parse(fs.readFileSync(manifestPath,"utf8"));}
  catch(e){}
  check("manifest e JSON valido",!!manifest);
  if(!manifest)return;
  check("manifest tem nome e start_url/id no index.html",
    !!manifest.name&&manifest.start_url==="./index.html"&&
    manifest.id==="./index.html"&&manifest.scope==="./");
  const indexPath=path.join(dir,"index.html");
  check("index.html ao lado, identico ao jogo (deploy na raiz)",
    fs.existsSync(indexPath)&&
    fs.readFileSync(indexPath,"utf8")===html);
  check("manifest standalone paisagem",
    manifest.display==="standalone"&&
    manifest.orientation==="landscape");
  const icons=manifest.icons||[];
  check("manifest tem icones 192 e 512",
    icons.some(i=>i.sizes==="192x192")&&
    icons.some(i=>i.sizes==="512x512"));
  for(const icon of icons){
    const file=path.join(dir,icon.src);
    const ok=fs.existsSync(file)&&
      fs.readFileSync(file).subarray(0,8).equals(
        Buffer.from([137,80,78,71,13,10,26,10]));
    check("icone PNG presente: "+icon.src,ok);
    if(ok){
      const buf=fs.readFileSync(file);
      const want=parseInt(icon.sizes,10);
      check("icone "+icon.src+" mede "+want+"px",
        buf.readUInt32BE(16)===want&&buf.readUInt32BE(20)===want);
    }
  }
  const swPath=path.join(dir,"sw.js");
  const sw=fs.existsSync(swPath)?fs.readFileSync(swPath,"utf8"):"";
  const version=(html.match(/version:"(v[0-9.]+)"/)||[])[1]||"";
  check("service worker com cache da versao "+version,
    sw.includes("bug-hunter-"+version));
  check("service worker precacheia index.html e jogo-fps-3d.html",
    sw.includes('"./index.html"')&&
    sw.includes('"./jogo-fps-3d.html"')&&
    sw.includes("caches.open"));
  /* v1.3.6: diagnostico de precache, troca de versao e
     cenarios executaveis - validacao estatica reforcada;
     simulacao completa em tests/pwa-offline.js */
  check("service worker registra falha de precache",
    sw.includes("precache-failure")&&
    sw.includes("postMessage")&&sw.includes("console.warn"));
  check("service worker sem catch silencioso",
    !/catch\(function\s*\(\)\s*\{\}\)/.test(sw));
  check("precache critico derruba instalacao incompleta",
    sw.includes("PRECACHE_CRITICAL"));
  check("ativacao limpa cache antigo e assume clientes",
    sw.includes("caches.delete")&&
    sw.includes("clients.claim")&&sw.includes("skipWaiting"));
  check("pagina escuta controllerchange",
    html.includes("controllerchange")&&
    html.includes("pwaDiagnostics"));
  check("cenarios ?test=perf e ?test=pwa presentes",
    html.includes("runPerfScenarios")&&
    html.includes("runPwaScenario")&&
    html.includes("__bugHunterPerfResult")&&
    html.includes("__bugHunterPwaResult"));
})();
/* script do jogo = o que contem o bloco smoke */
const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
const game=scripts.find(s=>s.includes("SMOKE-BEGIN"));
if(!game){console.error("script do jogo nao encontrado");process.exit(1);}
/* casamento de chaves ignorando strings e comentarios */
function balanced(src,start,open,close){
  let depth=0,i=start;
  while(i<src.length){
    const c=src[i],n=src[i+1];
    if(c==="/"&&n==="/"){while(i<src.length&&src[i]!=="\n")i++;continue;}
    if(c==="/"&&n==="*"){i+=2;while(i<src.length&&!(src[i]==="*"&&src[i+1]==="/"))i++;i+=2;continue;}
    if(c==='"'||c==="'"||c==="`"){i++;while(i<src.length&&src[i]!==c){if(src[i]==="\\")i++;i++;}i++;continue;}
    if(c==="/"){ /* regex literal apos operador/abertura */
      let j=i-1;while(j>=start&&/\s/.test(src[j]))j--;
      const prev=j>=start?src[j]:"";
      if("=(:,[!&|?{};+-*%<>^~".includes(prev)||src.slice(Math.max(start,j-5),j+1).endsWith("return")){
        i++;let cls=false;
        while(i<src.length){const d=src[i];if(d==="\\"){i+=2;continue;}
          if(d==="[")cls=true;else if(d==="]")cls=false;
          else if(d==="/"&&!cls){i++;break;}else if(d==="\n")break;i++;}
        while(i<src.length&&/[a-z]/i.test(src[i]))i++;
        continue;
      }
    }
    if(c===open)depth++;
    else if(c===close){depth--;if(depth===0)return i+1;}
    i++;
  }
  return -1;
}
/* profundidade de chaves por posicao (v1.3.3): o HTML gerado e
   enxugado sem indentacao, entao so trecho em profundidade 1
   (topo da IIFE) entra — funcao aninhada nao vira "pura" */
const depths=new Int32Array(game.length+1);
(function computeDepths(){
  let depth=0,i=0;
  while(i<game.length){
    depths[i]=depth;
    const c=game[i],n=game[i+1]||"";
    if(c==="/"&&n==="/"){while(i<game.length&&game[i]!=="\n"){depths[i]=depth;i++;}continue;}
    if(c==="/"&&n==="*"){depths[i]=depth;depths[i+1]=depth;i+=2;
      while(i<game.length&&!(game[i]==="*"&&game[i+1]==="/")){depths[i]=depth;i++;}
      if(i<game.length){depths[i]=depth;depths[i+1]=depth;i+=2;}continue;}
    if(c==='"'||c==="'"||c==="`"){depths[i]=depth;i++;
      while(i<game.length&&game[i]!==c){depths[i]=depth;if(game[i]==="\\"){i++;if(i<game.length)depths[i]=depth;}i++;}
      if(i<game.length){depths[i]=depth;i++;}continue;}
    if(c==="/"){
      let j=i-1;while(j>=0&&/\s/.test(game[j]))j--;
      const prev=j>=0?game[j]:"";
      if("=(:,[!&|?{};+-*%<>^~".includes(prev)||
         game.slice(Math.max(0,j-5),j+1).endsWith("return")){
        depths[i]=depth;i++;let cls=false;
        while(i<game.length){depths[i]=depth;const d=game[i];
          if(d==="\\"){i++;if(i<game.length)depths[i]=depth;i++;continue;}
          if(d==="[")cls=true;else if(d==="]")cls=false;
          else if(d==="/"&&!cls){i++;break;}
          else if(d==="\n")break;i++;}
        while(i<game.length&&/[a-z]/i.test(game[i])){depths[i]=depth;i++;}
        continue;
      }
    }
    if(c==="{")depth++;
    else if(c==="}")depth=Math.max(0,depth-1);
    i++;
  }
  depths[game.length]=depth;
})();
function atTop(index){return depths[index]===1;}
const parts=[];
/* constantes simples de topo: var/const/let NOME=numero/texto/booleano
   (v1.3.2, item 51: migração gradual pra const/let) */
for(const m of game.matchAll(/^(?:var|const|let) ([A-Za-z_$][\w$]*)\s*=\s*(-?\d+(?:\.\d+)?|"[^"]*"|'[^']*'|true|false)\s*;/gm))
  if(atTop(m.index))parts.push([m.index,m[0]]);
for(const m of game.matchAll(/^(?:var|const|let) ([A-Za-z_$][\w$]*)\s*=\s*CONFIG[\w.]*\s*;/gm))
  if(atTop(m.index))parts.push([m.index,m[0]]);
/* tabelas literais de topo: var NOME={...} ou [...] sem DOM/THREE */
for(const m of game.matchAll(/^(?:var|const|let) ([A-Z][A-Z0-9_]*)\s*=\s*([{\[])/gm)){
  const start=m.index;
  if(!atTop(start))continue;
  const openAt=game.indexOf(m[2],start);
  const end=balanced(game,openAt,m[2],m[2]==="{"?"}":"]");
  if(end<0)continue;
  const code=game.slice(start,end)+";";
  if(/\b(document|window|THREE|navigator|localStorage)\b/.test(code))continue;
  parts.push([start,code]);
}
/* funcoes declaradas no topo (puras so executam quando chamadas) */
const seen=new Set();
for(const m of game.matchAll(/^function ([A-Za-z_$][\w$]*)\s*\(/gm)){
  if(!atTop(m.index))continue;
  if(seen.has(m[1]))continue;seen.add(m[1]);
  const braceAt=game.indexOf("{",m.index);
  const end=balanced(game,braceAt,"{","}");
  if(end<0)continue;
  parts.push([m.index,game.slice(m.index,end)]);
}
const sandbox={isTouch:false,console,Math,JSON,Date,Object,Array,Number,String,Boolean,RegExp,Error,isFinite,isNaN,parseInt,parseFloat};
vm.createContext(sandbox);
/* cada trecho isolado: tabela que depende de cena/DOM e pulada,
   funcao pura e CONFIG precisam entrar */
let skipped=0;
for(const [,code] of parts.sort((a,b)=>a[0]-b[0])){
  try{vm.runInContext(code,sandbox,{filename:"extraido-do-jogo.js"});}
  catch(e){skipped++;}
}
console.log("trechos pulados (dependem de cena/DOM): "+skipped);
if(typeof sandbox.runSmokeTests!=="function"){console.error("runSmokeTests nao extraida");process.exit(1);}
const r=sandbox.runSmokeTests();
for(const [name,g] of Object.entries(r.groups||{}))
  check("grupo "+name+" ("+g.passed+"/"+g.total+")",g.passed===g.total);
check("suite completa ("+r.passed+"/"+r.total+")",r.total>0&&r.passed===r.total);
if(r.failures&&r.failures.length)console.log("falhas:",r.failures);
console.log(failures===0?"SMOKE OK":"SMOKE COM FALHAS");
process.exit(failures===0?0:1);
