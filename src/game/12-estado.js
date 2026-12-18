/* ============ 12 · ESTADO DO JOGO ============ */
/* Item 21 do roadmap (v1.1.6): máquina de estados explícita.
   Estados reais do jogo: menu, playing, paused, shop e over.
   Intermissão e elevador NÃO são estados: são temporizador e ação
   dentro de "playing" (a loja é o estado que a intermissão abre).
   mode é o estado atual; toda troca passa por transitionTo
   (seção 21), que valida origem→destino nesta tabela e faz a
   entrada comum (overlay, HUD, áudio, Pointer Lock, acumulador).
   Transição fora da tabela é ignorada e registrada, nunca quebra.
   playing→playing é o reinício; →menu de playing/shop preserva o
   que toMenu() sempre permitiu, mesmo sem botão pra isso hoje. */
const GAME_STATES=["menu","playing","paused","shop","over"];
const GAME_TRANSITIONS={
  menu:["playing"],
  playing:["playing","paused","shop","over","menu"],
  paused:["playing","menu"],
  shop:["playing","menu"],
  over:["playing","menu"]
};
function canTransition(from,to){
  var list=GAME_TRANSITIONS[from];
  return !!list&&list.indexOf(to)>=0;
}
var mode="menu";
/* modo da partida em curso (v1.1.3): "normal" (com loja) ou
   "survival" (sem loja, ranking próprio). É travado no startGame a
   partir da escolha do menu (settings.gameMode); reiniciar da pausa
   ou do game over mantém o modo da partida. */
var runMode=settings.gameMode==="survival"?"survival":
  (settings.gameMode==="daily"?"daily":
    (settings.gameMode==="story"?"story":"normal"));
/* história (v1.3.1, item 49): capítulo travado na partida e
   resultado aguardando a loja/interlúdio. Reiniciar ou morrer
   repete o capítulo corrente; avançar só acontece ao limpar a
   onda com o objetivo cumprido (openShop avalia uma vez). */
var runStoryChapter=storyChapterDef(settings.story.selected).chapter;
var storyInterlude=null;
/* dificuldade da partida em curso (v1.2.2): travada no startGame a
   partir da escolha salva (settings.difficulty), igual ao runMode.
   Trocar na pausa muda a escolha salva e vale da próxima partida —
   vida/dano/cura e o recorde desta partida ficam na dificuldade
   em que ela começou. */
var runDifficulty=sanitizeDifficulty(settings.difficulty);
function bestForDifficulty(diffId){
  return settings.bestByDifficulty[sanitizeDifficulty(diffId)]||0;
}
function rankForDifficulty(diffId){
  return settings.survivalRankByDifficulty[
    sanitizeDifficulty(diffId)]||[];
}
function dailyMapForDifficulty(diffId){
  return settings.dailyBestByDifficulty[
    sanitizeDifficulty(diffId)]||{};
}
/* recorde do modo normal na dificuldade da partida; o campo antigo
   settings.best continua sendo o recorde do Normal */
function recordNormalBest(){
  if(tutorialRun||runIsolated()||runMode!=="normal"||
     score<=bestForDifficulty(runDifficulty))
    return false;
  settings.bestByDifficulty[runDifficulty]=score;
  if(runDifficulty==="normal")settings.best=score;
  bestScore=score;
  saveSettings();
  return true;
}
/* desafio do dia (v1.1.4): regra e data travadas no startGame;
   fora de partida de desafio, runDaily é null e nada muda nos
   modos normal/sobrevivência. runDailyBestAtStart guarda o melhor
   de hoje antes da partida, pra saber se o resultado é recorde
   mesmo gravando o placar no meio do caminho (loja/onda limpa). */
var runDaily=null,runDailyKey="",runDailyBestAtStart=0;
/* desafio assíncrono + replay (v1.3.2, item 50): runSeed é a
   seed da partida em curso (plano de ondas em todos os modos);
   pendingChallenge é o código aceito no menu aguardando o
   ENTRAR NA ARENA; runChallenge é o desafio travado na partida
   (jogar de novo/reiniciar repete o mesmo desafio; voltar ao
   menu e jogar sem aceitar código novo limpa). replayRec grava
   amostras/eventos da partida em curso e lastReplay guarda a
   última partida encerrada pro fantasma e pro código. Nada
   disso vai pro save: recorde/ranking/desafio do dia seguem
   exatamente como eram. */
var runSeed=0,pendingChallenge=null,runChallenge=null;
/* Item 54, fatia 1 (v1.5.0): mod JSON só de sessão e
   apresentação só visual. sessionMod é a escolha do menu;
   runMod é a cópia congelada no startGame (trocar/remover
   no menu nunca muda a partida em curso). Nada disso entra
   no save. Partida com mod é laboratório: sem recorde,
   ranking, desafio do dia, progresso de história,
   conquistas, lifetime, comparação nem código BH2/replay.
   Código BH2 aceito ignora o mod pra comparação continuar
   justa; tutorial também joga sem mod. */
var sessionMod=defaultModConfig(),runMod=null;
var presentationMode=false;
/* Item 54, fatia 2 (v1.5.1): procedural semeado + worker.
   layoutAppliedSeeds guarda, por mapa, a seed do layout
   atualmente aplicado nos barris/vidros (null = layout
   original do menu/
   tutorial); os caches guardam pré-cálculo do worker (ou
   do fallback síncrono) por chave seed+mapa / seed+onda —
   resultado idêntico nos dois caminhos, porque o worker
   roda as mesmas funções puras serializadas. computeStats
   alimenta o diagnóstico e a caixa do menu: jobs enviados,
   respostas aproveitadas, fallbacks e se o worker foi
   desligado nesta sessão (erro/timeout/sem suporte). Nada
   disso entra no save. */
var layoutAppliedSeeds=[null,null,null,null];
var layoutCache={},wavePlanCache={};
var computeStats={sent:0,done:0,fallback:0,disabled:false,
  reason:"",lastMs:0};
function runModActive(){return !!(runMod&&runMod.active);}
function sessionModActive(){
  return !!(sessionMod&&sessionMod.active);
}
function modMultiplier(key){
  if(!runModActive())return 1;
  var value=+runMod.multipliers[key];
  return isFinite(value)?value:1;
}
function modEnemyDamageMultiplier(attackerType){
  if(!runModActive()||!attackerType)return 1;
  if(attackerType==="self"||attackerType==="grenade"||
     attackerType==="launcher"||attackerType==="barrel")
    return 1;
  return modMultiplier("enemyDamage");
}
/* Item 54, fatia 3 (v1.5.2): coop local de tela
   compartilhada. sessionCoop é a escolha do menu; runCoop
   congela no startGame (código BH2 e tutorial ignoram).
   Nada entra no save e a partida fica isolada igual ao mod:
   runIsolated() é o guarda único de recorde/ranking/dia/
   história/conquistas/lifetime/comparação/replay/skin —
   mod e coop compartilham a mesma cerca, sem duplicar a
   lista de exceções em cada dono. O estado do avatar do
   P2 mora na seção 18 (coopP2). */
