/* ============ 13 · INIMIGOS — LÓGICA ============ */
function makeHealthBar(e){
  var g=new THREE.Group();
  var frame=new THREE.Mesh(new THREE.PlaneGeometry(1.27,0.23),
    new THREE.MeshBasicMaterial({
      color:accessibilityPalette(settings.colorblind).enemyFrame,
      transparent:true,opacity:0.4,depthWrite:false}));
  frame.position.z=-0.012;g.add(frame);
  var bg=new THREE.Mesh(new THREE.PlaneGeometry(1.19,0.17),
    new THREE.MeshBasicMaterial({color:0x0a0f1e,transparent:true,opacity:0.82,depthWrite:false}));
  g.add(bg);
  /* fantasma branco: mostra o dano recente descendo devagar */
  var ghostGeo=new THREE.PlaneGeometry(1.1,0.1);ghostGeo.translate(0.55,0,0);
  var ghost=new THREE.Mesh(ghostGeo,new THREE.MeshBasicMaterial(
    {color:0xffffff,transparent:true,opacity:0.55,depthWrite:false}));
  ghost.position.set(-0.55,0,0.008);g.add(ghost);
  var fgGeo=new THREE.PlaneGeometry(1.1,0.1);fgGeo.translate(0.55,0,0);
  var fg=new THREE.Mesh(fgGeo,new THREE.MeshBasicMaterial({
    color:enemyBarColorHex(1,false,settings.colorblind),depthWrite:false}));
  fg.position.set(-0.55,0,0.016);g.add(fg);
  for(var tk=1;tk<4;tk++){
    var tick=new THREE.Mesh(new THREE.PlaneGeometry(0.018,0.12),
      /* mesma transparência do fundo: funde com ele no batch
         dinâmico (v1.3.0) sem mudar a leitura da barra */
      new THREE.MeshBasicMaterial({color:0x0a0f1e,
        transparent:true,opacity:0.82,depthWrite:false}));
    tick.position.set(-0.55+tk*0.275,0,0.024);g.add(tick);
  }
  g.renderOrder=8;frame.renderOrder=8;bg.renderOrder=8;
  ghost.renderOrder=9;fg.renderOrder=10;
  e.barGroup=g;e.barFg=fg;e.barGhost=ghost;e.barFrame=frame;e.barBg=bg;
  e.barPct=1;e.barGhostPct=1;
  return g;
}
/* preset daltônico na barra/marcador do inimigo (v1.2.4): vida
   cheia azul-céu, média amarela, baixa laranja e alvo marcado
   roxo-rosado; no modo normal reproduz verde/âmbar/vermelho e o
   dourado histórico. Chamado no reset visual, no dano, ao marcar
   alvo e ao alternar a configuração (pool inteiro). */
function applyEnemyAccessibility(e){
  if(!e||!e.barFg)return;
  var pal=accessibilityPalette(settings.colorblind);
  var pct=e.maxHp?clamp(e.hp/e.maxHp,0,1)
    :(e.barPct===undefined?1:e.barPct);
  e.barFg.material.color.setHex(
    enemyBarColorHex(pct,e.marked,settings.colorblind));
  /* elite (v1.2.8): moldura dourada da barra (roxo no preset,
     pra não confundir com o marcador de alvo) */
  if(e.barFrame)e.barFrame.material.color.setHex(
    e.elite?(settings.colorblind?pal.marked:0xffd34d)
      :pal.enemyFrame);
  if(e.markSprite)e.markSprite.material.color.setHex(pal.marked);
}
/* Item 14 do checklist (v1.1.8): pool completo de inimigos e
   barras de vida, um pool por tipo (bug, robô, drone, bruto,
   vírus, mini e os quatro chefões — cada chefão tem modelo,
   recolor e detalhes próprios, então o pool dele é separado do
   tipo base e nunca mistura). Antes cada spawn construía grupo,
   malhas, materiais e barra do zero e a remoção dava dispose em
   tudo (inclusive geometrias do cache compartilhado, que o Three
   precisava reenviar pra GPU no próximo uso). Agora a entidade
   inteira é criada uma vez, entra na cena escondida e é
   reutilizada: spawn pega do pool (cria só se todos daquele tipo
   estiverem em uso — vivo ou morrendo, então cadáver em animação
   nunca é reciclado por baixo dos panos) e a remoção só esconde
   e devolve, sem dispose nenhum: material compartilhado
   (VMAT/MAT/cache de geometria) nunca é liberado. e.active é a
   flag do pool (em uso); e.state continua sendo o estado de
   gameplay (spawning/active/dying). O pool cresce até o máximo
   simultâneo já visto por tipo — teto de 11 vivos e
   comportamento idênticos aos de antes. */
var enemyPools={};
function enemyPoolFor(type){
  if(!enemyPools[type])enemyPools[type]=[];
  return enemyPools[type];
}
function enemyPoolCounts(){
  var active=0,total=0,byType={};
  for(var type in enemyPools){
    var pool=enemyPools[type],a=poolActiveCount(pool);
    byType[type]={active:a,total:pool.length};
    active+=a;total+=pool.length;
  }
  return{active:active,total:total,byType:byType};
}
function createEnemyEntity(type,def){
  var e={type:type,def:def,hitMeshes:[],scaleF:1,active:false,
    marked:false,markSprite:null,explodedFx:false,coverPhase:null,
    coverTarget:null,waypoint:null,aiming:false,
    /* v1.2.8: elite/evento e estado dos inimigos novos */
    elite:false,scoreMul:1,dropMulWave:1,baseScaleF:1,
    cloaked:false,cloakT:0,cloakOpacity:1,revealUntil:0,
    aimT:0,laserT:0,repositionT:0,noLosT:0,sniperMoving:false,
    fuseT:-1,detonateAt:0,detonated:false,beepT:0,cloakMats:null,
    /* v1.2.9: fase do chefão + esfera do escudo (criada 1x) */
    bossPhase:1,shieldMesh:null,shieldFlashT:0,
    /* v1.4.4: dano visual por estágio, fumaça, pulso de
       revelação do invisível e passo do bruto */
    dmgStage:0,smokeT:0,revealPulseT:0,stompStep:-1,
    phaseVisual:null,
    /* v1.3.3 (item 53): equipe/LOD/oclusão por entidade */
    teamRole:"press",flankSide:1,lodLevel:0,lodShadow:true,
    occluded:false,occlTick:0,animAccum:0,lodMeshes:null,
    farMeshes:null,shadowMeshes:null,
    knock:new THREE.Vector3(),chargeDir:new THREE.Vector3(),
    pos:new THREE.Vector3()};
  e.group=def.build(e);
  /* escala e cores de nascimento (o recolor de chefão já vem
     aplicado pelo builder): é pra cá que o reset visual volta a
     cada reutilização — olho/acento apagados na morte e flash de
     dano não vazam pro próximo spawn */
  e.baseGroupScale=e.group.scale.x;
  e.baseScaleF=e.scaleF||1; /* elite escala sobre isto (v1.2.8) */
  e.baseColors={body:e.mats.body.color.getHex(),
    shell:e.mats.shell.color.getHex(),
    accent:e.mats.accent.color.getHex(),
    /* olho nasce reforçado pro bloom (v1.4.6): guarda a cor
       sem reforço, senão o getHex clampa e o reset desvia o tom */
    eye:e.mats.eye.color.clone()
      .multiplyScalar(1/CONFIG.visual4.bloomBoost).getHex()};
  var bar=makeHealthBar(e);
  bar.position.y=e.barY;e.group.add(bar);
  /* batching dinâmico (v1.3.0, item 47): funde por escopo
     animado preservando materiais vivos (flash/elite/
     camuflagem/barra), hitbox via proxy e LOD do detalhe */
  (function batchEnemy(){
    var live=new Set([e.mats.body,e.mats.shell,e.mats.accent,
      e.mats.eye,e.barFrame.material,e.barFg.material]);
    if(e.mats.cloakDark)live.add(e.mats.cloakDark);
    var keepMeshes=new Set();
    [e.eyeMeshes,e.blinkMeshes,e.navLights].forEach(function(list){
      if(list)list.forEach(function(m){keepMeshes.add(m);});});
    [e.coreMesh,e.coreRing,e.eyeRing,e.halo,e.stinger,
     e.fuseSpark,e.barFg,e.barGhost].forEach(function(m){
      if(m)keepMeshes.add(m);});
    var keepGroups=new Set();
    /* detalhe funde no tronco (v1.3.0): o LOD de distância do
       detalhe sai — com batch ele custava draws por inimigo;
       o detalhe continua visível em qualquer distância */
    [e.headG,e.bodyG,e.barGroup].forEach(function(g){
      if(g)keepGroups.add(g);});
    if(e.legs)e.legs.forEach(function(l){
      keepGroups.add(l.hip);if(l.knee)keepGroups.add(l.knee);});
    if(e.arms)e.arms.forEach(function(a){
      keepGroups.add(a.shoulder);keepGroups.add(a.elbow);});
    if(e.rotors)e.rotors.forEach(function(r){keepGroups.add(r);});
    var descriptors=[];
    /* fatia 3 (v1.4.9): papel vivo por vértice — corpo,
       carapaça, acento, olho e manto fundem com o estático
       do escopo num batch só por escopo animado */
    var enemyRoles=new Map([[e.mats.body,1],[e.mats.shell,2],
      [e.mats.accent,3],[e.mats.eye,4]]);
    if(e.mats.cloakDark)enemyRoles.set(e.mats.cloakDark,5);
    dynamicBatchStats.enemies+=mergeDynamicGroup(e.group,{
      liveMats:live,keepMeshes:keepMeshes,keepGroups:keepGroups,
      collect:descriptors,mergeSingles:true,
      enemyRoles:enemyRoles});
    /* barra instanciada: malhas individuais saem de cena, os
       refs (cor/escala) continuam sendo a fonte da verdade */
    e.barGroup.children.slice().forEach(function(m){
      e.barGroup.remove(m);});
    allEnemyEntities.push(e);
    registerEnemyInstances(e,descriptors);
    /* peças keep instanciam pela própria matriz (v1.4.7);
       barra fica fora: já tem instancing próprio */
    var keepList=[];
    [e.eyeMeshes,e.blinkMeshes,e.navLights].forEach(function(list){
      if(list)list.forEach(function(m){keepList.push(m);});});
    [e.coreMesh,e.coreRing,e.eyeRing,e.halo,e.stinger,
     e.fuseSpark].forEach(function(m){
      if(m)keepList.push(m);});
    registerEnemyKeepInstances(e,keepList,live);
  })();
  /* LOD (v1.3.3): detalhe miúdo que some de longe sem tocar no
     batch — LEDs que piscam, luzes de navegação, anel do olho e
     halo no nível 1; anel do núcleo só no nível 2. Sombra: as
     malhas vivas que projetam desligam de longe (as instanciadas
     estáticas projetam num draw só pra espécie inteira). */
  e.lodMeshes=[];
  [e.blinkMeshes,e.navLights].forEach(function(list){
    if(list)list.forEach(function(m){e.lodMeshes.push(m);});});
  [e.eyeRing,e.halo].forEach(function(m){
    if(m)e.lodMeshes.push(m);});
  e.farMeshes=e.coreRing?[e.coreRing]:[];
  e.shadowMeshes=[];
  e.group.traverse(function(o){
    if(o.isMesh&&o.castShadow)e.shadowMeshes.push(o);});
  e.group.visible=false;scene.add(e.group);
  enemyPoolFor(type).push(e);
  return e;
}
function acquireEnemy(type,def){
  var e=poolAcquire(enemyPoolFor(type));
  if(!e){e=createEnemyEntity(type,def);e.active=true;}
  return e;
}
/* IA em equipe (v1.3.3, item 53): conta os papéis vivos no
   mesmo mapa pra assignTeamRole equilibrar a onda; flanco vai
   pro lado menos ocupado e quem pressiona espalha o slot. */
function teamCounts(exclude){
  var counts={rusher:0,flanker:0,cover:0,shooter:0,
    flankLeft:0,flankRight:0,press:0};
  for(var i=0;i<enemies.length;i++){
    var o=enemies[i];
    if(o===exclude||o.state==="dying"||o.map!==currentMap)
      continue;
    if(counts[o.role]!==undefined)counts[o.role]++;
    if(o.role==="flanker"){
      if((o.flankSide||1)<0)counts.flankLeft++;
      else counts.flankRight++;
    }
    if(teamRoleLabel(o.role)==="press")counts.press++;
  }
  return counts;
}
function applyTeamAssignment(e){
  var counts=teamCounts(e);
  e.teamRole=teamRoleLabel(e.role);
  e.flankSide=flankSideFor(counts.flankLeft,counts.flankRight,
    e.strafeDir);
  if(e.teamRole==="press")
    e.slotAngle=teamSlotAngle(counts.press)+rand(-0.3,0.3);
}
function meleeTokenOk(e){
  if(e.boss)return true;
  var active=0;
  for(var i=0;i<enemies.length;i++){
    var o=enemies[i];
    if(o!==e&&o.state==="active"&&o.attackAnim>0.55)active++;
  }
  if(meleeTokenAvailable(active))return true;
  e.attackCd=Math.max(e.attackCd,0.22); /* espera a vez no cerco */
  return false;
}
function bossAlive(){
  for(var i=0;i<enemies.length;i++)
    if(enemies[i].boss&&enemies[i].state!=="dying"&&
       enemies[i].map===currentMap)return enemies[i];
  return null;
}
/* LOD aplicado (v1.3.3): só mexe em visibilidade/sombra quando
   o nível ou o desejo de sombra muda — nada de varrer malha
   todo frame. Barra some de muito longe (instanciada, mas a
   sincronização de matriz também pula quem está escondido). */
function applyEnemyLod(e,dist){
  var quality=typeof qualityLevel!=="undefined"?qualityLevel:"high";
  var level=lodLevelForDistance(dist,quality,e.boss);
  if(level!==e.lodLevel){
    e.lodLevel=level;
    if(e.lodMeshes)for(var i=0;i<e.lodMeshes.length;i++)
      e.lodMeshes[i].visible=level===0;
    if(e.farMeshes)for(var j=0;j<e.farMeshes.length;j++)
      e.farMeshes[j].visible=level<2;
    if(e.detailGroup)e.detailGroup.visible=level===0&&!e.cloaked;
  }
  /* sombra inteligente (v1.4.6): real só no próximo, distância
     por perfil gráfico; chefão mantém sempre e longe fica a
     sombra falsa de contato instanciada */
  var wantShadow=dist<shadowDistanceFor(
    typeof graphicsProfile!=="undefined"?graphicsProfile:"high",
    e.boss);
  if(wantShadow!==e.lodShadow){
    e.lodShadow=wantShadow;
    if(e.shadowMeshes)for(var k=0;k<e.shadowMeshes.length;k++)
      e.shadowMeshes[k].castShadow=wantShadow;
  }
  if(e.state==="active")
    e.barGroup.visible=!e.boss&&!e.cloaked&&
      dist<CONFIG.enemies.lod.barDist;
  return level;
}
/* reset completo de gameplay ao reutilizar (e no primeiro uso):
   mesmos sorteios, na mesma ordem, do objeto que o spawn criava
   antes do pool — vida cheia na escala da onda, velocidade,
   timers, papel, alvo de cobertura, investida de chefão, linha
   de visão e flags de missão/morte zerados */