var sessionCoop=false,runCoop=false;
function runCoopActive(){return !!runCoop;}
function runIsolated(){return runModActive()||runCoopActive();}
var replayRec=null,lastReplay=null,ghostReplay=null;
var lastDailyFeedAt=-9;
function isDailyRule(id){
  return runMode==="daily"&&!!runDaily&&runDaily.id===id;
}
function dailyAbilityMul(){
  return isDailyRule("coffee")?CONFIG.daily.coffeeChargeMul:1;
}
function dailyLockFeed(msg){
  if(gameTime-lastDailyFeedAt<1.2)return;
  lastDailyFeedAt=gameTime;
  feed(msg);AudioSys.shopDeny();
}
function dailyBestScore(key,diffId){
  var e=dailyMapForDifficulty(
    diffId===undefined?runDifficulty:diffId)[key];
  return e?e.score:0;
}
function recordDailyScore(){
  if(tutorialRun||runIsolated()||runMode!=="daily"||!runDaily||score<=0)
    return false;
  /* desafio importado de outra data (v1.3.2): joga a regra e a
     fila daquele dia, mas o recorde do dia de hoje não é tocado */
  if(runDailyKey!==dailyDateKey(new Date()))return false;
  /* desafio separado por dificuldade (v1.2.2): o melhor do dia no
     Fácil não compete com o do Difícil; settings.dailyBest segue
     sendo o mapa do Normal */
  var res=recordDailyBest(dailyMapForDifficulty(runDifficulty),
    runDailyKey,
    {score:score,wave:wave,kills:kills,rule:runDaily.id,
     difficulty:runDifficulty},
    CONFIG.daily.keepDays);
  settings.dailyBestByDifficulty[runDifficulty]=res.map;
  if(runDifficulty==="normal")settings.dailyBest=res.map;
  saveSettings();
  return res.isBest;
}
/* FOV alvo calculado no passo de física e aplicado por frame no
   loop (câmera continua por frame, item 10 do checklist) */
var playerTargetFov=settings.fov,lastHSpeed=0;
var qualitySetting=settings.quality,qualityLevel="high";
var player={
  pos:new THREE.Vector3(0,0,13.8),velY:0,yaw:0,pitch:0,
  hp:100,maxHp:100,onGround:true,radius:0.55,eyeH:1.68
};
var damageGraceUntil=0;
/* função clara por arma (v1.4.0): role/roleShort declaram o
   papel de cada uma (loja + HUD de troca leem daqui, números
   comparáveis saem de weaponRoleSummary, seção 03). Nenhum
   número de dano/cadência/alcance mudou nesta entrega. */
const WEAPON_DEFS=[
  {name:"RIFLE DE PLASMA",kind:"rifle",ammo:30,mag:30,reserve:150,damage:17,
   interval:0.105,reloadTime:1.35,spread:0.011,pellets:1,auto:true,kick:0.011,range:90,ammoPickup:60,
   roleShort:"Versátil · média distância",
   role:"Versátil de média distância: automática equilibrada pra segurar a onda sem especialidade"},
  {name:"ESCOPETA DE BITS",kind:"shotgun",ammo:6,mag:6,reserve:30,damage:13,
   interval:0.85,reloadTime:2.1,spread:0.052,pellets:8,auto:false,kick:0.05,range:46,ammoPickup:8,
   roleShort:"Curta distância · rajada",
   role:"Curta distância: rajada de 8 pellets que derrete de perto e perde força longe"},
  {name:"PISTOLA DE SUPORTE",kind:"pistol",ammo:12,mag:12,reserve:96,damage:25,
   interval:0.21,reloadTime:1.0,spread:0.008,pellets:1,auto:false,kick:0.02,range:80,ammoPickup:48,
   roleShort:"Reserva precisa · recarga rápida",
   role:"Reserva precisa: tiro forte e recarga rápida pra quando a principal seca"},
  {name:"METRALHADORA RGB",kind:"smg",ammo:40,mag:40,reserve:240,damage:11,
   interval:0.055,reloadTime:1.5,spread:0.021,pellets:1,auto:true,kick:0.008,range:72,ammoPickup:120,
   roleShort:"Pressão · cadência máxima",
   role:"Pressão de curta/média distância: cadência máxima pra enxame, com dispersão maior"},
  {name:"RIFLE DE PRECISÃO",kind:"sniper",ammo:5,mag:5,reserve:25,damage:155,
   interval:1.45,reloadTime:2.4,spread:0.0008,pellets:1,auto:false,kick:0.09,range:170,
   ammoPickup:10,zoomFov:26,pierce:true,
   roleShort:"Precisão · longa distância",
   role:"Precisão de longa distância: um tiro pesado com zoom que perfura a fila"},
  {name:"LANÇA-PAMONHA",kind:"launcher",ammo:4,mag:4,reserve:16,damage:105,
   interval:0.95,reloadTime:2.2,spread:0.004,pellets:1,auto:false,kick:0.06,range:95,
   ammoPickup:8,explosive:true,blastRadius:4.8,projectileSpeed:27,
   roleShort:"Área · explosivo",
   role:"Área explosiva: pamonha lenta que limpa grupo no raio — cuidado pra não explodir junto"}
];
var weapons=WEAPON_DEFS.map(function(d,i){
  var w={};for(var k in d)w[k]=d[k];w.model=weaponModels[i];return w;
});
var grenades=3,abilityCharge=35,slowmoUntil=0,slowmoWasActive=false;
var upgrades={dmgMul:1,speedMul:1,abilityMul:1};
var shopLevels={dmg:0,hp:0,speed:0,ammo:0,grenade:0,ability:0};
/* upgrades por arma (v1.2.9, item 44): níveis por arma/trilha da
   partida em curso — zeram no resetGame, nunca vão pro save
   (decisão no CONFIG.weaponUpgrades). rareWeapon é a arma rara
   temporária do chefão: {kind,until} em gameTime, aplicada à
   arma equipada na coleta. shopUpgradeKind é a arma selecionada
   na seção de upgrades da loja. */
var weaponUpgrades=emptyWeaponUpgrades();
var rareWeapon={kind:"",until:0};
var shopUpgradeKind="rifle";
function weaponDefForKind(kind){
  for(var i=0;i<WEAPON_DEFS.length;i++)
    if(WEAPON_DEFS[i].kind===kind)return WEAPON_DEFS[i];
  return null;
}
function weaponForKind(kind){
  for(var i=0;i<weapons.length;i++)
    if(weapons[i].kind===kind)return weapons[i];
  return null;
}
/* aplica os números efetivos no objeto da arma: tiro, recarga,
   HUD, coleta e loja leem w.damage/w.mag/... de sempre, então
   upgrade não precisa de caminho paralelo em nenhum deles */