function resetEnemyState(e,type,def,atPos){
  e.type=type;e.def=def;
  e.state="spawning";e.spawnT=0;
  e.speed=def.speed*rand(0.9,1.12)*
    (isDailyRule("fast")?CONFIG.daily.fastSpeedMul:1);
  e.attackCd=rand(0.2,0.7);
  e.shootCd=rand(1.2,2.4);
  e.flashT=0;e.animT=rand(0,9);
  e.strafeDir=Math.random()<0.5?-1:1;
  e.strafeT=rand(1,2.5);
  e.knock.set(0,0,0);e.deathT=0;e.attackAnim=0;
  e.flinchT=0;e.shootAnim=0;e.dodgeCd=rand(0.4,1.6);
  e.stateTimer=rand(1.5,3.5);
  e.slotAngle=rand(0,Math.PI*2);
  e.coverTarget=null;e.coverPhase=null;e.aiming=false;
  e.marked=false;e.explodedFx=false;e.waypoint=null;
  /* v1.2.8: estado dos novos + evento da onda (só jogando: ator
     do menu nunca nasce elite nem com multiplicador) */
  var ev=(mode==="playing"&&currentWaveEvent)?currentWaveEvent:null;
  e.elite=!!(ev&&ev.id==="elite"&&!def.boss);
  e.scoreMul=ev?ev.scoreMul:1;
  e.dropMulWave=ev?ev.dropMul:1;
  e.scaleF=e.baseScaleF*(e.elite?CONFIG.waves.eliteScale:1);
  e.cloaked=false;e.revealUntil=0;
  e.cloakOpacity=CONFIG.enemies.ghost.visibleOpacity;
  e.cloakT=CONFIG.enemies.ghost.visibleSeconds*rand(0.7,1.2);
  e.aimT=0;e.laserT=0;e.noLosT=0;e.sniperMoving=false;
  e.repositionT=rand(2,4);
  e.fuseT=-1;e.detonateAt=0;e.detonated=false;e.beepT=0;
  e.boss=!!def.boss;e.bossKind=def.bossKind||null;
  e.bossPhase=1; /* fases (v1.2.9): nasce sempre na fase 1 */
  e.dmgStage=0;e.smokeT=0;e.revealPulseT=0;e.stompStep=-1;
  e.phaseVisual=null;e.shieldFlashT=0;
  e.abilityCd=rand(2.2,3.6);
  e.chargeT=0;e.chargeDir.set(0,0,0);e.telegraphT=0;
  e.role="rusher";e.map=currentMap;
  e.losT=rand(0,0.12);e.losKey="";e.losResult=false;
  if(type==="drone"||type==="dronemother")e.role="shooter";
  else if(def.boss||type==="brute")e.role="tank";
  else if(type==="sniper")e.role="sniper";
  else if(type==="ghost")e.role="ghost";
  else if(type==="bomber")e.role="bomber";
  else if(type==="bug")e.role=assignTeamRole(teamCounts(e),["rusher","flanker"]);
  else if(type==="virus")e.role="rusher";
  else if(type==="virusMini")e.role=assignTeamRole(teamCounts(e),["flanker","rusher"]);
  else e.role=assignTeamRole(teamCounts(e),["rusher","flanker","cover","shooter"]);
  /* missão de proteger: os novos mantêm o papel próprio (atirador
     não vira atacante do núcleo, explosivo não detona no servidor
     por papel) — o cerco continua com os tipos clássicos */
  if(!atPos&&typeof mission!=="undefined"&&mission&&mission.type==="protect"&&!def.boss&&
     type!=="sniper"&&type!=="ghost"&&type!=="bomber"&&
     Math.random()<0.42)e.role="core";
  e.occluded=false;e.occlTick=0;e.animAccum=0;e.lodLevel=0;
  e.tutorialTarget=false; /* alvo de treino não vaza no pool */
  applyTeamAssignment(e);
  /* curva v1.2.8: vida com teto suave, velocidade subindo aos
     poucos e multiplicadores do evento da onda */
  var hpScale=hpScaleForWave(wave,def.boss)*(ev?ev.hpMul:1);
  var speedScale=speedScaleForWave(wave);
  e.speed*= (def.boss?1+(speedScale-1)/2:speedScale)*(ev?ev.speedMul:1);
  /* mod JSON (v1.5.0): só inimigo de partida real; ator do
     menu e alvo de tutorial nascem com os números de sempre */
  var modOn=mode==="playing"&&runModActive();
  if(modOn)e.speed*=modMultiplier("enemySpeed");
  if(type==="sniper")e.shootCd=rand(1.6,2.8);
  /* dificuldade (v1.2.2): multiplica a vida já escalada pela onda,
     chefões inclusos; no Normal é o arredondamento de sempre */
  e.maxHp=scaledEnemyHp(def.hp,hpScale,runDifficulty,
    currentPressureLevel());
  if(modOn)e.maxHp=Math.max(1,Math.round(
    e.maxHp*modMultiplier("enemyHp")));
  /* coop local (v1.5.2): balanceamento declarado — inimigo
     de partida coop nasce com +35% de vida e uma fração
     deles persegue o P2 (chefão fica no P1). A fila da onda
     não muda: só vida e alvo, fora da seed. Ator de menu e
     tutorial nascem como sempre (mode/runCoop guardam). */
  var coopOn=mode==="playing"&&runCoopActive();
  if(coopOn)e.maxHp=Math.max(1,Math.round(
    e.maxHp*coopEnemyHpMul(true)));
  /* só sorteia em coop: no solo nenhum Math.random extra é
     consumido, pra sequência de sorteios da partida solo
     (portal, drops, IA) ficar idêntica à de antes */
  e.coopTarget=coopTargetFor(coopOn?Math.random():1,
    coopOn,!!def.boss);
  e.hp=e.maxHp;
}
/* reset visual completo: transform do grupo (morte tomba/gira,
   spawn gira crescendo), cores e emissivo do flash, escalas de
   olhos/luzes de estado, pose de pernas/braços/cabeça/rotores,
   barra de vida cheia e marcador de alvo escondido */
function resetEnemyVisual(e){
  e.group.rotation.set(0,0,0);
  e.group.scale.setScalar(e.baseGroupScale*0.01);
  e.group.visible=true;
  if(e.detailGroup)e.detailGroup.visible=true;
  e.mats.body.color.setHex(e.baseColors.body);
  e.mats.shell.color.setHex(e.baseColors.shell);
  e.mats.accent.color.setHex(e.baseColors.accent);
  e.mats.eye.color.setHex(e.baseColors.eye)
    .multiplyScalar(CONFIG.visual4.bloomBoost);
  var flashMats=e.flashMats||[e.mats.body],i;
  for(i=0;i<flashMats.length;i++){
    flashMats[i].emissive.setHex(0x000000);
    flashMats[i].emissiveIntensity=0;}
  if(e.eyeMeshes)for(i=0;i<e.eyeMeshes.length;i++)
    e.eyeMeshes[i].scale.setScalar(1);
  if(e.blinkMeshes)for(i=0;i<e.blinkMeshes.length;i++)
    e.blinkMeshes[i].scale.setScalar(1);
  if(e.navLights)for(i=0;i<e.navLights.length;i++)
    e.navLights[i].scale.setScalar(1);
  if(e.headG)e.headG.rotation.set(0,0,0);
  if(e.legs)for(i=0;i<e.legs.length;i++){
    e.legs[i].hip.rotation.set(0,0,0);
    if(e.legs[i].knee)e.legs[i].knee.rotation.set(0,0,0);}
  if(e.arms)for(i=0;i<e.arms.length;i++){
    e.arms[i].shoulder.rotation.set(0,0,0);
    e.arms[i].elbow.rotation.set(0,0,0);}
  if(e.rotors)for(i=0;i<e.rotors.length;i++)
    e.rotors[i].rotation.set(0,0,0);
  if(e.bodyG){e.bodyG.scale.set(1,1,1);e.bodyG.rotation.set(0,0,0);}
  if(e.coreMesh)e.coreMesh.scale.set(1,1,1);
  if(e.coreRing){e.coreRing.scale.set(1,1,1);
    e.coreRing.rotation.set(0,0,0);}
  if(e.eyeRing)e.eyeRing.scale.set(1,1,1);
  if(e.halo)e.halo.rotation.set(Math.PI/2,0,0);
  if(e.stinger)e.stinger.rotation.x=-1.3;
  /* barra reaproveitada: cheia na cor do modo (verde ou azul-céu),
     fantasma junto; chefão continua sem barra flutuante (a dele
     é a do HUD) */
  e.barGroup.rotation.set(0,0,0);
  e.barGroup.position.y=e.barY;
  e.barPct=1;e.barGhostPct=1;
  e.barFg.scale.x=1;e.barGhost.scale.x=1;
  applyEnemyAccessibility(e);
  e.barGroup.visible=!e.boss;
  /* camuflagem/elite (v1.2.8): opacidade cheia no nascimento e
     acento dourado do elite sobre a cor base restaurada acima */
  e.cloaked=false;
  if(e.cloakMats){
    e.cloakOpacity=CONFIG.enemies.ghost.visibleOpacity;
    for(i=0;i<e.cloakMats.length;i++)
      e.cloakMats[i].opacity=e.cloakOpacity;
  }else{
    e.mats.body.opacity=1;e.mats.shell.opacity=1;
    e.mats.accent.opacity=1;e.mats.eye.opacity=1;
  }
  if(e.elite)e.mats.accent.color.setHex(
    settings.colorblind?0xcc79a7:0xffd34d);
  if(e.markSprite){e.markSprite.visible=false;
    e.markSprite.scale.set(1.15,1.15,1);
    e.markSprite.position.y=e.barY+0.55;}
  if(e.shieldMesh)e.shieldMesh.visible=false; /* escudo v1.2.9 */
  e.dmgStage=0;e.revealPulseT=0; /* dano visual v1.4.4: cores
     base restauradas acima, estágio volta ao zero */
  /* LOD/oclusão (v1.3.3): nascimento sempre cheio e visível */
  e.occluded=false;
  if(e.lodMeshes)for(i=0;i<e.lodMeshes.length;i++)
    e.lodMeshes[i].visible=true;
  if(e.farMeshes)for(i=0;i<e.farMeshes.length;i++)
    e.farMeshes[i].visible=true;
  if(e.shadowMeshes)for(i=0;i<e.shadowMeshes.length;i++)
    e.shadowMeshes[i].castShadow=true;
  e.lodShadow=true;
}
/* devolve ao pool escondendo grupo/barra/marcador, sem dispose;
   devolver duas vezes é no-op (poolRelease) */
function releaseEnemy(e){
  if(!poolRelease(e))return false;
  e.group.visible=false;
  e.barGroup.visible=false;
  e.marked=false;e.aiming=false;
  /* v1.2.8: nada de pavio/camuflagem/elite vazando pro próximo
     dono da entidade reciclada */
  e.elite=false;e.cloaked=false;e.fuseT=-1;e.detonateAt=0;
  e.detonated=false;e.aimT=0;e.sniperMoving=false;
  e.bossPhase=1;if(e.shieldMesh)e.shieldMesh.visible=false;
  e.dmgStage=0;e.smokeT=0;e.revealPulseT=0;e.phaseVisual=null;
  if(e.markSprite)e.markSprite.visible=false;
  e.knock.set(0,0,0);e.chargeDir.set(0,0,0);
  e.coverTarget=null;e.waypoint=null;
  e.occluded=false;e.lodLevel=0;e.tutorialTarget=false;
  e.coopTarget=1; /* alvo do coop não vaza no pool (v1.5.2) */
  /* número de dano flutuante não pode agregar no próximo dono
     da entidade reciclada */
  if(typeof dmgNumPool!=="undefined")
    for(var i=0;i<dmgNumPool.length;i++)
      if(dmgNumPool[i].enemy===e)dmgNumPool[i].enemy=null;
  return true;
}
/* atPos (v1.1.3): spawn em posição exata, usado pelos filhos do
   vírus — nascem onde o pai morreu, no mapa dele, sem portal, sem
   consumir alvo marcado nem virar atacante do núcleo. Sem atPos, o
   comportamento é o de sempre (portal aleatório do mapa atual). */
function spawnEnemy(type,atPortal,atPos){
  var def=ENEMY_TYPES[type];
  var e=acquireEnemy(type,def);
  resetEnemyState(e,type,def,atPos);
  var portal=null,px,pz;
  if(atPos){
    e.map=atPos.map;px=atPos.x;pz=atPos.z;
  }else{
    var portalsHere=portals.filter(function(pt){return (pt.map||0)===currentMap;});
    portal=atPortal||choice(portalsHere.length?portalsHere:portals);
    px=portal.x+rand(-2.5,2.5);pz=portal.z+rand(-2.5,2.5);
  }
  /* empurra o spawn pra dentro da arena */
  var cxm=mapCenterX(e.map);
  px=clamp(px,cxm-ARENA+1.5,cxm+ARENA-1.5);pz=clamp(pz,-ARENA+1.5,ARENA-1.5);
  var flyY=(type==="drone")?2.3:(type==="dronemother"?4.4:0);
  e.pos.set(px,flyY,pz);
  resetEnemyVisual(e);
  e.group.position.copy(e.pos);
  if(!atPos&&typeof mission!=="undefined"&&mission&&mission.type==="marked"&&
     mission.markedToSpawn>0&&!e.boss&&mode==="playing"){
    mission.markedToSpawn--;e.marked=true;
    /* marcador criado uma vez por entidade e reaproveitado */
    if(!e.markSprite){
      var mark=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,
        color:accessibilityPalette(settings.colorblind).marked,
        transparent:true,opacity:0.95,depthWrite:false,blending:THREE.AdditiveBlending}));
      mark.scale.set(1.15,1.15,1);mark.position.y=e.barY+0.55;
      e.group.add(mark);e.markSprite=mark;
    }
    e.markSprite.visible=true;
    applyEnemyAccessibility(e);
  }
  enemies.push(e);
  if(portal){
    portal.flash=1;
    /* cor do portal por tipo novo (v1.2.8): leitura na largada */
    var spawnCol=type==="sniper"?0xffb52e:
      (type==="ghost"?0xc4b5fd:(type==="bomber"?0xff6b1a:0xff3355));
    spawnParticles(px,1.6,pz,26,spawnCol,3.4,0.7,1.5,1.2);
    spawnParticles(px,1.6,pz,14,e.elite?0xffd34d:0xf04dff,2.2,0.9,0.5,0.8);
  }else{
    /* nascimento por divisão: respingo verde-limão no lugar do pai */
    spawnParticles(px,0.9,pz,20,0xa3e635,3.0,0.6,2.5,1);
    spawnParticles(px,0.9,pz,10,0xd9f99d,2.0,0.8,0.5,0.7);
  }
  return e;
}
/* vivos de verdade (spawning + active); morrendo não conta, igual
   ao teto da fila de spawn e ao contador do HUD */