function applyWeaponUpgradeStats(w){
  var def=weaponDefForKind(w.kind);
  if(!def)return w;
  var st=effectiveWeaponStats(def,weaponUpgrades[w.kind]);
  w.damage=st.damage;w.interval=st.interval;
  w.reloadTime=st.reloadTime;w.mag=st.mag;
  w.ammoPickup=st.ammoPickup;
  if(w.ammo>w.mag)w.ammo=w.mag;
  return w;
}
function refreshAllWeaponStats(){
  weapons.forEach(applyWeaponUpgradeStats);
}
var mission=null,mapOverride=null,stepCycle=0,enemyNearCd=0;
var friendlyProjectiles=[];
var curWeapon=0,firing=false,fireHeld=false,lastShotAt=-9,reloadingUntil=0,swapUntil=0,swapPhase=0;
/* buffer de tiro semiautomático (v1.0.1): clique guardado por 0.15s */
var shotBufferUntil=0,shotBufferWeapon=-1;
var runToken=0;
var adsHeld=false,adsAmount=0,recoil=0,recoilPitch=0,gunDip=0,lookSwayX=0,lookSwayY=0;
var bobPhase=0,landDip=0,shake=0,turboUntil=0;
var enemies=[],projectiles=[],menuActors=[];
/* filhos de vírus esperando vaga no teto de inimigos (v1.1.3):
   entram assim que um inimigo morre; a onda só termina com a fila
   vazia, então divisão nunca trava nem pula a progressão */
var pendingSplits=[];
var wave=0,spawnQueue=[],spawnTimer=0,intermission=0;
/* evento da onda em curso (v1.2.8, item 42): definido no
   startWave a partir do plano da onda (seção 17) e lido pelo
   spawn (vida/pontos/drops/elite), pelo ritmo/teto da fila e
   pelo HUD. lastWaveEventId evita repetir o evento anterior;
   waveQueueTotal/waveSpawned dão o progresso pro ritmo
   (abertura/pico/respiro). Fora de partida, currentWaveEvent
   é null e nenhum multiplicador vaza pros atores do menu. */
var currentWaveEvent=null,lastWaveEventId="";
var waveQueueTotal=0,waveSpawned=0;
var lastBomberFeedAt=-9;
var score=0,bestScore=bestForDifficulty(runDifficulty),
  kills=0,shotsFired=0,shotsHit=0;
/* estatísticas da partida (v1.0.7): zeradas em resetGame() */
var headshots=0,damageDealt=0,runTime=0;
var gameTime=0,dmgVinLevel=0,healVinLevel=0;
/* combo + estatísticas da partida (v1.2.3, item 33): comboState
   guarda contagem, janela restante e maior combo da partida;
   runWeaponStats conta tiros/acertos/abates por arma (fundido na
   vida inteira ao fim da partida); damageSourceKind diz quem está
   causando o dano corrente (arma, "melee", "grenade", "launcher",
   "barrel") e é lido de forma síncrona por damageEnemy/killEnemy;
   lastAttacker é o último agressor que de fato machucou o jogador
   (pra dica do game over); hitStopUntil é o fim do hit-stop em
   performance.now() (item 32). */
var comboState={count:0,timer:0,best:0};
/* conquistas (v1.2.7, item 40): contadores da partida em curso,
   fundidos na vida inteira pelo commitRunStats e lidos ao vivo
   pelo checkAchievements (toast no meio do combate). lastRankEntry
   é a entrada recém-criada no ranking de sobrevivência, pra editar
   o nome na tela de game over atualizar aquela entrada. */
var runBossKills=0,runWavesCleared=0;
/* começa vazio: mapa só conta depois de entrar numa partida
   (resetGame marca o datacenter); perfil novo mostra 0/3 */
var runMapsVisited=[];
var lastRankEntry=null,lastRankPosition=-1;
var runWeaponStats=emptyWeaponStats();
var damageSourceKind="";
var lastAttackerType="";
/* dano recebido por fonte na partida (v1.3.9): somado no
   damagePlayer (só dano efetivo) e lido no game over pra causa
   predominante; zera no resetGame, nunca vai pro save */
var runDamageTaken=emptyDamageTakenStats();
var hitStopUntil=0;
/* dificuldade por pressão (v1.4.1): nível atual, janelas de
   dano/abates recentes e extremos da partida. Zera no
   resetGame, nunca vai pro save (só a pressão FINAL entra no
   resumo comparável). Fora de partida ativa o nível aplicado
   é 0: ator de menu, tutorial, desafio do dia e código BH2
   jogam exatamente na dificuldade escolhida. */
var pressureState={level:0,nextEvalAt:0,damageEvents:[],
  killEvents:[],announced:0,minLevel:0,maxLevel:0};
function pressureActive(){
  /* mod declara os próprios multiplicadores e coop já tem
     o balanceamento declarado dele (+35% de vida): pressão
     adaptativa desligada pra não somar ajuste escondido */
  return !runIsolated()&&
    pressureEnabledFor(runMode,!!runChallenge,tutorialRun);
}
function currentPressureLevel(){
  if(!pressureActive())return 0;
  if(mode!=="playing"&&mode!=="paused"&&mode!=="shop")return 0;
  return pressureState.level;
}
function resetPressure(){
  pressureState.level=0;pressureState.nextEvalAt=0;
  pressureState.damageEvents=[];pressureState.killEvents=[];
  pressureState.announced=0;
  pressureState.minLevel=0;pressureState.maxLevel=0;
}
function notePressureDamage(amount){
  if(!pressureActive()||mode!=="playing")return;
  var dmg=+amount;
  if(!isFinite(dmg)||dmg<=0)return;
  pressureState.damageEvents.push([runTime,dmg]);
  pressureState.damageEvents=pressurePruneEvents(
    pressureState.damageEvents,runTime);
}
function notePressureKill(){
  if(!pressureActive()||mode!=="playing")return;
  pressureState.killEvents.push([runTime,1]);
  pressureState.killEvents=pressurePruneEvents(
    pressureState.killEvents,runTime);
}
/* avaliação a cada evalSeconds de tempo de partida: alvo pelas
   regras puras, passo limitado, aviso no feed só ao cruzar a
   faixa declarada (±announceAt) — entrar/sair é visível, sem
   spam e sem tocar pontos nem a dificuldade escolhida */