function countAliveEnemies(){
  var alive=0;
  for(var i=0;i<enemies.length;i++)
    if(enemies[i].state!=="dying")alive++;
  return alive;
}
function spawnSplitChild(type,x,z,map,kx,kz){
  var c=spawnEnemy(type,null,{x:x,z:z,map:map});
  c.knock.x+=kx*CONFIG.virus.childKnock;
  c.knock.z+=kz*CONFIG.virus.childKnock;
  return c;
}
/* Divisão do vírus (v1.1.3): dois filhos em lados opostos do pai,
   com empurrão pra fora. Quem cabe no teto da qualidade nasce na
   hora; quem não cabe espera em pendingSplits (processado em
   updateWaves quando uma vaga abre). Filhos são inimigos comuns:
   contam no HUD, seguram o fim da onda e morrem sem se dividir. */
function splitVirus(e){
  var kids=virusChildren(e.type);
  if(!kids.length||mode!=="playing")return 0;
  var ang=rand(0,Math.PI*2),dx=Math.cos(ang),dz=Math.sin(ang);
  var slots=splitSpawnSlots(countAliveEnemies(),
    currentWaveCap(),kids.length);
  for(var i=0;i<kids.length;i++){
    var side=i===0?-1:1;
    var sx=e.pos.x+dx*side*CONFIG.virus.childOffset;
    var sz=e.pos.z+dz*side*CONFIG.virus.childOffset;
    if(i<slots)spawnSplitChild(kids[i],sx,sz,e.map,dx*side,dz*side);
    else pendingSplits.push({type:kids[i],x:sx,z:sz,map:e.map,
      kx:dx*side,kz:dz*side});
  }
  spawnParticles(e.pos.x,1.0,e.pos.z,30,0xa3e635,4.2,0.7,3,1.4);
  AudioSys.virusSplit(e.pos);
  feed("🦠 O vírus se dividiu em <b>dois mini vírus!</b>");
  return kids.length;
}
function processPendingSplits(){
  while(pendingSplits.length&&mode==="playing"&&
        countAliveEnemies()<currentWaveCap()){
    var p=pendingSplits.shift();
    spawnSplitChild(p.type,p.x,p.z,p.map,p.kx,p.kz);
  }
}
function damageEnemy(e,dmg,part,point,dir,countHit){
  if(e.state==="dying"||(e.state==="spawning"&&e.spawnT<0.25))return;
  if(e.occluded){e.occluded=false;e.group.visible=true;}
  var headshot=part==="head";
  var final=(headshot?dmg*2:dmg)*(typeof upgrades!=="undefined"?upgrades.dmgMul:1);
  /* fases do chefão (v1.2.9, item 45): escudo da fase 2 segura
     dano no corpo e expõe o ponto fraco; fase 3 mantém o ponto
     fraco sem escudo. Vale pra tiro, chave, granada e explosão
     (tudo passa por aqui); nunca zera o dano. */
  if(e.boss)final*=bossDamageMul(e.bossPhase||1,
    headshot?"head":"body");
  /* estatística sem overkill: conta só o dano que o inimigo tinha.
     Alvo de treino (v1.4.0) não conta dano/headshot/precisão. */
  if(!e.tutorialTarget){
    damageDealt+=Math.min(final,Math.max(0,e.hp));
    if(headshot)headshots++;
  }else tutorialNote("target");
  e.hp-=final;e.flashT=headshot?0.14:0.09;e.flinchT=0.22;
  if(countHit!==false&&!e.tutorialTarget){
    shotsHit++;
    if(runWeaponStats[damageSourceKind])
      runWeaponStats[damageSourceKind].hits++;
  }
  /* headshot que não mata só congela se for pancada pesada
     (precisão): rifle/SMG em sequência não vira engasgo */
  if(headshot&&e.hp>0&&final>=90)triggerHitStop("headshot");
  /* invisível atingido aparece (v1.2.8): janela de revelação
     renovada a cada dano, mesmo camuflado */
  if(e.type==="ghost"){
    e.revealUntil=gameTime+CONFIG.enemies.ghost.revealSeconds;
    if(e.cloaked){e.cloaked=false;e.cloakT=
      CONFIG.enemies.ghost.visibleSeconds;e.revealPulseT=0.35;
      AudioSys.ghostCloak(true,e.pos);}
  }
  /* atirador atingido troca de cobertura depois do tiro em curso */
  if(e.type==="sniper"&&e.hp>0)e.repositionT=Math.min(e.repositionT,0.6);
  if(!point)point=damagePointV.set(e.pos.x,e.pos.y+(e.eyeY||1)*0.7,e.pos.z);
  if(e.boss&&Math.random()<0.3)AudioSys.bossHit(e.pos);
  /* esquiva: flanqueador pula pro lado ao tomar tiro */
  if(!e.boss&&e.role==="flanker"&&e.dodgeCd<=0&&e.hp>0){
    e.dodgeCd=rand(1.4,2.6);
    var px2=player.pos.x-e.pos.x,pz2=player.pos.z-e.pos.z;
    var pl=Math.sqrt(px2*px2+pz2*pz2)||1;
    e.knock.x+=(-pz2/pl)*e.strafeDir*6.5;
    e.knock.z+=(px2/pl)*e.strafeDir*6.5;
  }
  showHitmarker(headshot,e.hp<=0);
  spawnDamageNumber(point,final,headshot,e.hp<=0,e);
  AudioSys.hit(headshot);
  /* impacto legível (v1.4.3): escudo da fase 2 absorvendo no
     corpo, headshot e corpo têm flash/faísca/anel próprios; a
     segunda faísca usa a cor de acento do inimigo. Reação do
     alvo segue flinch + knock abaixo (escudo absorve: flinch
     menor e pulso na bolha). */
  var shielded=e.boss&&(e.bossPhase||1)===2&&!headshot;
  if(shielded){e.flinchT=Math.min(e.flinchT,0.1);
    e.shieldFlashT=0.25;}
  spawnImpactFx(point,shielded?"shield":
    (headshot?"headshot":"enemy"),
    e.mats&&e.mats.accent?e.mats.accent.color.getHex():0);
  if(dir&&!e.boss&&e.type!=="brute")
    e.knock.addScaledVector(dir,
      e.type==="drone"?1.6:(e.type==="virusMini"?3.4:
        (e.type==="bomber"?1.7:(e.type==="ghost"?3.0:2.4))));
  if(e.hp<=0)killEnemy(e,headshot);
  else{
    /* transição de fase anunciada uma vez por faixa de vida */
    if(e.boss){
      var newPhase=bossPhaseTransition(e.bossPhase,e.hp,e.maxHp);
      if(newPhase)onBossPhaseChange(e,newPhase);
    }
    updateEnemyBar(e);if(e.boss)updateBossBar();
    if(headshot)checkAchievements();
  }
}
function updateEnemyBar(e){
  var pct=clamp(e.hp/e.maxHp,0,1);
  e.barPct=pct;
  e.barFg.scale.x=Math.max(0.001,pct);
  applyEnemyAccessibility(e);
}
function killEnemy(e,headshot){
  e.state="dying";e.deathT=0;
  if(e.tutorialTarget){
    /* alvo de treino (v1.4.0): cai com feedback, sem abate,
       combo, ponto, drop, divisão nem conquista */
    tutorialNote("target");
    AudioSys.kill(e.pos);
    spawnParticles(e.pos.x,e.pos.y+(e.eyeY||1)*0.7,e.pos.z,
      36,0xffd34d,4.6,0.7,5,1.6);
    spawnParticles(e.pos.x,e.pos.y+(e.eyeY||1)*0.7,e.pos.z,
      18,0x38e0ff,2.6,0.5,2.4,1.2);
    e.barGroup.visible=false;
    if(e.mats){e.mats.eye.color.setHex(0x330a12);
      e.mats.accent.color.setHex(0x2a2f3a);}
    feed("🎯 <b>Alvo de treino derrubado</b>");
    updateHUD();
    return;
  }
  kills++;
  notePressureKill(); /* ritmo recente da pressão (v1.4.1) */
  if(e.boss)runBossKills++; /* conquista de chefão (v1.2.7) */
  comboRegisterKill(comboState,CONFIG.combo.windowSeconds);
  if(runWeaponStats[damageSourceKind])
    runWeaponStats[damageSourceKind].kills++;
  triggerHitStop(e.boss?"boss":(e.type==="brute"?"brute":
    (headshot?"headshot":"")));
  abilityCharge=clamp(abilityCharge+(e.boss?60:8),0,100);
  if(e.marked&&typeof mission!=="undefined"&&mission&&mission.type==="marked"&&!mission.done){
    mission.progress++;
    feed("Alvo marcado eliminado <b>"+mission.progress+"/"+mission.target+"</b>");
    if(mission.progress>=mission.target)completeMission();
  }
  var label=(headshot?"HEADSHOT! ":"")+(e.elite?"ELITE · ":"")+
    e.def.name+" destruído";
  /* evento da onda (v1.2.8): elite vale o dobro, enxame vale
     menos por cabeça — o multiplicador é do spawn, não do abate */
  addScore(Math.round(e.def.score*(e.scoreMul||1))+(headshot?50:0),label);
  AudioSys.kill(e.pos);
  if(e.type==="brute"){AudioSys.explosion(e.pos);shake=Math.min(1,shake+0.45);
    showBanner("BRUTO 404 DESTRUÍDO","O TÉCNICO VENCEU ESSA",2000);}
  if(e.boss){
    recordReplayEvent("bosskill",e.def.name+" destruído");
    AudioSys.explosion(e.pos);AudioSys.missionDone();
    shake=Math.min(1,shake+0.7);vibrate([60,40,90],true);
    grenades+=2;abilityCharge=100;
    showBanner(e.def.name+" DESTRUÍDO","+2 GRANADAS · CAFÉ CHEIO · ★ ARMA RARA DROPADA",2800);
    feed("Chefão destruído <b>+2 granadas</b>");
    feed("★ O chefão dropou um <b>núcleo raro dourado</b> — pega pra turbinar tua arma!");
    if(typeof mission!=="undefined"&&mission&&mission.type==="boss")completeMission();
    updateBossBar();
  }
  var cy=e.pos.y+((e.type==="drone"||e.type==="dronemother")?0:e.eyeY*0.7);
  spawnParticles(e.pos.x,cy,e.pos.z,(e.boss||e.type==="brute")?110:42,0xffa53d,5.2,0.8,6,2);
  spawnParticles(e.pos.x,cy,e.pos.z,e.boss?50:18,0x94a3b8,4.2,1.0,9,2.5);
  spawnParticles(e.pos.x,cy,e.pos.z,30,0xff3355,3.6,0.9,3,1.4);
  spawnParticles(e.pos.x,cy,e.pos.z,22,0x9fd8ff,2.6,1.1,-0.5,1.8);
  e.barGroup.visible=false;
  /* olhos e acentos apagam: leitura clara de que morreu */
  if(e.mats){e.mats.eye.color.setHex(0x330a12);
    e.mats.accent.color.setHex(0x2a2f3a);}
  var roll=Math.random();
  var dropMul=(e.def.dropMul||1)*(e.dropMulWave||1);
  if(e.boss||e.type==="brute"){spawnPickup("pamonha",e.pos.x,e.pos.z);spawnPickup("coffee",e.pos.x+1.4,e.pos.z);}
  /* arma rara (v1.2.9): só chefão dropa, em qualquer modo —
     na sobrevivência é a fonte de poder sem loja */
  if(e.boss){spawnPickup("rare",e.pos.x-1.4,e.pos.z);AudioSys.piece(e.pos);}
  else if(roll<0.16*dropMul)spawnPickup("pamonha",e.pos.x,e.pos.z);
  else if(roll<0.32*dropMul)spawnPickup("coffee",e.pos.x,e.pos.z);
  /* vírus adulto se divide ao morrer (v1.1.3); mini não */
  if(e.type==="virus")splitVirus(e);
  /* explosivo morto acende o pavio (v1.2.8): detona depois do
     aviso, nunca na hora — quem matou na chave tem tempo de sair.
     Se o pavio de proximidade já estava aceso, o prazo menor vale */
  if(e.type==="bomber"&&!e.detonated){
    var deathFuse=CONFIG.enemies.bomber.deathFuseSeconds;
    var fuseLeft=e.fuseT>=0?e.fuseT:deathFuse;
    e.detonateAt=gameTime+Math.min(deathFuse,fuseLeft);
    e.fuseT=-1;e.beepT=0;e.cloaked=false;
    if(gameTime-lastBomberFeedAt>4){
      lastBomberFeedAt=gameTime;
      feed("💣 <b>Bug explosivo vai detonar</b> — sai do raio!");
    }
  }
  if(e.type==="ghost"){e.cloaked=false;
    if(e.cloakMats)for(var ci2=0;ci2<e.cloakMats.length;ci2++)
      e.cloakMats[ci2].opacity=CONFIG.enemies.ghost.visibleOpacity;}
  updateHUD();
  checkAchievements(); /* abates/combo/chefão/headshot (v1.2.7) */
}
function removeEnemy(e){
  /* item 14 (v1.1.8): sai da lista e volta pro pool do tipo —
     sem scene.remove nem dispose; grupo, barra e materiais ficam
     escondidos na cena pro próximo spawn daquele tipo. Remover
     duas vezes é no-op. */
  var i=enemies.indexOf(e);if(i>=0)enemies.splice(i,1);
  releaseEnemy(e);
}
/* Dano visual por estágio (pacote visual 2, v1.4.4): corpo e
   carapaça escurecem (queimado/rachado) conforme a vida cai,
   sem depender só da barra. Só escreve cor quando o estágio
   muda; acento de elite/chefão e olho de fase não são tocados
   (são sinais próprios), e o reset visual restaura a base. */
var dmgColorScratch=null;
function applyEnemyDamageStage(e){
  var stage=enemyDamageStage(e.hp,e.maxHp);
  if(stage===(e.dmgStage||0))return stage;
  e.dmgStage=stage;
  if(!dmgColorScratch)dmgColorScratch=new THREE.Color();
  var dv=enemyDamageVisualFor(stage),keep=1-dv.darken;
  if(e.mats&&e.baseColors){
    e.mats.body.color.setHex(e.baseColors.body)
      .multiplyScalar(keep);
    e.mats.shell.color.setHex(e.baseColors.shell)
      .multiplyScalar(keep);
    if(!e.elite&&!e.boss)
      e.mats.accent.color.setHex(e.baseColors.accent)
        .multiplyScalar(1-dv.darken*0.7);
  }
  return stage;
}
function animateEnemy(e,dt,moving){
  /* fase 3 do chefão anima mais rápido (fúria legível sem HUD);
     fase 2 um pouco mais rápida que a 1 (v1.4.4) */
  var phaseVis=e.boss?bossPhaseVisualFor(e.bossPhase||1,
    settings.colorblind):null;
  e.animT+=dt*(moving?1:0.35)*(phaseVis?phaseVis.animMul:1);
  var dmgStage=applyEnemyDamageStage(e);
  var dmgVis=enemyDamageVisualFor(dmgStage);
  if(e.revealPulseT>0)e.revealPulseT-=dt;
  if(e.flinchT>0)e.flinchT-=dt;
  if(e.shootAnim>0)e.shootAnim=Math.max(0,e.shootAnim-dt*3.2);
  if(e.markSprite){
    var mp=1+Math.sin(e.animT*6)*0.22;
    e.markSprite.scale.set(1.15*mp,1.15*mp,1);
  }
  /* escudo da fase 2 (v1.2.9): pulsa e gira devagar; absorver
     tiro dá um pulso extra curto (v1.4.3). v1.4.4: lia `t`
     antes da atribuição local (undefined -> escala NaN e a
     bolha sumia); agora usa e.animT e pulsa a opacidade */
  if(e.shieldFlashT>0)e.shieldFlashT-=dt;
  if(e.shieldMesh&&e.shieldMesh.visible){
    var sp=1+Math.sin(e.animT*4.2)*0.045+
      (e.shieldFlashT>0?e.shieldFlashT*0.35:0);
    e.shieldMesh.scale.set(sp,sp,sp);
    e.shieldMesh.rotation.y+=dt*0.9;
    e.shieldMesh.rotation.x+=dt*0.35;
    if(e.shieldMesh.material&&phaseVis&&
       e.shieldMesh.material.color.getHex()!==phaseVis.shield)
      e.shieldMesh.material.color.setHex(phaseVis.shield);
    if(e.shieldMesh.material)
      e.shieldMesh.material.opacity=0.16+
        Math.sin(e.animT*5.1)*0.035+
        (e.shieldFlashT>0?e.shieldFlashT*0.9:0);
  }
  var flinch=e.flinchT>0?Math.sin(e.flinchT/0.22*Math.PI):0;
  var t=e.animT;
  var camDx=e.pos.x-camera.position.x,camDz=e.pos.z-camera.position.z;
  var simpleVisual=e.state==="active"&&
    lodLevelForDistance(Math.sqrt(camDx*camDx+camDz*camDz),
      typeof qualityLevel!=="undefined"?qualityLevel:"high",
      e.boss)>=2;
  if(simpleVisual){
    /* Gameplay continua em resolução normal; apenas a pose distante é simplificada. */
    e.group.position.y=e.pos.y;
    e.group.rotation.z=flinch*0.08*e.strafeDir;
    e.group.rotation.x=0;
  }else if(e.type==="bug"||e.type==="megabug"||e.type==="ghost"){
    e.group.position.y=e.pos.y+Math.abs(Math.sin(t*9))*0.07;
    e.group.rotation.z=flinch*0.16*e.strafeDir;
    e.group.rotation.x=-flinch*0.1;
    for(var li=0;li<e.legs.length;li++){
      var l=e.legs[li];
      l.hip.rotation.y=Math.sin(t*11+l.phase)*0.5;
      l.hip.rotation.z=Math.cos(t*11+l.phase)*0.16;
    }
    if(e.headG)e.headG.rotation.y=Math.sin(t*2.2)*0.2;
  }else if(e.type==="virus"||e.type==="virusMini"||e.type==="bomber"){
    e.group.position.y=e.pos.y+Math.abs(Math.sin(t*8.5))*0.06;
    e.group.rotation.z=flinch*0.18*e.strafeDir;
    e.group.rotation.x=-flinch*0.12;
    if(e.bodyG){
      /* respiração/pulso do corpo e balanço do núcleo */
      var vp=1+Math.sin(t*6)*0.045+(e.attackAnim>0?0.09:0);
      e.bodyG.scale.set(vp,1-(vp-1)*0.7,vp);
      e.bodyG.rotation.y=Math.sin(t*2.4)*0.14;
    }
    for(var li4=0;li4<e.legs.length;li4++){
      var vl=e.legs[li4];
      vl.hip.rotation.y=Math.sin(t*12.5+vl.phase)*0.55;
      vl.hip.rotation.z=Math.cos(t*12.5+vl.phase)*0.16;
    }
    if(e.coreMesh){
      /* pavio do explosivo: núcleo pulsa forte e rápido */
      var cp=e.fuseT>=0?1.3+Math.sin(t*26)*0.35
        :1+Math.sin(t*7)*0.18+((e.aiming||e.attackAnim>0.4)?0.14:0);
      e.coreMesh.scale.set(cp,cp,cp);
    }
    if(e.fuseSpark)e.fuseSpark.scale.setScalar(
      e.fuseT>=0?1.7+Math.sin(t*34)*0.9:1);
  }else if(e.type==="drone"||e.type==="dronemother"){
    /* inclina o corpo ao mirar e recua ao atirar (v1.4.4) */
    e.group.position.y=e.pos.y+Math.sin(t*2.6)*0.16;
    e.group.rotation.z=clamp(-e.strafeDir*(e.aiming?0.26:0.16),
      -0.36,0.36)+flinch*0.3*e.strafeDir;
    e.group.rotation.x=clamp((e.aiming?0.24:0.04)+
      e.shootAnim*0.34,-0.1,0.55);
    var rotorSpeed=e.aiming?62:46;
    for(var ri=0;ri<e.rotors.length;ri++)
      e.rotors[ri].rotation.y+=dt*(ri%2?rotorSpeed:-rotorSpeed);
  }else{
    var swing=moving?Math.sin(t*6.4)*0.62:Math.sin(t*1.6)*0.05;
    for(var li2=0;li2<e.legs.length;li2++){
      var lg=e.legs[li2];
      lg.hip.rotation.x=lg.side>0?swing:-swing;
      lg.knee.rotation.x=Math.max(0,(lg.side>0?-swing:swing))*0.9+0.06;
    }
    for(var ai2=0;ai2<e.arms.length;ai2++){
      var a=e.arms[ai2];
      var atk=e.attackAnim>0?Math.sin((1-e.attackAnim)*Math.PI)*-1.9:0;
      var aim=e.aiming?-1.35:0;
      a.shoulder.rotation.x=(a.side>0?-swing:swing)*0.8+atk+aim-0.12-flinch*0.5;
      a.elbow.rotation.x=-0.35-Math.abs(swing)*0.4+(e.attackAnim>0?-0.5:0)
        +(e.aiming?0.25:0)+e.shootAnim*0.4;
    }
    e.group.rotation.z=flinch*0.09*e.strafeDir;
    e.group.position.y=e.pos.y+(moving?Math.abs(Math.sin(t*6.4))*0.09:Math.sin(t*1.8)*0.02);
    /* pisada do bruto (v1.4.4): poeira a cada passo, onda no
       chão só no ataque (updateEnemies) pra não poluir */
    if((e.type==="brute"||e.type==="brutesupreme")&&moving&&
       e.state==="active"){
      var stepPhase=Math.floor(t*6.4/Math.PI);
      if(stepPhase!==e.stompStep){
        e.stompStep=stepPhase;
        if(qualityLevel!=="low")
          spawnParticles(e.pos.x,e.pos.y+0.12,e.pos.z,5,
            0x94a3b8,1.5,0.55,2.5,0.7);
      }
    }
    /* atirador carregando (v1.4.4): inclina pro tiro conforme
       a mira enche; o laser já telegrafa, o corpo confirma */
    if(e.type==="sniper"&&e.aiming&&e.aimT>0){
      var charge=clamp(e.aimT/CONFIG.enemies.sniper.aimSeconds,0,1);
      e.group.rotation.x=charge*0.09;
      if(charge>0.45&&qualityLevel!=="low"&&
         Math.random()<chanceRate(9,dt))
        spawnParticles(e.pos.x,e.pos.y+(e.eyeY||2)*0.85,e.pos.z,
          1,0xffb52e,0.5,0.3,-0.5,0.4);
    }else if(e.type==="sniper")e.group.rotation.x=0;
    if(e.headG){e.headG.rotation.y=Math.sin(t*1.3)*0.12+flinch*0.5*e.strafeDir;
      e.headG.rotation.x=-flinch*0.35;
      e.headG.rotation.z=Math.sin(t*7.3)>0.96?0.24:0;} /* tique de robô quebrado */
    if(e.coreMesh){var pulse=1+Math.sin(t*5)*0.16;e.coreMesh.scale.set(pulse,pulse,1);}
  }
  /* estado visual: alerta/ataque/dano sem poluir a tela.
     v1.4.4: luz de estado falha no estágio 2+, olho pisca no
     3, invisível pulsa ao revelar e atirador "carrega" no olho */
  var hpPct=e.maxHp?clamp(e.hp/e.maxHp,0,1):1;
  var alert=e.aiming||e.telegraphT>0||e.attackAnim>0.4||e.fuseT>=0;
  var eyeScale=(alert?1.32:1)*(hpPct<0.3?1+Math.sin(t*11)*0.22:1);
  if(e.type==="sniper"&&e.aiming&&e.aimT>0)
    eyeScale*=1+clamp(e.aimT/CONFIG.enemies.sniper.aimSeconds,0,1)*0.9;
  var revealP=e.revealPulseT>0?
    Math.sin(clamp(1-e.revealPulseT/0.35,0,1)*Math.PI):0;
  if(revealP>0&&!reducedMotion)eyeScale*=1+revealP*0.9;
  if(dmgVis.flicker&&Math.sin(t*23)>0.86)eyeScale*=0.45;
  if(e.eyeMeshes)for(var em=0;em<e.eyeMeshes.length;em++)
    e.eyeMeshes[em].scale.setScalar(eyeScale);
  if(e.blinkMeshes)for(var bm=0;bm<e.blinkMeshes.length;bm++){
    var blinkScale=Math.sin(t*6+bm*1.7)>0.55?1.45:0.75;
    if(dmgVis.flicker)
      blinkScale=Math.sin(t*27+bm*7.3)>0.25?1.35:0.3;
    if(revealP>0&&!reducedMotion)blinkScale*=1+revealP*1.1;
    e.blinkMeshes[bm].scale.setScalar(blinkScale);
  }
  if(e.navLights)for(var nm=0;nm<e.navLights.length;nm++)
    e.navLights[nm].scale.setScalar(Math.sin(t*7+(nm?Math.PI:0))>0?1.5:0.6);
  if(e.coreRing){var cr=1+Math.sin(t*5)*0.1+(alert?0.16:0);
    e.coreRing.scale.set(cr,cr,1);e.coreRing.rotation.z+=dt*1.4;}
  if(e.eyeRing){var er=alert?1.22+Math.sin(t*14)*0.06:1;
    e.eyeRing.scale.set(er,er,1);}
  if(e.halo)e.halo.rotation.z+=dt*0.7;
  if(e.stinger)e.stinger.rotation.x=-1.3+
    (e.attackAnim>0?Math.sin((1-e.attackAnim)*Math.PI)*-0.55:Math.sin(t*3.2)*0.08);
  if(e.detailGroup)e.detailGroup.visible=
    !simpleVisual&&!e.cloaked&&
    typeof qualityLevel!=="undefined"&&qualityLevel!=="low";
  /* faísca de dano por estágio + fumaça no final (v1.4.4);
     qualidade baixa corta os dois antes do resto */
  var fxScale=enemyDamageFxScale(
    typeof qualityLevel!=="undefined"?qualityLevel:"high");
  if(e.state==="active"&&!simpleVisual&&dmgVis.sparkRate>0&&
     Math.random()<chanceRate(dmgVis.sparkRate*fxScale+
       (hpPct<0.28?CONFIG.timing.chance.injuredSparkRate:0),dt))
    spawnParticles(e.pos.x,e.pos.y+(e.eyeY||1)*0.75,e.pos.z,2,
      0xffa53d,1.4,0.4,3,0.7);
  e.smokeT-=dt;
  if(e.state==="active"&&!simpleVisual&&e.smokeT<=0&&
     (dmgVis.smoke||(phaseVis&&phaseVis.smoke))){
    e.smokeT=CONFIG.visual2.damage.smokeEverySeconds/
      Math.max(0.35,fxScale);
    spawnSmokePuff(e.pos.x,e.pos.y+(e.eyeY||1)*0.85,e.pos.z,
      e.boss?1.15:0.62,e.boss?1.25:0.95,dmgStage>=3);
    if(phaseVis&&phaseVis.smoke)
      spawnParticles(e.pos.x,e.pos.y+(e.eyeY||1)*0.8,e.pos.z,2,
        phaseVis.orbitColor,1.2,0.5,-1,1.4);
  }
  /* órbita da fase 2 (v1.4.4): partículas azuis circulando o
     escudo — mesmo Points de sempre, zero draw novo */
  if(e.boss&&phaseVis&&phaseVis.orbitPerFrame>0&&
     e.state==="active"&&!simpleVisual){
    var orbitN=qualityLevel==="low"?1:phaseVis.orbitPerFrame;
    var orbitR=(e.def.radius||1.3)*1.55;
    var orbitY=e.pos.y+(e.eyeY||1.6)*0.78;
    for(var oi=0;oi<orbitN;oi++){
      var oa=gameTime*2.5+oi*Math.PI+(e.animT||0)*0.3;
      spawnParticles(e.pos.x+Math.cos(oa)*orbitR,
        orbitY+Math.sin(gameTime*3.1+oi*2.1)*0.35,
        e.pos.z+Math.sin(oa)*orbitR,1,phaseVis.orbitColor,
        0.12,0.42,0,0.12);
    }
  }
  if(e.barGhost&&e.barGroup.visible){
    if(e.barGhostPct>e.barPct)
      e.barGhostPct=Math.max(e.barPct,e.barGhostPct-dt*0.45);
    else e.barGhostPct=e.barPct;
    e.barGhost.scale.x=Math.max(0.001,e.barGhostPct);
  }
  /* flashMats nasce no builder; o reserva só aloca uma vez */
  var flashMats=e.flashMats||(e.flashMats=[e.mats.body]);
  if(e.telegraphT>0){
    var tp=0.9+Math.sin(t*26)*0.7;
    for(var fm=0;fm<flashMats.length;fm++){
      flashMats[fm].emissive.setHex(0xffaa00);
      flashMats[fm].emissiveIntensity=tp;}
  }else if(e.fuseT>=0){
    /* pavio aceso: corpo piscando laranja no ritmo dos bips */
    var fp=0.8+Math.sin(t*30)*0.7;
    for(var fm4=0;fm4<flashMats.length;fm4++){
      flashMats[fm4].emissive.setHex(0xff6b1a);
      flashMats[fm4].emissiveIntensity=fp;}
  }else if(e.flashT>0){
    e.flashT-=dt;
    for(var fm2=0;fm2<flashMats.length;fm2++){
      flashMats[fm2].emissive.setHex(0xff6644);
      flashMats[fm2].emissiveIntensity=1.6;}
  }else if(phaseVis&&phaseVis.heat){
    /* material quente da fase 3 (v1.4.4): pulsa laranja sem
       depender da barra; daltônico usa o laranja Okabe–Ito */
    var heatI=0.5+Math.sin(t*7.5)*0.28;
    for(var fm5=0;fm5<flashMats.length;fm5++){
      flashMats[fm5].emissive.setHex(phaseVis.heat);
      flashMats[fm5].emissiveIntensity=heatI;}
  }else if(revealP>0){
    for(var fm6=0;fm6<flashMats.length;fm6++){
      flashMats[fm6].emissive.setHex(0x7c3aed);
      flashMats[fm6].emissiveIntensity=
        revealP*(reducedMotion?0.35:0.8);}
  }else if(dmgVis.crackIntensity>0){
    /* rachadura quente do dano acumulado (v1.4.4) */
    var crackI=dmgVis.crackIntensity*
      (0.8+Math.sin(t*9.3)*0.2);
    for(var fm7=0;fm7<flashMats.length;fm7++){
      flashMats[fm7].emissive.setHex(dmgVis.crackEmissive);
      flashMats[fm7].emissiveIntensity=crackI;}
  }else{
    for(var fm3=0;fm3<flashMats.length;fm3++){
      flashMats[fm3].emissive.setHex(0x000000);
      flashMats[fm3].emissiveIntensity=0;}
  }
  if(e.barGroup.visible)e.barGroup.lookAt(camera.position.x,
    e.group.position.y+e.barY*e.group.scale.y/cameraScaleFix(e),camera.position.z);
}
function cameraScaleFix(e){return 1;}
function enemyShootAt(e,targetCore,spreadMul,speedMul,dmgMul,
    targetPos){
  e.shootAnim=1;e.aiming=true;
  fireEnemyOrb(e,spreadMul,speedMul,dmgMul,targetCore,targetPos);
}
function bossAbility(e,dist,toPlayer){
  var kind=e.bossKind;
  /* fases (v1.2.9): mais orbes/invocações e telegrafo mais
     curto conforme a fase; dano das habilidades não muda */
  var fp=bossPhaseParams(e.bossPhase||1);
  if(kind==="megabug"){
    if(dist>6&&Math.random()<0.62){
      e.telegraphT=0.55*fp.telegraphMul;e.chargeDir.copy(toPlayer);
      AudioSys.bossRoar(e.pos);feed("⚠ <b>MEGA BUG</b> vai investir!");
    }else{
      for(var i=0;i<3+fp.orbBonus;i++)enemyShootAt(e,false,2.2,1.05,0.9);
      feed("MEGA BUG cuspiu <b>ácido de bug</b>");
    }
  }else if(kind==="ceobot"){
    if(dist<6.5){
      e.attackAnim=1;AudioSys.explosion(e.pos);shake=Math.min(1,shake+0.55);
      spawnParticles(e.pos.x,0.4,e.pos.z,70,0xffa53d,7,0.8,5,1);
      spawnParticles(e.pos.x,0.3,e.pos.z,40,0x94a3b8,5,1.0,7,1.5);
      if(dist<7&&player.pos.y<0.6)damagePlayer(20,e.pos,e.type);
      if(coopP2Alive()&&coopP2.pos.y<0.6&&
         dist2D(e.pos.x,e.pos.z,coopP2.pos.x,coopP2.pos.z)<7)
        damageCoopP2(20,e.pos,e.type);
      feed("ROBÔ CEO bateu no chão: <b>onda de choque!</b>");
    }else{
      for(var j=0;j<5+fp.orbBonus;j++)enemyShootAt(e,false,2.6,1.1,0.75);
      feed("ROBÔ CEO disparou uma <b>rajada</b>");
    }
  }else if(kind==="dronemother"){
    var aliveCount=0;
    for(var ai=0;ai<enemies.length;ai++)
      if(enemies[ai].state!=="dying")aliveCount++;
    var summonCount=2+fp.summonBonus;
    if(aliveCount+summonCount<=10&&Math.random()<0.55){
      for(var sd=0;sd<summonCount;sd++)spawnEnemy("drone");
      feed("DRONE MÃE soltou <b>drones filhos</b>");
      AudioSys.bossRoar(e.pos);
    }else{
      for(var k=0;k<6+fp.orbBonus;k++)enemyShootAt(e,false,3.0,1.05,0.7);
      feed("DRONE MÃE lançou uma <b>salva de orbes</b>");
    }
  }else if(kind==="brutesupreme"){
    var roll=Math.random();
    if(dist>7&&roll<0.45){
      e.telegraphT=0.6*fp.telegraphMul;e.chargeDir.copy(toPlayer);
      AudioSys.bossRoar(e.pos);feed("⚠ <b>BRUTO SUPREMO</b> vai investir!");
    }else if(dist<7){
      e.attackAnim=1;AudioSys.explosion(e.pos);shake=Math.min(1,shake+0.7);
      spawnParticles(e.pos.x,0.4,e.pos.z,90,0xff5533,8,0.9,5,1.2);
      if(dist<8&&player.pos.y<0.6)damagePlayer(26,e.pos,e.type);
      if(coopP2Alive()&&coopP2.pos.y<0.6&&
         dist2D(e.pos.x,e.pos.z,coopP2.pos.x,coopP2.pos.z)<8)
        damageCoopP2(26,e.pos,e.type);
      feed("BRUTO SUPREMO: <b>impacto sísmico!</b>");
    }else{
      for(var m=0;m<4+fp.orbBonus;m++)enemyShootAt(e,false,2.4,1.15,0.9);
    }
  }
}
var enemyGrid=new Map(),enemyGridTimer=0;
function clearCellArray(cell){cell.length=0;}
function rebuildEnemyGrid(){
  /* item 8 (v1.1.2): as células (arrays) são reaproveitadas entre
     reconstruções — só esvaziam; chave numérica, sem string */
  enemyGrid.forEach(clearCellArray);
  for(var i=0;i<enemies.length;i++){
    var e=enemies[i];
    if(e.state!=="active")continue;
    var key=gridCellKey(Math.floor(e.pos.x/ENEMY_GRID_CELL),
      Math.floor(e.pos.z/ENEMY_GRID_CELL));
    var cell=enemyGrid.get(key);
    if(!cell){cell=[];enemyGrid.set(key,cell);}
    cell.push(e);
  }
}
/* vizinhos num rascunho reutilizável: updateEnemies consome na
   hora, sem guardar — nada de array novo por inimigo por frame */