function updatePressure(){
  if(!pressureActive()||mode!=="playing")return;
  if(runTime<pressureState.nextEvalAt)return;
  pressureState.nextEvalAt=runTime+CONFIG.pressure.evalSeconds;
  pressureState.damageEvents=pressurePruneEvents(
    pressureState.damageEvents,runTime);
  pressureState.killEvents=pressurePruneEvents(
    pressureState.killEvents,runTime);
  var windowSeconds=CONFIG.pressure.windowSeconds;
  var target=pressureTarget({
    hpFrac:player.maxHp>0?player.hp/player.maxHp:1,
    damageRecent:pressureWindowSum(
      pressureState.damageEvents,runTime,windowSeconds),
    killsPerMin:pressureWindowSum(
      pressureState.killEvents,runTime,windowSeconds)*
      60/windowSeconds,
    runSeconds:runTime,wave:wave});
  pressureState.level=pressureStep(pressureState.level,target);
  pressureState.minLevel=Math.min(
    pressureState.minLevel,pressureState.level);
  pressureState.maxLevel=Math.max(
    pressureState.maxLevel,pressureState.level);
  var zone=pressureState.level>=CONFIG.pressure.announceAt?1
    :(pressureState.level<=-CONFIG.pressure.announceAt?-1:0);
  if(zone!==0&&zone!==pressureState.announced){
    feed(zone>0
      ?"📈 <b>Pressão da arena "+pressureLabel(pressureState.level)+
        "</b>: próximos bugs até +10% de vida e dano — pontos e "+
        "dificuldade escolhida intactos (detalhe na pausa)"
      :"📉 <b>Alívio da arena "+pressureLabel(pressureState.level)+
        "</b>: próximos bugs até −10% de vida e dano — pontos e "+
        "dificuldade escolhida intactos (detalhe na pausa)");
  }
  pressureState.announced=zone;
}
var committedRunToken=-1;
/* dash e pulo duplo (v1.1.0): tempos em gameTime (pausa/loja congelam
   duração e cooldown junto do resto do jogo). airJumpAvailable é
   rearmado ao tocar o chão; shiftDashArmed marca o toque no Shift
   que ainda pode virar dash ao soltar (segurar = correr). */
var dashUntil=0,dashReadyAt=0,dashDirX=0,dashDirZ=-1,dashWasActive=false;
var dashHudCooling=false,airJumpAvailable=true;
/* corpo a corpo (v1.1.1): tempos em gameTime, como o dash —
   pausa/loja congelam golpe e cooldown juntos */
var meleeReadyAt=0,meleeSwingUntil=0;
var shiftDownAt=0,shiftDashArmed=false;
var keys={};
var raycaster=new THREE.Raycaster();
/* item 15 (v1.2.0): alvos de tiro fundidos viram proxies na
   layer 1 (invisíveis pra câmera); o raycast precisa enxergá-la */
raycaster.layers.enable(CONFIG.batch.proxyLayer);
/* Item 8 do checklist (v1.1.2) — temporários reutilizáveis dos
   caminhos quentes, cada um com UM dono por vez (reentrância:
   função que chama outra não compartilha temporário vivo):
   - tmpV: updateEnemies (toT, vivo durante as chamadas do laço;
     quem ele chama usa hotV3-5/scalares, nunca tmpV)
   - hotV0/hotV1/hotV2: updateEnemies (frente da câmera, direção
     ao jogador e direção ao inimigo da esquiva)
   - hotV3/hotV4/hotV5: fireEnemyOrb (origem, alvo, direção)
   - hotV6/hotV7: applyAimAssist (frente e direção ao candidato)
   - shotX: tryShoot (boca da arma, direção do pellet, fim do
     traçante e normal do impacto; damageEnemy/spawnTracer/
     spawnScorch consomem na hora, sem guardar referência)
   - explodeX/meleeX/casingX/grenadeDirV/damagePointV: idem nos
     seus donos. Vetor que vira estado de entidade (velocidade de
     granada/pamonha) continua nascendo novo: é do projétil, não
     temporário — pool disso é o item 13 do checklist. */
var tmpV=new THREE.Vector3();
var hotV0=new THREE.Vector3(),hotV1=new THREE.Vector3(),hotV2=new THREE.Vector3(),hotV3=new THREE.Vector3(),
  hotV4=new THREE.Vector3(),hotV5=new THREE.Vector3(),hotV6=new THREE.Vector3(),hotV7=new THREE.Vector3();
var shotMuzzleV=new THREE.Vector3(),shotDirV=new THREE.Vector3(),
  shotEndV=new THREE.Vector3(),shotNormalV=new THREE.Vector3();
var explodePosV=new THREE.Vector3(),explodeDirV=new THREE.Vector3(),
  explodePointV=new THREE.Vector3();
var meleeDirV=new THREE.Vector3(),meleePointV=new THREE.Vector3();
var casingLocalV=new THREE.Vector3(),casingVelV=new THREE.Vector3();
var grenadeDirV=new THREE.Vector3(),damagePointV=new THREE.Vector3();
var glassPointV=new THREE.Vector3();
/* laser de mira do atirador (v1.2.8): temporários próprios,
   consumidos na hora pelo spawnTracer */
var sniperLaserFromV=new THREE.Vector3(),sniperLaserToV=new THREE.Vector3();
/* rascunhos de lista do tiro: alvos do disparo (cache do cenário +
   malhas dos inimigos, montado 1x por disparo, nunca por pellet),
   acertos do raycaster e inimigos já perfurados pelo sniper */
var shotTargetsScratch=[],shotHitsScratch=[],shotPiercedScratch=[];

/* ----- 12.1 · HUD, feed e banner ----- */
function curW(){return weapons[curWeapon];}
function fmt(n){return n.toLocaleString("pt-BR");}
function fmtTime(sec){
  sec=Math.max(0,Math.floor(sec));
  var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;
  var mm=(m<10?"0":"")+m,ss=(s<10?"0":"")+s;
  return h>0?h+":"+mm+":"+ss:m+":"+ss;
}
/* Item 7 do checklist (v1.1.0) — HUD orientado a mudanças:
   elementos resolvidos uma vez (HUD_EL) e escrita no DOM só quando
   o valor muda (hudCache = último valor escrito por chave). Quem
   mexe num elemento cacheado por fora daqui precisa usar os mesmos
   helpers, senão o cache dessincroniza do DOM. */
var HUD_EL={
  hpNum:$("hpNum"),hpMax:$("hpMax"),hpBar:$("hpBar"),lowHp:$("lowHp"),
  techPortrait:$("techPortrait"),turboTag:$("turboTag"),
  hudCoop:$("hudCoop"),coopHpNum:$("coopHpNum"),
  coopHpBar:$("coopHpBar"),coopState:$("coopState"),
  waveNum:$("waveNum"),enemiesLeft:$("enemiesLeft"),
  scoreNum:$("scoreNum"),comboNum:$("comboNum"),
  weaponName:$("weaponName"),weaponRole:$("weaponRole"),
  scoreLbl:$("scoreLbl"),ammoNum:$("ammoNum"),
  ammoReserve:$("ammoReserve"),reloadHint:$("reloadHint"),
  grenadeNum:$("grenadeNum"),grenadePips:$("grenadePips"),
  abilityBar:$("abilityBar"),
  abilityPct:$("abilityPct"),dashBar:$("dashBar"),dashState:$("dashState"),
  btnDash:$("btnDash"),missionTitle:$("missionTitle"),
  missionDesc:$("missionDesc"),bossBarWrap:$("bossBarWrap"),
  bossName:$("bossName"),bossBar:$("bossBar"),
  feed:$("feed"),banner:$("banner"),bannerTitle:$("bannerTitle"),
  bannerSub:$("bannerSub"),chT:$("chT"),chB:$("chB"),chL:$("chL"),
  chR:$("chR"),crosshair:$("crosshair"),scopeOv:$("scopeOv"),
  dmgVin:$("dmgVin"),healVin:$("healVin"),diagOv:$("diagOv"),
  interactPrompt:$("interactPrompt"),btnInteract:$("btnInteract"),
  tutorialTip:$("tutorialTip"),tutorialStep:$("tutorialStep"),
  tutorialText:$("tutorialText"),tutorialBar:$("tutorialBar"),
  edgeMarkers:[$("edgeMarker0"),$("edgeMarker1"),$("edgeMarker2"),
    $("edgeMarker3"),$("edgeMarker4"),$("edgeMarker5"),
    $("edgeMarker6")],
  slots:[$("slot0"),$("slot1"),$("slot2"),$("slot3"),$("slot4"),$("slot5")]
};
var hudCache={};
function hudText(key,el,value){
  value=String(value);
  if(hudCache[key]!==value){hudCache[key]=value;el.textContent=value;}
}
function hudHTML(key,el,value){
  if(hudCache[key]!==value){hudCache[key]=value;el.innerHTML=value;}
}
function hudClass(key,el,value){
  if(hudCache[key]!==value){hudCache[key]=value;el.className=value;}
}
function hudStyle(key,el,prop,value){
  value=String(value);
  if(hudCache[key]!==value){hudCache[key]=value;el.style[prop]=value;}
}
function hudToggle(key,el,cls,on){
  on=!!on;
  if(hudCache[key]!==on){hudCache[key]=on;el.classList.toggle(cls,on);}
}
function feed(html){
  var item=document.createElement("div");
  item.className="feedItem";item.innerHTML=html;
  HUD_EL.feed.appendChild(item);
  while(HUD_EL.feed.children.length>4)
    HUD_EL.feed.removeChild(HUD_EL.feed.firstChild);
  setTimeout(function(){if(item.parentNode)item.parentNode.removeChild(item);},2600);
}
var bannerTimeout=null;
function showBanner(title,sub,ms){
  hudText("bannerTitle",HUD_EL.bannerTitle,title);
  hudText("bannerSub",HUD_EL.bannerSub,sub||"");
  HUD_EL.banner.classList.add("on");
  if(bannerTimeout)clearTimeout(bannerTimeout);
  bannerTimeout=setTimeout(function(){
    HUD_EL.banner.classList.remove("on");},ms||2400);
}
/* Conquistas ao vivo (v1.2.7, item 40): monta a prova com a vida
   inteira + partida em curso e desbloqueia o que cruzou o alvo.
   Depois do commitRunStats a partida já foi fundida, então os
   contadores somáveis da run entram zerados (sem contar duas
   vezes); máximos/uniões são idempotentes. Toast discreto em fila,
   um por vez, sem bloquear entrada nem cobrir a mira. */
function achievementRunContext(){
  var committed=committedRunToken===runToken;
  return{lifetime:settings.lifetime,
    bestByDifficulty:settings.bestByDifficulty,
    survivalRankByDifficulty:settings.survivalRankByDifficulty,
    dailyBestByDifficulty:settings.dailyBestByDifficulty,
    skinOwned:settings.skinOwned,
    run:{kills:committed?0:kills,
      headshots:committed?0:headshots,
      bestCombo:comboState.best,wave:wave,
      bossKills:committed?0:runBossKills,
      wavesCleared:committed?0:runWavesCleared,
      maps:runMapsVisited,mode:runMode,
      difficulty:runDifficulty,
      playSeconds:committed?0:Math.floor(runTime)}};
}
var achToastQueue=[],achToastTimer=null;
function showNextAchToast(){
  if(achToastTimer||!achToastQueue.length)return;
  var def=achToastQueue.shift();
  var box=$("achToast");
  if(!box)return;
  box.innerHTML="";
  var card=document.createElement("div");
  card.className="achToastCard";
  var icon=document.createElement("div");
  icon.className="achIcon";icon.textContent=def.icon;
  var texts=document.createElement("div");
  var kicker=document.createElement("div");
  kicker.className="achToastKicker";
  kicker.textContent="CONQUISTA DESBLOQUEADA";
  var name=document.createElement("div");
  name.className="achToastName";name.textContent=def.name;
  var desc=document.createElement("div");
  desc.className="achToastDesc";desc.textContent=def.desc;
  texts.appendChild(kicker);texts.appendChild(name);
  texts.appendChild(desc);
  card.appendChild(icon);card.appendChild(texts);
  box.appendChild(card);
  box.classList.add("on");
  achToastTimer=setTimeout(function(){
    box.classList.remove("on");
    achToastTimer=setTimeout(function(){
      achToastTimer=null;showNextAchToast();
    },260);
  },CONFIG.achievements.toastMs);
}
function checkAchievements(){
  /* tutorial jogável (v1.4.0): treino não desbloqueia nada;
     partida com mod (v1.5.0) também não desbloqueia */
  if(typeof tutorialRun!=="undefined"&&tutorialRun)return[];
  if(typeof runIsolated==="function"&&runIsolated()&&
     (mode==="playing"||mode==="paused"||mode==="shop"||
      mode==="over"))return[];
  var result=evaluateAchievements(settings.achievements,
    achievementRunContext(),Date.now());
  if(!result.newly.length)return result.newly;
  settings.achievements=result.unlocked;
  saveSettings();
  result.newly.forEach(function(def){achToastQueue.push(def);});
  showNextAchToast();
  if(mode==="menu"&&typeof renderProfile==="function")
    renderProfile();
  return result.newly;
}
/* Mini tutorial (v1.2.2, item 31) + tutorial jogável
   (v1.4.0): estado e avanço puros/testáveis
   (tutorialCreateState/tutorialAdvanceState); quem lê o jogo é
   updateTutorial (entrada de movimento) e tutorialNote (ações:
   atirar, acertar alvo, recarregar, dash, cafezinho, trocar de
   arma — chamadas nos donos de cada ação, então PC, toque e
   controle contam igual). As dicas mostram as teclas/botões
   ATUAIS do jogador (rebind e mobile).
   - Mini (primeira partida): 5 dicas, ação feita antes da dica
     já conta, dica expira sozinha e dá pra pular.
   - Guiado (tutorialRun, botão no menu): 6 passos na arena com
     alvos de treino, passo NÃO expira (só cumpre ou pula o
     tutorial inteiro), cada passo prepara o palco (pente pela
     metade pra recarregar, dash pronto, café cheio) e nada
     toca recorde/ranking/lifetime/conquistas/replay — os
     guardas ficam nos donos (addScore, damagePlayer,
     commitRunStats, killEnemy de alvo, updateWaves...).
   Pausa/loja congelam (update só no "playing"); morrer ou
   voltar ao menu no mini esconde sem marcar tutorialDone. */