var enemyNeighborScratch=[];
function nearbyEnemies(e){
  var cx=Math.floor(e.pos.x/ENEMY_GRID_CELL),cz=Math.floor(e.pos.z/ENEMY_GRID_CELL);
  var out=enemyNeighborScratch;out.length=0;
  for(var gx=cx-1;gx<=cx+1;gx++)for(var gz=cz-1;gz<=cz+1;gz++){
    var cell=enemyGrid.get(gridCellKey(gx,gz));
    /* cell[i].active é a flag do pool: entidade já devolvida (a
       grade só reconstrói a cada 0,08s) não empurra mais ninguém */
    if(cell)for(var i=0;i<cell.length;i++)
      if(cell[i]!==e&&cell[i].active)out.push(cell[i]);
  }
  return out;
}
/* Inimigos novos em jogo (v1.2.8, item 43): camuflagem do
   invisível, escolha de cobertura do atirador e detonação do
   explosivo. Decisões puras ficam na seção 10. */
function applyGhostCloak(e,dt){
  var target=ghostOpacityTarget(e.cloaked);
  var rate=dt*5.5;
  e.cloakOpacity+=clamp(target-e.cloakOpacity,-rate,rate);
  if(e.cloakMats)for(var i=0;i<e.cloakMats.length;i++)
    e.cloakMats[i].opacity=e.cloakOpacity;
  /* camuflado não mostra barra nem marcador de missão (nem
     aparece no radar, seção 19) */
  if(e.barGroup)e.barGroup.visible=!e.boss&&!e.cloaked;
  if(e.markSprite)e.markSprite.visible=!!e.marked&&!e.cloaked;
}
function pickSniperCover(e){
  var cps=coverPoints[currentMap],best=null,bs=1e9;
  for(var i=0;i<cps.length;i++){
    var cp=cps[i];
    var dPlayer=dist2D(cp.x,cp.z,player.pos.x,player.pos.z);
    var dSelf=dist2D(cp.x,cp.z,e.pos.x,e.pos.z);
    var score=Math.abs(dPlayer-CONFIG.enemies.sniper.desiredDist)*1.4+
      (dSelf<4?9:0)+Math.random()*3;
    if(score<bs){bs=score;best=cp;}
  }
  e.coverTarget=best;
  return best;
}
function bomberBeepStep(e,dt,remain){
  e.beepT-=dt;
  if(e.beepT<=0){
    e.beepT=clamp(remain*0.45,0.09,0.32);
    AudioSys.bomberBeep(remain<0.3,e.pos);
    /* pavio queimando (v1.4.4): brasa + fumacinha no bip */
    if(qualityLevel!=="low"){
      spawnParticles(e.pos.x,e.pos.y+2.25,e.pos.z,3,
        0xffa53d,1.1,0.35,2,1.2);
      if(remain<0.45)
        spawnSmokePuff(e.pos.x,e.pos.y+2.3,e.pos.z,0.4,0.6,true);
    }
  }
  if(e.fuseSpark)e.fuseSpark.scale.setScalar(
    1.7+Math.sin(gameTime*34)*0.9);
  if(e.coreMesh){
    var cp=1.3+Math.sin(gameTime*26)*0.35;
    e.coreMesh.scale.set(cp,cp,cp);
  }
}
/* detonação do explosivo: por pavio de proximidade (suicídio, sem
   pontos/combo pro jogador) ou pelo pavio da morte (killEnemy já
   contou o abate). Dano em área justo pelas funções puras da
   seção 10; outros inimigos tomam fogo amigo e podem encadear
   (explosivo morto pela explosão acende o próprio pavio). */