var tutorialRun=false;
function tutorialStepsFor(touch,bindings,guided){
  /* v1.3.0: as dicas mostram as teclas ATUAIS do jogador */
  var b=sanitizeKeyBindings(bindings);
  var moveKeys=escapeHTML(keyLabel(b.forward)+keyLabel(b.left)+
    keyLabel(b.back)+keyLabel(b.right));
  var reloadKey=escapeHTML(keyLabel(b.reload));
  var sprintKey=escapeHTML(keyLabel(b.sprint));
  var abilityKey=escapeHTML(keyLabel(b.ability));
  if(guided)return [
    {id:"move",text:touch
      ?"<b>Joystick</b> pra mover pela arena de treino"
      :"<b>"+moveKeys+"</b> pra mover pela arena de treino"},
    {id:"aimShoot",text:touch
      ?"Arraste a tela pra <b>mirar</b> e <b>◎ ATIRAR</b> num alvo de treino à frente"
      :"Mova o <b>mouse</b> pra mirar e <b>clique</b> num alvo de treino à frente"},
    {id:"reload",text:touch
      ?"Botão <b>↻ RECAR.</b> recarrega — o pente ficou pela metade pra treinar"
      :"<kbd>"+reloadKey+"</kbd> recarrega — o pente ficou pela metade pra treinar"},
    {id:"dash",text:touch
      ?"Botão <b>⚡ DASH</b> pra escapar de um bote"
      :"Toque <kbd>"+sprintKey+"</kbd> (solte rápido) pra <b>dash</b> — segurar é correr"},
    {id:"coffee",text:touch
      ?"Botão <b>☕ LENTO</b>: cafezinho de 16GB em câmera lenta"
      :"<kbd>"+abilityKey+"</kbd> cafezinho de 16GB: câmera lenta pra respirar"},
    {id:"swap",text:touch
      ?"Botão <b>⇄ ARMA</b> troca de arma — o papel dela aparece no HUD"
      :"<kbd>1</kbd>–<kbd>6</kbd> ou <b>roda do mouse</b> troca de arma — o papel dela aparece no HUD"}
  ];
  return [
    {id:"move",text:touch
      ?"<b>Joystick</b> pra mover · arraste a tela pra mirar"
      :"<b>"+moveKeys+"</b> pra mover · <b>mouse</b> pra mirar"},
    {id:"shoot",text:touch
      ?"Botão <b>◎ ATIRAR</b> pra atirar nos bugs"
      :"<b>Clique</b> pra atirar nos bugs"},
    {id:"reload",text:touch
      ?"Botão <b>↻ RECAR.</b> recarrega a arma"
      :"<kbd>"+reloadKey+"</kbd> recarrega a arma"},
    {id:"dashCoffee",text:touch
      ?"<b>⚡ DASH</b> pra escapar · <b>☕ LENTO</b> cafezinho = câmera lenta"
      :"Toque <kbd>"+sprintKey+"</kbd> pra <b>dash</b> · <kbd>"+
        abilityKey+"</kbd> cafezinho = câmera lenta"},
    {id:"swap",text:touch
      ?"Botão <b>⇄ ARMA</b> troca de arma — papel e números no HUD"
      :"<kbd>1</kbd>–<kbd>6</kbd>/roda troca de arma — papel e números no HUD"}
  ];
}
function tutorialCreateState(guided){
  return{active:false,guided:!!guided,index:0,stepTime:0,
    moveTime:0,lookAmount:0,elapsed:0,
    flags:{shoot:false,target:false,reload:false,dash:false,
      coffee:false,swap:false}};
}
function tutorialStepSatisfied(state,stepId){
  if(stepId==="move")
    return state.moveTime>=CONFIG.tutorial.moveSeconds;
  if(stepId==="shoot")return !!state.flags.shoot;
  if(stepId==="aimShoot")
    return !!state.flags.target&&
      state.lookAmount>=CONFIG.tutorial.lookRadians;
  if(stepId==="reload")return !!state.flags.reload;
  if(stepId==="dash")return !!state.flags.dash;
  if(stepId==="coffee")return !!state.flags.coffee;
  if(stepId==="dashCoffee")
    return !!(state.flags.dash||state.flags.coffee);
  if(stepId==="swap")return !!state.flags.swap;
  return false;
}
/* avança o relógio da dica; devolve "advanced", "finished" ou
   null. Guiado não expira: sem cumprir, fica no passo (pular é
   sair do tutorial inteiro, nunca travar o jogador). */
function tutorialAdvanceState(state,dt,steps){
  if(!state.active||state.index>=steps.length)return null;
  state.stepTime+=dt;state.elapsed+=dt;
  var satisfied=tutorialStepSatisfied(state,steps[state.index].id);
  if(!((satisfied&&state.stepTime>=CONFIG.tutorial.minStepSeconds)||
       (!state.guided&&
        state.stepTime>=CONFIG.tutorial.stepSeconds)))
    return null;
  state.index++;
  state.stepTime=0;
  if(state.index>=steps.length){state.active=false;return "finished";}
  return "advanced";
}
/* passo guiado começa limpo: ação feita no passo anterior não
   cumpre o próximo sem o jogador perceber o que aprendeu */
function tutorialPrepareState(state,steps){
  var step=steps[state.index];
  if(!step)return null;
  if(step.id==="move")state.moveTime=0;
  if(step.id==="aimShoot"){
    state.flags.target=false;state.lookAmount=0;}
  if(step.id==="reload")state.flags.reload=false;
  if(step.id==="dash")state.flags.dash=false;
  if(step.id==="coffee")state.flags.coffee=false;
  if(step.id==="swap")state.flags.swap=false;
  return step.id;
}
var tutorial=tutorialCreateState();
function renderTutorial(){
  var steps=tutorialStepsFor(isTouch,settings.keyBindings,
    tutorial.guided);
  if(!tutorial.active||tutorial.index>=steps.length){
    HUD_EL.tutorialTip.classList.remove("on");
    return;
  }
  hudText("tutorialStep",HUD_EL.tutorialStep,
    (tutorial.guided?"TUTORIAL JOGÁVEL · SEM RECORDE · "
      :"MINI TUTORIAL · ")+
    (tutorial.index+1)+"/"+steps.length);
  hudHTML("tutorialText",HUD_EL.tutorialText,steps[tutorial.index].text);
  hudStyle("tutorialBarW",HUD_EL.tutorialBar,"width","0%");
  HUD_EL.tutorialTip.classList.add("on");
}
function startTutorial(guided){
  tutorial=tutorialCreateState(guided);
  tutorial.active=true;
  if(guided)tutorialPrepareState(tutorial,
    tutorialStepsFor(isTouch,settings.keyBindings,true));
  renderTutorial();
}
function stopTutorial(markDone){
  tutorial.active=false;
  HUD_EL.tutorialTip.classList.remove("on");
  if(markDone&&!settings.tutorialDone){
    settings.tutorialDone=true;
    saveSettings();
    syncTutorialButtons();
  }
}
function tutorialNote(action){
  if(tutorial.active)tutorial.flags[action]=true;
}
function tutorialNoteLook(amount){
  if(tutorial.active&&isFinite(amount))
    tutorial.lookAmount+=Math.abs(amount);
}
/* alvos de treino do guiado: bugs/bot parados que não atacam
   (updateEnemies pula a IA deles) e não valem ponto/abate */