function bomberDetonate(e){
  if(!e||e.detonated)return false;
  e.detonated=true;e.fuseT=-1;e.detonateAt=0;
  var bc=CONFIG.enemies.bomber;
  var cy=e.pos.y+0.9;
  AudioSys.explosion(e.pos);
  spawnParticles(e.pos.x,cy,e.pos.z,60,0xff6b1a,7,0.8,4,2);
  spawnParticles(e.pos.x,cy,e.pos.z,36,0xff3355,5,0.9,3,1.6);
  spawnParticles(e.pos.x,cy,e.pos.z,24,0x94a3b8,3.2,1.4,-1,2.2);
  spawnParticles(e.pos.x,cy,e.pos.z,20,0xffe9a8,9,0.45,2,1);
  muzzleLight.position.set(e.pos.x,cy,e.pos.z);
  muzzleLight.intensity=90;
  var dPlayer=dist2D(e.pos.x,e.pos.z,player.pos.x,player.pos.z);
  shake=Math.min(1,shake+clamp(1.1-dPlayer/22,0,0.75)*
    (reducedMotion?0.35:1));
  if(dPlayer<bc.radius+3)vibrate(55,true);
  if(e.state!=="dying"){
    e.state="dying";e.deathT=0;e.barGroup.visible=false;
    if(e.mats){e.mats.eye.color.setHex(0x330a12);
      e.mats.accent.color.setHex(0x2a2f3a);}
  }
  damageSourceKind="bomber";
  for(var ei=0;ei<enemies.length;ei++){
    var o=enemies[ei];
    if(o===e||o.state==="dying")continue;
    var od=dist2D(o.pos.x,o.pos.z,e.pos.x,e.pos.z);
    var odmg=bomberEnemyDamage(od);
    if(odmg<=0)continue;
    var ocy=o.pos.y+((o.type==="drone"||o.type==="dronemother")?0:
      (o.eyeY||1)*0.6);
    explodeDirV.set(o.pos.x-e.pos.x,0.25,o.pos.z-e.pos.z).normalize();
    damageEnemy(o,odmg,"body",
      explodePointV.set(o.pos.x,ocy,o.pos.z),explodeDirV,false);
    o.knock.addScaledVector(explodeDirV,5);
  }
  for(var bi=0;bi<barrels.length;bi++){
    var b=barrels[bi];
    if(b.exploded||b.map!==currentMap)continue;
    if(dist2D(b.x,b.z,e.pos.x,e.pos.z)<bc.radius+0.6){
      var tokenB=runToken;
      (function(bb){setTimeout(function(){
        if(tokenB===runToken&&mode==="playing"&&!bb.exploded)
          explodeBarrel(bb);},110);})(b);
    }
  }
  for(var gi=0;gi<glassPanes.length;gi++){
    var gp=glassPanes[gi];
    if(!gp.broken&&gp.map===currentMap&&
       dist2D(gp.x,gp.z,e.pos.x,e.pos.z)<bc.radius)
      breakGlass(gp,e.pos);
  }
  if(mode==="playing"){
    var pdmg=bomberPlayerDamage(dPlayer,player.pos.y);
    if(pdmg>0)damagePlayer(pdmg,e.pos,"bomber");
    if(coopP2Alive()){
      var cdmg=bomberPlayerDamage(
        dist2D(e.pos.x,e.pos.z,coopP2.pos.x,coopP2.pos.z),
        coopP2.pos.y);
      if(cdmg>0)damageCoopP2(cdmg,e.pos,"bomber");
    }
    if(typeof mission!=="undefined"&&mission&&
       mission.type==="protect"&&!mission.done&&!mission.failed){
      var pp=protectPos[currentMap];
      if(dist2D(pp.x,pp.z,e.pos.x,e.pos.z)<bc.radius)
        damageCore(30,e.pos);
    }
  }
  updateHUD();
  return true;
}
function updateEnemies(dt){
  enemyGridTimer-=dt;
  if(enemyGridTimer<=0){enemyGridTimer=0.08;rebuildEnemyGrid();}
  var camFwd=hotV0.set(0,0,-1).applyQuaternion(camera.quaternion);
  for(var i=enemies.length-1;i>=0;i--){
    var e=enemies[i];
    /* oclusão por zonas (v1.3.3): inimigo de outro mapa nem
       renderiza nem atualiza (morrendo continua pra sair da
       lista e fechar a onda) */
    if(mode==="playing"&&e.state!=="dying"&&e.map!==currentMap){
      e.group.visible=false;continue;
    }
    if(e.state==="spawning"){
      e.spawnT+=dt;
      var targetScale=e.scaleF||1;
      var s=clamp(e.spawnT/0.55,0,1);
      var ease=1-Math.pow(1-s,3);
      e.group.scale.setScalar(Math.max(0.01,targetScale*ease));
      e.group.rotation.y+=dt*7*(1-s);
      if(s>=1){e.state="active";e.group.scale.setScalar(targetScale);}
      animateEnemy(e,dt,false);
      continue;
    }
    if(e.state==="dying"){
      e.deathT+=dt;
      if(e.type==="drone"||e.type==="dronemother"){
        e.pos.y=Math.max(0.4,e.pos.y-dt*4.5);
        e.group.rotation.z+=dt*7;e.group.rotation.x+=dt*4;
        if(rollPerFrame(CONFIG.timing.chance.dyingDroneFx,dt))spawnParticles(e.pos.x,e.pos.y,e.pos.z,4,0xffa53d,2.4,0.6,4,1);
      }else{
        e.group.rotation.x=-Math.min(1,e.deathT*2.6)*Math.PI/2.15;
        e.group.position.y=e.pos.y+Math.sin(Math.min(1,e.deathT*2.6)*Math.PI)*0.35;
      }
      if(e.rotors)for(var ri2=0;ri2<e.rotors.length;ri2++)
        e.rotors[ri2].rotation.y+=dt*Math.max(0,26-e.deathT*18)*(ri2%2?1:-1);
      if(e.legs&&(e.type==="bug"||e.type==="megabug"||e.type==="ghost"||
         e.type==="virus"||e.type==="virusMini"||e.type==="bomber"))
        for(var li3=0;li3<e.legs.length;li3++){
          var dl=e.legs[li3];
          dl.hip.rotation.y=Math.sin(e.deathT*19+dl.phase)*
            Math.max(0,0.7-e.deathT*0.45);}
      if(e.deathT>0.4&&e.deathT<0.55&&!e.explodedFx){
        e.explodedFx=true;
        spawnParticles(e.pos.x,e.pos.y+0.8,e.pos.z,e.boss?80:30,0xffa53d,5,0.8,6,2);
        AudioSys.explosion(e.pos);
      }
      /* pavio da morte do explosivo (v1.2.8): bips acelerando e
         acento piscando até detonar, ainda com o corpo visível */
      if(e.type==="bomber"&&e.detonateAt>0&&!e.detonated){
        var remainB=e.detonateAt-gameTime;
        if(remainB<=0)bomberDetonate(e);
        else{
          bomberBeepStep(e,dt,remainB);
          e.mats.accent.color.setHex(
            Math.sin(gameTime*30)>0?0xffe066:0xff6b1a);
        }
      }
      if(e.deathT>0.55&&rollPerFrame(CONFIG.timing.chance.dyingSmokeFx,dt))
        spawnParticles(e.pos.x,e.pos.y+0.7,e.pos.z,3,0x64748b,1.1,1.2,-1.2,1.6);
      if(e.deathT>1.15){
        e.group.position.y-=dt*1.4;
        if(e.deathT>1.7)removeEnemy(e);
      }
      continue;
    }
    if(e.tutorialTarget){
      /* alvo de treino (v1.4.0): parado, olhando pro jogador,
         só animação/flash/barra — nunca ataca nem persegue */
      e.group.rotation.y=Math.atan2(player.pos.x-e.pos.x,
        player.pos.z-e.pos.z);
      if(e.knock.lengthSq()>0.001){
        e.pos.addScaledVector(e.knock,dt);
        e.knock.multiplyScalar(
          decayFactor(CONFIG.timing.smooth.knockDecay,dt));
        collideCircle(e.pos,e.def.radius,0);
      }
      e.group.position.x=e.pos.x;e.group.position.z=e.pos.z;
      e.group.position.y=e.pos.y;
      e.group.visible=true;e.occluded=false;
      applyEnemyLod(e,dist2D(e.pos.x,e.pos.z,
        player.pos.x,player.pos.z));
      animateEnemy(e,dt,false);
      continue;
    }
    /* ----- ativo ----- */
    e.attackCd-=dt;e.shootCd-=dt;e.dodgeCd-=dt;e.stateTimer-=dt;e.losT-=dt;
    if(e.attackAnim>0)e.attackAnim=Math.max(0,e.attackAnim-dt*2.6);
    var coreTarget=(e.role==="core"&&typeof mission!=="undefined"&&mission&&
      mission.type==="protect"&&!mission.failed);
    /* coop local (v1.5.2): parte dos inimigos persegue o P2.
       tx/tz e distPlayer/toPlayer passam a ser do ALVO (núcleo,
       P2 ou P1) — papéis, cerco, pavio e corpo a corpo leem
       daqui sem caminho paralelo. P2 caído devolve o alvo pro
       P1 na hora. Oclusão/LOD/esquiva continuam medidos da
       câmera do P1 (distCam), porque quem renderiza é ele. */
    var coopTarget=(!coreTarget&&e.coopTarget===2&&
      typeof coopP2Alive==="function"&&coopP2Alive());
    var tx=coreTarget?protectPos[currentMap].x
      :(coopTarget?coopP2.pos.x:player.pos.x);
    var tz=coreTarget?protectPos[currentMap].z
      :(coopTarget?coopP2.pos.z:player.pos.z);
    var ty=coreTarget?0:(coopTarget?coopP2.pos.y:player.pos.y);
    var toT=tmpV.set(tx-e.pos.x,0,tz-e.pos.z);
    var dist=toT.length();toT.normalize();
    var toPlayer=hotV1.set(tx-e.pos.x,0,tz-e.pos.z);
    var distPlayer=toPlayer.length();toPlayer.normalize();
    var distCam=dist2D(e.pos.x,e.pos.z,player.pos.x,player.pos.z);
    e.group.rotation.y=Math.atan2(toT.x,toT.z);
    /* oclusão atrás de parede grossa (v1.3.3): sem linha de
       visão e longe, some do render e atualiza a 1/3 com dt
       compensado — continua andando, não congela nem atravessa
       parede (colisão roda igual no passo reduzido). */
    var stepDt=dt;
    if(mode==="playing"){
      var hasLOS=distCam<=CONFIG.enemies.occlusion.hideDist||
        cachedHasLineOfSight(e,player.pos.x,player.pos.y,
          player.pos.z,"player");
      var occ=occlusionDecision({sameMap:e.map===currentMap,
        dist:distCam,hasLOS:hasLOS,boss:e.boss,
        marked:e.marked,fuse:e.fuseT>=0,
        aiming:e.role==="sniper"&&e.aiming,
        wasHidden:e.occluded});
      e.occluded=occ==="hidden";
      e.group.visible=!e.occluded;
      if(e.occluded){
        e.occlTick=(e.occlTick+1)%
          CONFIG.enemies.occlusion.updateDivisor;
        if(e.occlTick!==0)continue;
        dt=dt*CONFIG.enemies.occlusion.updateDivisor;
      }
    }
    var moving=false,vx=0,vz=0;
    var flying=(e.type==="drone"||e.type==="dronemother");

    /* investida de chefão (telegrafada) */
    if(e.telegraphT>0){
      e.telegraphT-=dt;
      e.flashT=0.05;
      if(e.telegraphT<=0){e.chargeT=0.75;AudioSys.bossRoar(e.pos);}
    }else if(e.chargeT>0){
      e.chargeT-=dt;
      vx=e.chargeDir.x*e.speed*3.1;vz=e.chargeDir.z*e.speed*3.1;
      moving=true;
      spawnParticles(e.pos.x,0.5,e.pos.z,3,0xffa53d,1.6,0.5,3,1);
      if(distPlayer<e.def.range&&e.attackCd<=0){
        e.attackCd=1.2;e.attackAnim=1;damagePlayer(e.def.dmg,e.pos,e.type);
      }
      if(coopP2Alive()&&e.attackCd<=0&&
         dist2D(e.pos.x,e.pos.z,coopP2.pos.x,coopP2.pos.z)<
           e.def.range){
        e.attackCd=1.2;e.attackAnim=1;
        damageCoopP2(e.def.dmg,e.pos,e.type);
      }
    }else if(flying){
      e.strafeT-=dt;
      if(e.strafeT<=0){e.strafeT=rand(1.2,2.6);e.strafeDir*=-1;}
      var desired=e.boss?11.5:8.5;
      if(e.hp<e.maxHp*0.3)desired+=3.5; /* recua ferido */
      var radial=dist>desired+1?1:(dist<desired-1.5?-0.85:0);
      var strafeX=-toT.z*e.strafeDir,strafeZ=toT.x*e.strafeDir;
      vx=(toT.x*radial+strafeX*0.8)*e.speed;
      vz=(toT.z*radial+strafeZ*0.8)*e.speed;
      var baseY=e.boss?4.4:2.3;
      e.pos.y=damp(e.pos.y,baseY+Math.sin(gameTime*1.7+e.animT)*0.4,CONFIG.timing.smooth.droneHover,dt);
      moving=true;e.aiming=dist<24;
      if(e.shootCd<=0&&dist<26&&cachedHasLineOfSight(e,tx,ty,tz,coreTarget?"core":(coopTarget?"coop":"player"))){
        e.shootCd=e.boss?rand(2.4,3.2):rand(1.9,2.7);
        enemyShootAt(e,coreTarget,1,1,1,
          coopTarget?coopP2.pos:null);
      }
    }else{
      /* papéis em grupo */
      var slotX=tx+Math.sin(e.slotAngle)*e.def.range*0.85;
      var slotZ=tz+Math.cos(e.slotAngle)*e.def.range*0.85;
      if(e.role==="sniper"&&!coreTarget){
        /* atirador de cobertura (v1.2.8): para longe num ponto de
           cobertura, mira com laser+bip e reposiciona ao atirar,
           ao perder a visão ou se o jogador colar */
        var scfg=CONFIG.enemies.sniper;
        e.repositionT-=dt;e.strafeT-=dt;
        if(e.strafeT<=0){e.strafeT=rand(1.6,3);e.strafeDir*=-1;}
        var losS=distPlayer<scfg.maxShootDist+4&&
          cachedHasLineOfSight(e,tx,ty,tz,
            coopTarget?"coop":"player");
        var sDecision=sniperDecision(distPlayer,losS);
        if(!e.coverTarget||e.repositionT<=0){
          pickSniperCover(e);e.sniperMoving=true;e.noLosT=0;
          e.repositionT=scfg.repositionSeconds*rand(0.85,1.25);
        }
        if(sDecision==="retreat"){
          e.aimT=0;e.aiming=false;e.sniperMoving=false;
          vx=(-toPlayer.x-toPlayer.z*e.strafeDir*0.55)*e.speed;
          vz=(-toPlayer.z+toPlayer.x*e.strafeDir*0.55)*e.speed;
          moving=true;
        }else if(e.sniperMoving&&e.coverTarget){
          var sdx=e.coverTarget.x-e.pos.x,
              sdz=e.coverTarget.z-e.pos.z;
          var sd=Math.sqrt(sdx*sdx+sdz*sdz);
          if(sd>0.9){
            vx=sdx/sd*e.speed*1.08;vz=sdz/sd*e.speed*1.08;
            moving=true;e.aiming=false;e.aimT=0;
          }else e.sniperMoving=false;
        }else if(sDecision==="advance"){
          vx=toPlayer.x*e.speed;vz=toPlayer.z*e.speed;
          moving=true;e.aiming=false;e.aimT=0;
        }else if(sDecision==="reposition"){
          e.noLosT+=dt;e.aiming=false;e.aimT=0;
          vx=-toPlayer.z*e.strafeDir*e.speed*0.5;
          vz=toPlayer.x*e.strafeDir*e.speed*0.5;moving=true;
          if(e.noLosT>scfg.noLosSeconds){
            pickSniperCover(e);e.sniperMoving=true;e.noLosT=0;
            e.repositionT=scfg.repositionSeconds;
          }
        }else{ /* aim: laser e bip telegrafam o tiro */
          e.noLosT=0;e.aiming=true;
          vx=-toPlayer.z*e.strafeDir*e.speed*0.16;
          vz=toPlayer.x*e.strafeDir*e.speed*0.16;moving=true;
          if(e.shootCd<=0){
            if(e.aimT===0)AudioSys.sniperAim(e.pos);
            e.aimT+=dt;e.laserT-=dt;
            if(e.laserT<=0){
              e.laserT=0.09;
              sniperLaserFromV.set(e.pos.x,
                e.pos.y+(e.eyeY||2)*0.82,e.pos.z);
              sniperLaserToV.set(tx,ty+1.35,tz);
              spawnTracer(sniperLaserFromV,sniperLaserToV,0xffb52e);
            }
            if(e.aimT>=scfg.aimSeconds){
              e.aimT=0;
              e.shootCd=rand(scfg.cooldownMin,scfg.cooldownMax);
              enemyShootAt(e,false,scfg.orbSpreadMul,
                scfg.orbSpeedMul,scfg.orbDmgMul,
                coopTarget?coopP2.pos:null);
              AudioSys.enemySniperShot(e.pos);
              pickSniperCover(e);e.sniperMoving=true;
              e.repositionT=scfg.repositionSeconds*rand(0.85,1.25);
            }
          }else e.aimT=0;
        }
      }else if(e.role==="ghost"&&!coreTarget){
        /* invisível temporário (v1.2.8): camufla longe, aparece
           ao atacar/perto/dano; orbitando mais rápido camuflado */
        var gcfg=CONFIG.enemies.ghost;
        e.cloakT-=dt;
        if(e.cloaked){
          if(ghostShouldReveal(distPlayer,
               distPlayer<e.def.range+0.7,gameTime,e.revealUntil)||
             e.cloakT<=0){
            e.cloaked=false;e.revealPulseT=0.35;
            e.cloakT=gcfg.visibleSeconds*rand(0.85,1.2);
            AudioSys.ghostCloak(true,e.pos);
            spawnParticles(e.pos.x,0.9,e.pos.z,16,0xc4b5fd,
              2.6,0.5,1.5,1);
          }
        }else if(e.cloakT<=0&&
                 ghostShouldCloak(distPlayer,gameTime,e.revealUntil)){
          e.cloaked=true;
          e.cloakT=gcfg.cloakSeconds*rand(0.85,1.15);
          AudioSys.ghostCloak(false,e.pos);
          spawnParticles(e.pos.x,0.9,e.pos.z,16,0xc4b5fd,
            2.6,0.5,1.5,1);
        }
        applyGhostCloak(e,dt);
        var gSpeed=e.speed*(e.cloaked?gcfg.cloakedSpeedMul:1);
        e.slotAngle+=dt*0.7*e.strafeDir;
        if(distPlayer>e.def.range*0.82||e.attackCd>0.35){
          var orbitG=distPlayer>7?0.35:0.85;
          var radialG=distPlayer>5?0.95:0.25;
          vx=(toPlayer.x*radialG-toPlayer.z*e.strafeDir*orbitG)*gSpeed;
          vz=(toPlayer.z*radialG+toPlayer.x*e.strafeDir*orbitG)*gSpeed;
          moving=true;
        }
      }else if(e.role==="bomber"&&!coreTarget){
        /* explosivo (v1.2.8): corre pro jogador e planta o pavio
           perto — parado, bipando e piscando, dá pra sair do raio */
        var bcfg=CONFIG.enemies.bomber;
        if(e.fuseT<0&&bomberShouldFuse(distPlayer)){
          e.fuseT=bcfg.fuseSeconds;e.beepT=0;
          AudioSys.bomberBeep(false,e.pos);
          if(gameTime-lastBomberFeedAt>4){
            lastBomberFeedAt=gameTime;
            feed("💣 <b>Bug explosivo acendeu o pavio</b> — sai de perto!");
          }
        }
        if(e.fuseT>=0){
          e.fuseT-=dt;e.aiming=true;moving=false;
          bomberBeepStep(e,dt,Math.max(0,e.fuseT));
          if(e.fuseT<=0){e.fuseT=-1;bomberDetonate(e);}
        }else if(dist>e.def.range*0.7){
          vx=toT.x*e.speed;vz=toT.z*e.speed;moving=true;
          var zigB=Math.sin(gameTime*5.4+e.animT*3)*0.5;
          vx+=-toT.z*zigB*e.speed*0.4;vz+=toT.x*zigB*e.speed*0.4;
        }
      }else if(e.role==="flanker"&&!coreTarget){
        var flankSide=e.flankSide||e.strafeDir;
        e.slotAngle+=dt*0.55*flankSide; /* cerca orbitando pelo lado da equipe */
        var orbitR=distPlayer>5?0:1;
        if(distPlayer>4.6||e.attackCd>0.35){
          vx=(-toPlayer.z*flankSide*0.95+toPlayer.x*(distPlayer>6?0.85:-0.15))*e.speed;
          vz=(toPlayer.x*flankSide*0.95+toPlayer.z*(distPlayer>6?0.85:-0.15))*e.speed;
          moving=true;
        }
      }else if(e.role==="cover"&&!coreTarget){
        if(e.stateTimer<=0){
          e.stateTimer=rand(2.2,3.6);
          e.coverPhase=e.coverPhase==="cover"?"advance":"cover";
          if(e.coverPhase==="cover"){
            var cps=coverPoints[currentMap],bestCp=null,bd2=1e9;
            var bossCover=bossAlive();
            for(var ci=0;ci<cps.length;ci++){
              var cp=cps[ci];
              var d=dist2D(cp.x,cp.z,e.pos.x,e.pos.z)+
                Math.max(0,9-dist2D(cp.x,cp.z,tx,tz))*1.6;
              /* cobertura protege o chefão (v1.3.3): ponto longe
                 dele perde prioridade */
              if(bossCover)d+=Math.max(0,
                dist2D(cp.x,cp.z,bossCover.pos.x,bossCover.pos.z)-
                CONFIG.enemies.team.coverBossRadius)*1.2;
              if(d<bd2){bd2=d;bestCp=cp;}
            }
            e.coverTarget=bestCp;
          }
        }
        var playerReloading=gameTime<reloadingUntil;
        var pressNear=0;
        for(var pn=0;pn<enemies.length;pn++){
          var mate=enemies[pn];
          if(mate!==e&&mate.state==="active"&&
             mate.teamRole==="press"&&
             dist2D(mate.pos.x,mate.pos.z,tx,tz)<8)
            pressNear++;
        }
        if(e.coverPhase==="cover"&&e.coverTarget&&distPlayer>5.5&&
           !coverShouldAdvance(pressNear,playerReloading)){
          var cdx=e.coverTarget.x-e.pos.x,cdz=e.coverTarget.z-e.pos.z;
          var cd=Math.sqrt(cdx*cdx+cdz*cdz);
          if(cd>0.7){vx=cdx/cd*e.speed;vz=cdz/cd*e.speed;moving=true;}
          else{ /* espreita e atira da cobertura */
            vx=-toPlayer.z*e.strafeDir*e.speed*0.35;
            vz=toPlayer.x*e.strafeDir*e.speed*0.35;moving=true;
            e.aiming=true;
            if(e.type==="bot"&&e.shootCd<=0&&distPlayer<24&&
               cachedHasLineOfSight(e,tx,ty,tz,
                 coopTarget?"coop":"player")){
              e.shootCd=rand(2.4,3.4);
              enemyShootAt(e,false,1.3,0.92,0.85,
                coopTarget?coopP2.pos:null);
            }
          }
        }else if(dist>e.def.range*0.82){
          vx=toT.x*e.speed*(playerReloading?1.3:1.05);
          vz=toT.z*e.speed*(playerReloading?1.3:1.05);moving=true;
        }
      }else if(e.role==="shooter"&&e.type==="bot"&&!coreTarget){
        e.strafeT-=dt;
        if(e.strafeT<=0){e.strafeT=rand(1.4,2.8);e.strafeDir*=-1;}
        var want=10.5;
        var rad2=distPlayer>want+1.5?1:(distPlayer<want-2?-0.9:0);
        vx=(toPlayer.x*rad2-toPlayer.z*e.strafeDir*0.65)*e.speed;
        vz=(toPlayer.z*rad2+toPlayer.x*e.strafeDir*0.65)*e.speed;
        moving=true;e.aiming=distPlayer<24;
        if(e.shootCd<=0&&distPlayer<25&&cachedHasLineOfSight(e,tx,ty,tz,coopTarget?"coop":"player")){
          e.shootCd=rand(2.3,3.3);
          enemyShootAt(e,false,1.25,0.95,0.85,
            coopTarget?coopP2.pos:null);
        }
      }else{
        /* rusher / tank / core: avança pro seu ponto do cerco */
        var gx=coreTarget?tx:slotX,gz=coreTarget?tz:slotZ;
        var gdx=gx-e.pos.x,gdz=gz-e.pos.z;
        var gd=Math.sqrt(gdx*gdx+gdz*gdz);
        var stopDist=coreTarget?e.def.range+1.5:0.45;
        if(gd>stopDist){
          vx=gdx/gd*e.speed;vz=gdz/gd*e.speed;moving=true;
          if(e.type==="bug"||e.type==="megabug"||
             e.type==="virus"||e.type==="virusMini"){ /* zigue-zague */
            var zig=Math.sin(gameTime*6.2+e.animT*3)*0.75;
            vx+=-toT.z*zig*e.speed*0.55;vz+=toT.x*zig*e.speed*0.55;
          }
        }
      }
      /* ataque corpo a corpo */
      if(coreTarget){
        if(dist<e.def.range+1.9&&e.attackCd<=0){
          e.attackCd=1.05;e.attackAnim=1;
          damageCore(e.def.dmg*0.85,e.pos);
        }
      }else if(e.type!=="bomber"&&distPlayer<e.def.range&&e.attackCd<=0&&
               meleeTokenOk(e)){
        /* explosivo não bate: a arma dele é a detonação */
        if(e.type==="ghost"){
          e.cloaked=false;e.revealPulseT=0.35;
          e.revealUntil=gameTime+CONFIG.enemies.ghost.revealSeconds;
          e.cloakT=CONFIG.enemies.ghost.visibleSeconds;
          applyGhostCloak(e,dt);
        }
        e.attackCd=e.boss?1.15:(e.type==="brute"?1.25:0.95);
        e.attackAnim=1;
        e.knock.addScaledVector(toPlayer,2.2); /* bote */
        /* pisada com onda visual (v1.4.4): bruto/chefão pesado */
        if(e.type==="brute"||e.type==="brutesupreme"||
           e.type==="ceobot")
          spawnGroundRing(e.pos.x,e.pos.z,
            settings.colorblind?0xd55e00:0xffa53d,!!e.boss);
        if(coopTarget)damageCoopP2(e.def.dmg,e.pos,e.type);
        else damagePlayer(e.def.dmg,e.pos,e.type);
      }
      if(!moving&&distPlayer>=e.def.range&&
         e.role!=="sniper"&&e.fuseT<0)e.aiming=false;
    }
    /* chefão usa habilidade própria */
    if(e.boss&&mode==="playing"){
      e.abilityCd-=dt;
      if(e.abilityCd<=0&&e.telegraphT<=0&&e.chargeT<=0){
        /* fases (v1.2.9): habilidade mais frequente na fúria,
           ainda mais na arena aberta do telhado */
        e.abilityCd=bossAbilityCooldown(e.bossPhase||1,
          currentMap,rand(3.4,4.8));
        bossAbility(e,distPlayer,toPlayer);
      }
    }
    /* esquiva quando o jogador mira nele */
    if(!e.boss&&!e.cloaked&&e.dodgeCd<=0&&distCam<24&&distCam>3&&mode==="playing"){
      var toE=hotV2.set(e.pos.x-player.pos.x,
        (e.pos.y+(e.eyeY||1)*0.6)-(player.pos.y+1.68),e.pos.z-player.pos.z).normalize();
      if(camFwd.dot(toE)>0.995&&rollPerFrame(CONFIG.timing.chance.aimDodge,dt)){
        e.dodgeCd=rand(1.3,2.5);
        e.knock.x+=-toPlayer.z*e.strafeDir*7;
        e.knock.z+=toPlayer.x*e.strafeDir*7;
        e.strafeDir*=-1;
      }
    }
    /* desvio de obstáculos: sonda à frente e contorna */
    if(moving&&(vx||vz)){
      var vl=Math.sqrt(vx*vx+vz*vz)||1;
      var probeX=e.pos.x+vx/vl*(e.def.radius+0.9);
      var probeZ=e.pos.z+vz/vl*(e.def.radius+0.9);
      colliderScanStart(probeX,probeZ,currentMap);
      var probeCol;
      while((probeCol=colliderScanNext())!==null){
        if(probeCol.disabled||probeCol.h<1.1)continue;
        if(Math.abs(probeX-probeCol.x)<probeCol.hw+0.3&&
           Math.abs(probeZ-probeCol.z)<probeCol.hd+0.3){
          var side=(e.pos.x-probeCol.x)*(vz/vl)-(e.pos.z-probeCol.z)*(vx/vl)>=0?1:-1;
          var nvx=vx+(-vz/vl)*side*e.speed*1.2;
          var nvz=vz+(vx/vl)*side*e.speed*1.2;
          vx=nvx;vz=nvz;
          break;
        }
      }
    }
    e.pos.x+=vx*dt;e.pos.z+=vz*dt;
    /* separação espacial: consulta apenas células vizinhas, em vez de todos os inimigos */
    var neighbors=nearbyEnemies(e);
    for(var j=0;j<neighbors.length;j++){
      var o=neighbors[j];
      var dx=e.pos.x-o.pos.x,dz=e.pos.z-o.pos.z;
      var d2=dx*dx+dz*dz,minD=(e.def.radius+o.def.radius)*1.15;
      if(d2>0.0001&&d2<minD*minD){
        var d=Math.sqrt(d2),push=(minD-d)*0.5;
        e.pos.x+=dx/d*push;e.pos.z+=dz/d*push;
      }
    }
    if(e.knock.lengthSq()>0.001){
      e.pos.addScaledVector(e.knock,dt);
      e.knock.multiplyScalar(decayFactor(CONFIG.timing.smooth.knockDecay,dt));
    }
    collideCircle(e.pos,e.def.radius,flying?99:0);
    e.group.position.x=e.pos.x;e.group.position.z=e.pos.z;
    if(!flying)e.group.position.y=e.pos.y;
    applyEnemyLod(e,distCam);
    if(e.lodLevel>=2&&!e.boss){
      /* animação longe a meia taxa, com dt acumulado */
      e.animAccum+=dt;
      if(e.animAccum>=1/30){
        animateEnemy(e,e.animAccum,moving);e.animAccum=0;
      }
    }else animateEnemy(e,dt,moving);
    dt=stepDt; /* desfaz o dt compensado da oclusão */
  }
}
/* Item 9 do checklist (v1.1.2) — linha de visão por segmento x
   AABB dos colisores, no lugar do raycast nas malhas do cenário:
   mesmos extremos de antes (origem na posição do inimigo, alvo
   1,4 acima do pé do jogador/núcleo) e mesmo desconto de 0,6
   junto do alvo (CONFIG.perf). Colisor desativado não bloqueia:
   vidro quebrado e barril explodido deixam de tapar a visão, e
   parede/caixa/servidor continuam tapando. As paredes do
   perímetro não têm colisor, mas origem e alvo estão sempre
   dentro da arena, então o segmento nunca as atravessa. */
function hasLineOfSight(fromX,fromY,fromZ,toX,toY,toZ){
  var targetY=toY+1.4;
  var dx=toX-fromX,dy=targetY-fromY,dz=toZ-fromZ;
  var dist=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(dist<=CONFIG.perf.losTargetTrim)return true;
  var tMax=(dist-CONFIG.perf.losTargetTrim)/dist;
  var list=collidersByMap[mapOfX(fromX)];
  for(var i=0;i<list.length;i++){
    var c=list[i];
    if(c.disabled)continue;
    if(segmentHitsAABB(fromX,fromY,fromZ,toX,targetY,toZ,
      c.x-c.hw,0,c.z-c.hd,c.x+c.hw,c.h,c.z+c.hd,tMax))
      return false;
  }
  return true;
}
function cachedHasLineOfSight(e,toX,toY,toZ,key){
  if(e.losT<=0||e.losKey!==key){
    e.losKey=key;e.losT=CONFIG.perf.losCacheSeconds;
    e.losResult=hasLineOfSight(e.pos.x,e.pos.y,e.pos.z,toX,toY,toZ);
  }
  return e.losResult;
}
/* ----- 13.1 · Projéteis inimigos e pool de orbes ----- */
const MAX_PROJECTILES=CONFIG.caps.projectiles;
const MAX_FRIENDLY_PROJECTILES=CONFIG.caps.friendlyProjectiles;
/* Pool compartilhado: orbes inimigos são pequenos e usam sempre o mesmo material. */
var enemyOrbGeo=new THREE.SphereGeometry(0.17,8,8);
var enemyOrbMat=new THREE.MeshBasicMaterial({color:0xff5577});
var enemyOrbPool=[];
/* orbes instanciados (v1.3.0, item 47): esfera num
   InstancedMesh e brilho num Points — 2 draws pros 48 orbes
   (antes esfera+sprite por orbe). Posição mora na entidade
   (orb.pos); syncOrbInstances escreve matriz/ponto por frame. */