function spawnTutorialTarget(def){
  var e=spawnEnemy(def.type,null,{x:def.x,z:def.z,map:0});
  e.tutorialTarget=true;
  e.state="active";e.spawnT=1;
  e.group.scale.setScalar(e.scaleF||1);
  e.speed=0;e.role="tutorial";
  e.hp=e.maxHp=CONFIG.tutorial.targetHp;
  e.attackCd=999;e.shootCd=999;
  e.group.rotation.y=Math.atan2(player.pos.x-e.pos.x,
    player.pos.z-e.pos.z);
  updateEnemyBar(e);
  return e;
}
function tutorialTargetsAlive(){
  var n=0;
  for(var i=0;i<enemies.length;i++)
    if(enemies[i].tutorialTarget&&enemies[i].state!=="dying")n++;
  return n;
}
function ensureTutorialTargets(){
  if(tutorialTargetsAlive()>0)return 0;
  var made=0;
  CONFIG.tutorial.targets.forEach(function(def){
    spawnTutorialTarget(def);made++;});
  return made;
}
/* prepara o palco do passo guiado (só treino: pente, dash e
   café são repostos pra ação ensinada estar sempre possível) */
function prepareTutorialStep(stepId){
  if(stepId==="aimShoot"||stepId==="swap")
    ensureTutorialTargets();
  if(stepId==="reload"){
    var w=curW();
    w.reserve=Math.max(w.reserve,w.mag);
    if(w.ammo>=w.mag)
      w.ammo=Math.max(1,Math.floor(w.mag/2));
    reloadingUntil=0;
  }
  if(stepId==="dash")dashReadyAt=0;
  if(stepId==="coffee"){
    abilityCharge=100;slowmoUntil=0;slowmoWasActive=false;
    $("slowVin").style.opacity="0";
  }
  updateHUD();
}
function updateTutorial(dt){
  if(!tutorial.active||mode!=="playing")return;
  var steps=tutorialStepsFor(isTouch,settings.keyBindings,
    tutorial.guided);
  if(steps[tutorial.index]&&steps[tutorial.index].id==="move"&&
     movementInput().len>0.25)
    tutorial.moveTime+=dt;
  var result=tutorialAdvanceState(tutorial,dt,steps);
  if(result==="finished"){
    if(tutorial.guided)finishTutorialRun();
    else{
      stopTutorial(true);
      feed("✓ <b>Tutorial concluído</b> — bom plantão, técnico!");
    }
  }else if(result==="advanced"){
    if(tutorial.guided){
      var stepId=tutorialPrepareState(tutorial,steps);
      prepareTutorialStep(stepId);
      AudioSys.pickup(player.pos);
    }
    renderTutorial();
  }else if(tutorial.guided){
    /* barra do guiado = progresso dos passos, não relógio */
    hudStyle("tutorialBarW",HUD_EL.tutorialBar,"width",
      clamp(tutorial.index/steps.length*100,0,100).toFixed(1)+"%");
  }else{
    hudStyle("tutorialBarW",HUD_EL.tutorialBar,"width",
      clamp(tutorial.stepTime/CONFIG.tutorial.stepSeconds*100,
        0,100).toFixed(1)+"%");
  }
}
function updateHUD(){
  hudText("hpNum",HUD_EL.hpNum,Math.max(0,Math.ceil(player.hp)));
  hudText("hpMax",HUD_EL.hpMax,"/ "+player.maxHp);
  var pct=clamp(player.hp/player.maxHp*100,0,100);
  hudStyle("hpBarW",HUD_EL.hpBar,"width",pct.toFixed(1)+"%");
  hudClass("hpBarC",HUD_EL.hpBar,player.hp<=30?"low":"");
  hudClass("lowHpC",HUD_EL.lowHp,
    player.hp<=30&&mode==="playing"?"on":"");
  /* retrato reage à vida baixa sem apagar o flash de dano (.hurt) */
  hudToggle("portraitLow",HUD_EL.techPortrait,"low",
    player.hp<=CONFIG.portrait.lowHp&&mode==="playing");
  hudClass("turboC",HUD_EL.turboTag,gameTime<turboUntil?"on":"");
  /* coop local (v1.5.2): placa do P2 só existe em partida
     coop; fora dela fica oculta e o HUD solo não muda */
  if(HUD_EL.hudCoop){
    var coopOn=runCoopActive()&&
      (mode==="playing"||mode==="paused"||mode==="shop");
    hudStyle("coopDisplay",HUD_EL.hudCoop,"display",
      coopOn?"block":"none");
    if(coopOn&&typeof coopP2!=="undefined"){
      hudText("coopHpNum",HUD_EL.coopHpNum,
        Math.max(0,Math.ceil(coopP2.hp)));
      hudStyle("coopHpBarW",HUD_EL.coopHpBar,"width",
        clamp(coopP2.hp/coopP2.maxHp*100,0,100).toFixed(1)+"%");
      hudClass("coopHpBarC",HUD_EL.coopHpBar,
        coopP2.downed||coopP2.hp<=30?"low":"");
      hudText("coopState",HUD_EL.coopState,coopP2.downed
        ?"CAÍDO · volta em "+Math.ceil(coopP2.downT)+
          "s (chega perto pra reviver rápido)"
        :(gameTime<coopP2.invulnUntil?"DE VOLTA · protegido"
          :"setas movem · . atira · / dash"));
    }
  }
  var left=spawnQueue.length+pendingSplits.length;
  for(var ei=0;ei<enemies.length;ei++)
    if(enemies[ei].state!=="dying")left++;
  /* objetivo sempre legível (v1.3.9): capítulo (História) + onda
     + evento + modo/dificuldade numa linha, restantes ou
     intermissão na outra — texto puro, sem innerHTML */
  var objective=objectiveHudLines({runMode:runMode,wave:wave,
    chapter:runStoryChapter,chapters:STORY_CHAPTERS.length,
    eventIcon:currentWaveEvent?currentWaveEvent.icon:"",
    eventShort:currentWaveEvent?currentWaveEvent.short:"",
    difficultyName:runDifficulty!=="normal"
      ?difficultyDef(runDifficulty).name:"",
    left:left,intermission:intermission});
  /* tutorial jogável (v1.4.0): objetivo é o passo, sem onda
     nem recorde — a placa diz isso em vez de fingir partida */
  if(tutorialRun){
    var tutSteps=tutorialStepsFor(isTouch,
      settings.keyBindings,true);
    objective={headline:"🎓 TUTORIAL JOGÁVEL",
      detail:tutorial.active
        ?"PASSO "+(tutorial.index+1)+"/"+tutSteps.length+
          " · SEM RECORDE"
        :"TREINO CONCLUÍDO · SEM RECORDE"};
  }
  hudText("waveNum",HUD_EL.waveNum,objective.headline);
  hudText("enemiesLeft",HUD_EL.enemiesLeft,objective.detail);
  hudText("scoreLbl",HUD_EL.scoreLbl,
    tutorialRun?"TREINO · SEM PONTOS":"PONTOS");
  hudText("scoreNum",HUD_EL.scoreNum,fmt(score));
  hudText("comboNum",HUD_EL.comboNum,
    comboState.count>=2
      ?("COMBO x"+comboMultiplier()+" · "+comboState.count+" seguidos"):"");
  var w=curW();
  /* efeito visível no HUD (v1.2.9): total de upgrades da arma e
     contagem da arma rara ao lado do nome; expiração da rara é
     conferida aqui (tick do HUD) e devolve o visual da skin */
  updateRareWeapon();
  var upTotal=weaponUpgradeTotal(weaponUpgrades[w.kind]);
  var rareLeft=rareWeaponActive(rareWeapon,gameTime,w.kind)
    ?Math.ceil(rareWeapon.until-gameTime):0;
  hudText("weaponName",HUD_EL.weaponName,w.name+
    (upTotal>0?" +"+upTotal:"")+
    (rareLeft>0?" ★ RARA "+rareLeft+"s":""));
  /* função clara por arma (v1.4.0): papel + números comparáveis
     da arma equipada, atualiza na troca (swap chama updateHUD) */
  if(HUD_EL.weaponRole)
    hudText("weaponRole",HUD_EL.weaponRole,
      weaponRoleSummary(weaponDefForKind(w.kind),
        weaponUpgrades[w.kind]).compact);
  hudText("ammoNum",HUD_EL.ammoNum,w.ammo);
  hudClass("ammoC",HUD_EL.ammoNum,"mono"+(w.ammo===0?" empty":""));
  hudText("ammoReserve",HUD_EL.ammoReserve,"/ "+w.reserve);
  hudText("reloadHint",HUD_EL.reloadHint,
    gameTime<reloadingUntil?"RECARREGANDO…"
    :(w.ammo===0?(w.reserve>0?"SEM MUNIÇÃO — RECARREGUE ("+keyLabel(settings.keyBindings.reload)+")":"SEM MUNIÇÃO! PEGUE UM CAFÉ 16GB")
      :(w.ammo<=Math.ceil(w.mag*0.25)?"MUNIÇÃO BAIXA":"")));
  var slotLabels=["1 RIFLE","2 ESC","3 PIST","4 SMG","5 SNIPER","6 PAM"];
  for(var si=0;si<6;si++){
    if(!HUD_EL.slots[si])continue;
    hudClass("slot"+si,HUD_EL.slots[si],
      "wslot"+(curWeapon===si?" active":""));
    var slotTotal=weaponUpgradeTotal(
      weaponUpgrades[weapons[si].kind]);
    hudText("slotLbl"+si,HUD_EL.slots[si],slotLabels[si]+
      (slotTotal>0?" +"+slotTotal:"")+
      (rareWeaponActive(rareWeapon,gameTime,weapons[si].kind)
        ?" ★":""));
  }
  hudText("grenadeNum",HUD_EL.grenadeNum,grenades);
  hudText("grenadePips",HUD_EL.grenadePips,
    grenades>0?"●".repeat(Math.min(grenades,3))+(grenades>3?"+":""):"—");
  var abPct=clamp(Math.round(abilityCharge),0,100);
  hudStyle("abilityBarW",HUD_EL.abilityBar,"width",abPct+"%");
  hudClass("abilityBarC",HUD_EL.abilityBar,abilityCharge>=40?"ready":"");
  hudText("abilityPct",HUD_EL.abilityPct,
    gameTime<slowmoUntil?"LENTO!":(abPct+"%"));
  /* cooldown do dash: barra + texto; o loop chama updateHUD() na
     transição pra "pronto", sem esperar o próximo tick do HUD */
  var dashRemain=Math.max(0,dashReadyAt-gameTime);
  var noDash=isDailyRule("nodash"); /* desafio sem dash (v1.1.4) */
  dashHudCooling=!noDash&&dashRemain>0;
  var dashPct=noDash?0:(dashRemain<=0?100
    :clamp((1-dashRemain/CONFIG.dash.cooldownSeconds)*100,0,100));
  hudStyle("dashBarW",HUD_EL.dashBar,"width",dashPct.toFixed(1)+"%");
  hudClass("dashBarC",HUD_EL.dashBar,
    !noDash&&dashRemain<=0?"ready":"");
  hudText("dashState",HUD_EL.dashState,
    noDash?"SEM DASH":(dashRemain<=0?"PRONTO":dashRemain.toFixed(1)+"s"));
  hudToggle("btnDashCooling",HUD_EL.btnDash,"cooling",
    noDash||dashRemain>0);
  updateMissionHUD();
  updateBossBar();
  updateChallengeHud(); /* meta do desafio (v1.3.2) */
}
function comboMultiplier(){
  return clamp(1+Math.floor(comboState.count/3),1,5);
}
/* Arma rara do chefão (v1.2.9, item 44): turbina a arma equipada
   na coleta por CONFIG.rareWeapon.durationSeconds. Trocar de
   arma não cancela (vale ao voltar dentro do prazo); coletar
   outro núcleo renova na arma equipada da hora. No desafio
   "Chave e granada" não há tiro, então o núcleo vira granadas
   + cafezinho em vez de um buff inútil. */
function activateRareWeapon(pickupPos){
  var w=curW();
  if(isDailyRule("melee")){
    grenades+=2;abilityCharge=100;
    feed("★ Núcleo raro virou <b>+2 granadas e café cheio</b> (hoje é sem tiros)");
    AudioSys.missionDone();
    updateHUD();
    return false;
  }
  rareWeapon={kind:w.kind,
    until:gameTime+CONFIG.rareWeapon.durationSeconds};
  refreshWeaponTints();
  showBanner("★ ARMA RARA ★",w.name+" · DANO +60% · CADÊNCIA +20% · "+
    CONFIG.rareWeapon.durationSeconds+"s",2400);
  feed("★ <b>Arma rara ativa:</b> "+w.name+" dourada por "+
    CONFIG.rareWeapon.durationSeconds+"s");
  AudioSys.missionDone();AudioSys.pickup(pickupPos);
  vibrate([30,40,30],true);
  updateHUD();
  return true;
}
function updateRareWeapon(){
  if(!rareWeapon.kind||mode!=="playing")return false;
  if(gameTime<rareWeapon.until)return false;
  rareWeapon={kind:"",until:0};
  refreshWeaponTints();
  feed("★ A arma rara <b>acabou</b> — de volta ao normal, técnico");
  return true;
}
/* hit-stop (v1.2.3, item 32): só em partida e sem reduced-motion;
   o loop escala o dt enquanto performance.now() < hitStopUntil */
function triggerHitStop(kind){
  if(mode!=="playing")return 0;
  var ms=hitStopMsFor(kind,reducedMotion);
  if(ms>0)hitStopUntil=hitStopUntilAfter(
    hitStopUntil,performance.now(),ms,CONFIG.hitstop.maxMs);
  return ms;
}
function addScore(base,label){
  /* tutorial jogável (v1.4.0): treino não pontua, nem feed */
  if(typeof tutorialRun!=="undefined"&&tutorialRun)return 0;
  var pts=Math.round(base*comboMultiplier()*
    (isDailyRule("fast")?CONFIG.daily.fastScoreMul:1)*
    modMultiplier("score"));
  score+=pts;
  if(label)feed(label+" <b>+"+fmt(pts)+"</b>");
  return pts;
}