var enemyOrbMesh=new THREE.InstancedMesh(enemyOrbGeo,
  enemyOrbMat,CONFIG.pools.enemyOrbs);
enemyOrbMesh.frustumCulled=false;
enemyOrbMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(enemyOrbMesh);
var enemyOrbGlowPos=new Float32Array(CONFIG.pools.enemyOrbs*3);
var enemyOrbGlowGeo=new THREE.BufferGeometry();
enemyOrbGlowGeo.setAttribute("position",
  new THREE.BufferAttribute(enemyOrbGlowPos,3));
var enemyOrbGlow=new THREE.Points(enemyOrbGlowGeo,
  new THREE.PointsMaterial({size:1.05,map:glowTex,
    color:0xff3355,transparent:true,opacity:0.85,
    depthWrite:false,blending:THREE.AdditiveBlending}));
enemyOrbGlow.frustumCulled=false;scene.add(enemyOrbGlow);
for(var oi=0;oi<CONFIG.pools.enemyOrbs;oi++){
  enemyOrbPool.push({pos:new THREE.Vector3(0,-50,0),
    vel:new THREE.Vector3(),life:0,dmg:0,
    targetCore:false,poolType:"enemy",active:false,srcType:""});
}
var orbMatrixScratch=new THREE.Matrix4();
var orbZeroMatrix=new THREE.Matrix4().makeScale(0,0,0);
function syncOrbInstances(){
  for(var i=0;i<enemyOrbPool.length;i++){
    var orb=enemyOrbPool[i];
    if(orb.active){
      orbMatrixScratch.makeTranslation(
        orb.pos.x,orb.pos.y,orb.pos.z);
      enemyOrbMesh.setMatrixAt(i,orbMatrixScratch);
      enemyOrbGlowPos[i*3]=orb.pos.x;
      enemyOrbGlowPos[i*3+1]=orb.pos.y;
      enemyOrbGlowPos[i*3+2]=orb.pos.z;
    }else{
      enemyOrbMesh.setMatrixAt(i,orbZeroMatrix);
      enemyOrbGlowPos[i*3+1]=-50;
    }
  }
  enemyOrbMesh.instanceMatrix.needsUpdate=true;
  enemyOrbGlowGeo.attributes.position.needsUpdate=true;
}
syncOrbInstances();
/* Item 13 do checklist (v1.1.7): pools de granadas e pamonhas do
   lança. Crescem sob demanda até o teto de projéteis amigos da
   qualidade (caps.friendlyProjectiles, via trimProjectilePool) e
   depois só reutilizam entidade/malha/material — velocidade é
   vetor da entidade, zerado na devolução, sem alocação por tiro.
   Materiais/geometria da granada são cacheados uma vez; a pamonha
   usa os materiais compartilhados dos pickups (seção 08). */
var grenadePool=[],launcherPool=[];
var grenadeShared=null;
function makeGrenadeMesh(){
  if(!grenadeShared){
    grenadeShared={
      bodyGeo:new THREE.SphereGeometry(0.13,14,12),
      bodyMat:std(0x365314,0.5,0.5),
      glowMat:new THREE.SpriteMaterial({map:glowTex,color:0xffb52e,
        transparent:true,opacity:0.6,depthWrite:false,
        blending:THREE.AdditiveBlending})
    };
  }
  var mesh=new THREE.Group();
  var body=new THREE.Mesh(grenadeShared.bodyGeo,grenadeShared.bodyMat);
  body.castShadow=true;mesh.add(body);
  box(0.05,0.12,0.05,MAT.amberGlow,0,0.16,0,mesh).castShadow=false;
  var glow=new THREE.Sprite(grenadeShared.glowMat);
  glow.scale.set(0.55,0.55,1);mesh.add(glow);
  return mesh;
}
function createFriendlyEntity(kind){
  var mesh=kind==="grenade"?makeGrenadeMesh():makePamonhaMesh();
  /* v1.3.0: pamonha do lança funde igual à do pickup */
  if(kind!=="grenade")
    dynamicBatchStats.other+=batchMergeGroup(mesh,[]);
  mesh.visible=false;scene.add(mesh);
  var ent={mesh:mesh,kind:kind,vel:new THREE.Vector3(),life:0,beepT:0,
    radius:0,dmg:0,poolType:kind,active:false};
  (kind==="grenade"?grenadePool:launcherPool).push(ent);
  return ent;
}
function acquireFriendly(kind){
  var pool=kind==="grenade"?grenadePool:launcherPool;
  var ent=poolAcquire(pool);
  if(!ent){ent=createFriendlyEntity(kind);ent.active=true;}
  ent.mesh.visible=true;
  ent.mesh.rotation.set(0,0,0);
  ent.mesh.scale.setScalar(kind==="launcher"?0.85:1);
  ent.beepT=0;ent.trailT=0;
  return ent;
}
/* merge: materiais de MAT são compartilhados com a cena/armas
   (ex.: MAT.amberGlow na granada e na pamonha) — nunca descartar */
var sharedMaterialSet=new Set(Object.values(MAT).concat(Object.values(VMAT)));
function disposeTransientObject(root){
  if(!root)return;
  root.traverse(function(obj){
    if(obj.geometry)obj.geometry.dispose();
    if(obj.material){
      var mats=Array.isArray(obj.material)?obj.material:[obj.material];
      mats.forEach(function(mat){
        if(mat&&mat.dispose&&!sharedMaterialSet.has(mat))mat.dispose();
      });
    }
  });
}
function releaseProjectileEntity(p){
  if(!p||(!p.mesh&&p.poolType!=="enemy"))return false;
  if(p.poolType==="enemy"||p.poolType==="grenade"||
     p.poolType==="launcher"){
    /* entidade de pool: esconde e devolve, sem dispose — geometria
       e material são compartilhados e vivem pro próximo uso.
       poolRelease torna a devolução dupla um no-op. */
    if(!poolRelease(p))return false;
    if(p.mesh)p.mesh.visible=false;
    p.life=0;p.beepT=0;
    p.vel.set(0,0,0);p.dmg=0;p.radius=0;p.targetCore=false;p.srcType="";
    return true;
  }
  /* caminho legado (nenhum projétil atual cai aqui): remove e
     descarta só o que não é compartilhado */
  scene.remove(p.mesh);
  disposeTransientObject(p.mesh);
  return true;
}
function acquireEnemyOrb(){
  /* null se o pool inteiro estiver em uso — nunca devolve orbe já
     ativo (o retorno antigo, pool[0], duplicaria a entidade na
     lista de projéteis). Com o trim por qualidade antes, o pool
     de 48 cobre o teto alto e null não acontece em jogo normal. */
  return poolAcquire(enemyOrbPool);
}
function trimProjectilePool(list,max){
  while(list.length>=max){
    var old=list.shift();
    releaseProjectileEntity(old);
  }
}
function fireEnemyOrb(e,spreadMul,speedMul,dmgMul,targetCore,
    targetPos){
  spreadMul=spreadMul||1;speedMul=speedMul||1;dmgMul=dmgMul||1;
  trimProjectilePool(projectiles,MAX_PROJECTILES[qualityLevel]||32);
  var from=hotV3.set(e.pos.x,
    e.pos.y+((e.type==="drone"||e.type==="dronemother")?-0.35:(e.eyeY||1.6)*0.72),e.pos.z);
  var target=targetCore
    ?hotV4.set(protectPos[currentMap].x,1.7,protectPos[currentMap].z)
    :(targetPos
      ?hotV4.set(targetPos.x,targetPos.y+1.35,targetPos.z)
      :hotV4.set(player.pos.x,player.pos.y+1.35,player.pos.z));
  /* mira com pequeno erro pra dar chance de esquiva */
  target.x+=rand(-0.5,0.5)*spreadMul;target.y+=rand(-0.25,0.35)*spreadMul;
  target.z+=rand(-0.5,0.5)*spreadMul;
  var dir=hotV5.subVectors(target,from).normalize();
  var orb=acquireEnemyOrb();
  if(!orb)return; /* pool cheio: tiro descartado, sem duplicar */
  orb.pos.copy(from);
  orb.vel.copy(dir).multiplyScalar(13.5*speedMul);
  orb.life=4;orb.dmg=e.def.dmg*dmgMul;orb.targetCore=!!targetCore;
  orb.srcType=e.type; /* dica do game over (v1.2.3) */
  projectiles.push(orb);
  AudioSys.enemyShoot(from);
  spawnParticles(from.x,from.y,from.z,7,0xff3355,1.6,0.35,0,0);
}
function updateProjectiles(dt){
  for(var i=projectiles.length-1;i>=0;i--){
    var p=projectiles[i];
    p.life-=dt;
    var mp=p.pos; /* orbe instanciado: posição na entidade */
    var px=mp.x,py=mp.y,pz=mp.z;
    mp.x+=p.vel.x*dt;mp.y+=p.vel.y*dt;mp.z+=p.vel.z*dt;
    spawnParticles(mp.x,mp.y,mp.z,1,0xff5577,0.25,0.32,0,0);
    /* Item 10 do checklist (v1.1.4) — varredura do segmento inteiro
       do passo: jogador, núcleo, chão, perímetro e colisores são
       testados com o t de entrada e só o impacto mais cedo vale
       (parede na frente protege o jogador, como deve ser). */
    var hitT=Infinity,hitKind=null;
    var tP=segmentCircleT(px,pz,mp.x,mp.z,player.pos.x,player.pos.z,0.75);
    if(tP>=0){
      var yP=py+(mp.y-py)*tP;
      if(yP>player.pos.y+0.25&&yP<player.pos.y+1.95){
        hitT=tP;hitKind="player";
      }
    }
    if(typeof coopP2Alive==="function"&&coopP2Alive()){
      var tCoop=segmentCircleT(px,pz,mp.x,mp.z,
        coopP2.pos.x,coopP2.pos.z,0.7);
      if(tCoop>=0&&tCoop<hitT){
        var yCoop=py+(mp.y-py)*tCoop;
        if(yCoop>coopP2.pos.y+0.2&&yCoop<coopP2.pos.y+1.95){
          hitT=tCoop;hitKind="coop";
        }
      }
    }
    if(p.targetCore&&typeof mission!=="undefined"&&mission&&
       mission.type==="protect"&&!mission.failed){
      var pp=protectPos[currentMap];
      var tC=segmentCircleT(px,pz,mp.x,mp.z,pp.x,pp.z,2.3);
      if(tC>=0&&tC<hitT&&py+(mp.y-py)*tC<3.6){
        hitT=tC;hitKind="core";
      }
    }
    var tW=Infinity;
    if(mp.y<0.12)tW=py>=0.12?(py-0.12)/(py-mp.y):0;
    var mpMap=mapOfX(px);
    var tB=boundsEntryT(px,pz,mp.x,mp.z,mapCenterX(mpMap),ARENA+0.5);
    if(tB>=0&&tB<tW)tW=tB;
    colliderScanStart((px+mp.x)/2,(pz+mp.z)/2,mpMap);
    var orbCol;
    while((orbCol=colliderScanNext())!==null){
      if(orbCol.disabled)continue;
      var tCol=segmentAABBEntryT(px,py,pz,mp.x,mp.y,mp.z,
        orbCol.x-orbCol.hw,0,orbCol.z-orbCol.hd,
        orbCol.x+orbCol.hw,orbCol.h,orbCol.z+orbCol.hd);
      if(tCol>=0&&tCol<tW)tW=tCol;
    }
    if(tW<hitT){hitT=tW;hitKind="world";}
    if(hitKind){
      /* impacto no ponto exato da entrada, não no fim do passo */
      mp.x=px+(mp.x-px)*hitT;
      mp.y=py+(mp.y-py)*hitT;
      mp.z=pz+(mp.z-pz)*hitT;
      if(hitKind==="core"&&mode==="playing"){
        damageCore(p.dmg*0.9,mp);
        spawnParticles(mp.x,mp.y,mp.z,20,0xffa53d,3.2,0.5,4,1);
      }else if(hitKind==="player"&&mode==="playing"){
        damagePlayer(p.dmg,mp,p.srcType);
        spawnParticles(mp.x,mp.y,mp.z,18,0xff3355,3,0.5,4,1);
      }else if(hitKind==="coop"&&mode==="playing"){
        damageCoopP2(p.dmg,mp,p.srcType);
        spawnParticles(mp.x,mp.y,mp.z,18,0xa78bfa,3,0.5,4,1);
      }else if(hitKind==="world"){
        spawnParticles(mp.x,Math.max(0.15,mp.y),mp.z,14,0xff8899,2.6,0.45,5,1);
      }
      releaseProjectileEntity(p);projectiles.splice(i,1);
    }else if(p.life<=0){
      releaseProjectileEntity(p);projectiles.splice(i,1);
    }
  }
}
function clearProjectiles(){
  projectiles.forEach(releaseProjectileEntity);
  projectiles=[];
}

