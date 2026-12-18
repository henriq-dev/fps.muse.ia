/* ============ 21 · FLUXO DO JOGO ============ */
var pointerLocked=false,lockWasActive=false,suppressLockPause=false;
/* o 1º mousemove após adquirir o Pointer Lock pode vir com um salto
   gigante (movementX/Y espúrio): ele é ignorado, e os seguintes são
   limitados a ±150 antes da sensibilidade (v1.0.1) */
var ignoreNextLockMove=false;
function requestLock(){
  if(isTouch)return;
  try{
    var p=renderer.domElement.requestPointerLock&&
      renderer.domElement.requestPointerLock();
    if(p&&p.catch)p.catch(function(){/* sem lock: arrastar pra mirar */});
  }catch(e){/* idem */}
}
function exitLock(){
  suppressLockPause=true;
  if(document.exitPointerLock)document.exitPointerLock();
  setTimeout(function(){suppressLockPause=false;},350);
}
document.addEventListener("pointerlockchange",function(){
  pointerLocked=document.pointerLockElement===renderer.domElement;
  /* rearme a cada aquisição do lock (sair e voltar também) */
  if(pointerLocked)ignoreNextLockMove=true;
  if(!pointerLocked&&lockWasActive&&mode==="playing"&&!suppressLockPause){
    pauseGame();
  }
  lockWasActive=pointerLocked;
});
function clearEntities(){
  enemies.slice().forEach(removeEnemy);
  enemies=[];menuActors=[];
  clearProjectiles();clearPickups();
  spawnQueue=[];pendingSplits=[];
  currentWaveEvent=null;waveQueueTotal=0;waveSpawned=0;
}
function resetGame(){
  runToken++;
  clearEntities();
  clearFriendlyProjectiles();
  currentMap=0;mapOverride=null;mission=null;
  applyMapVisibility();
  player.pos.set(0,0,13.8);player.velY=0;player.velX=0;player.velZ=0;
  player.yaw=0;player.pitch=0;player.maxHp=100;player.hp=100;player.onGround=true;
  damageGraceUntil=0;
  weapons.forEach(function(w,i){
    w.ammo=WEAPON_DEFS[i].ammo;w.reserve=WEAPON_DEFS[i].reserve;
  });
  curWeapon=0;
  weaponModels.forEach(function(m,i){m.group.visible=i===0;});
  firing=false;fireHeld=false;adsHeld=false;adsAmount=0;
  clearShotBuffer();
  reloadingUntil=0;swapUntil=0;recoil=0;recoilPitch=0;shake=0;turboUntil=0;
  grenades=3;abilityCharge=35;slowmoUntil=0;slowmoWasActive=false;
  /* história (v1.3.1): retomar capítulo desbloqueado começa com
     carga proporcional; capítulo 1 é a carga histórica exata */
  var storyLoadout=runMode==="story"
    ?storyStartLoadout(runStoryChapter):null;
  if(storyLoadout){
    grenades=storyLoadout.grenades;
    abilityCharge=storyLoadout.ability;
    weapons.forEach(function(w,i){
      w.reserve=Math.round(WEAPON_DEFS[i].reserve*
        storyLoadout.reserveMul);
    });
  }
  /* carga inicial do desafio do dia (v1.1.4) */
  if(isDailyRule("shotgun")){
    curWeapon=1;
    weaponModels.forEach(function(m,i){m.group.visible=i===1;});
  }
  if(isDailyRule("melee"))grenades=CONFIG.daily.meleeGrenades;
  if(isDailyRule("coffee"))abilityCharge=100;
  physAccum=0;lastHSpeed=0;playerTargetFov=settings.fov;
  upgrades={dmgMul:1,speedMul:1,abilityMul:1};
  shopLevels={dmg:0,hp:0,speed:0,ammo:0,grenade:0,ability:0};
  /* upgrades/rara por partida (v1.2.9): zeram e os números das
     armas voltam pros de fábrica; dourado sai, skin fica */
  weaponUpgrades=emptyWeaponUpgrades();
  rareWeapon={kind:"",until:0};
  shopUpgradeKind=curW().kind;
  refreshAllWeaponStats();
  refreshWeaponTints();
  wave=0;intermission=0;
  score=storyLoadout?storyLoadout.score:0;
  kills=0;shotsFired=0;shotsHit=0;
  lastWaveEventId="";lastBomberFeedAt=-9;
  headshots=0;damageDealt=0;runTime=0;
  dashUntil=0;dashReadyAt=0;dashWasActive=false;dashHudCooling=false;
  airJumpAvailable=true;shiftDashArmed=false;
  meleeReadyAt=0;meleeSwingUntil=0;meleeGroup.visible=false;
  HUD_EL.techPortrait.classList.remove("hurt");
  hudToggle("portraitLow",HUD_EL.techPortrait,"low",false);
  comboState.count=0;comboState.timer=0;comboState.best=0;
  runBossKills=0;runWavesCleared=0;
  runMapsVisited=[runMode==="story"
    ?currentStoryChapterDef().map:0];
  lastRankEntry=null;lastRankPosition=-1;
  runWeaponStats=emptyWeaponStats();damageSourceKind="";
  lastAttackerType="";hitStopUntil=0;
  runDamageTaken=emptyDamageTakenStats(); /* v1.3.9 */
  resetPressure(); /* pressão neutra a cada partida (v1.4.1) */
  hideEdgeMarkers();
  padTimer=7;dmgVinLevel=0;healVinLevel=0;
  resetWeather(); /* partida nova: noite fechada, sem apagão */
  resetInteractables();
  HUD_EL.feed.innerHTML="";
  hudStyle("dmgVinO",HUD_EL.dmgVin,"opacity","0.000");
  hudStyle("healVinO",HUD_EL.healVin,"opacity","0.000");
  $("slowVin").style.opacity="0";
  hudStyle("scopeDisplay",HUD_EL.scopeOv,"display","none");
  hudStyle("interactDisplay",HUD_EL.interactPrompt,"display","none");
  hudToggle("btnInteractShow",HUD_EL.btnInteract,"show",false);
  spawnPickup("pamonha",-15.5,0);
  spawnPickup("coffee",15.5,0);
  /* coop local (v1.5.2): P2 nasce ao lado do P1; fora de
     coop o avatar some e a placa do HUD nem aparece */
  document.body.classList.toggle("coopRun",runCoopActive());
  if(runCoopActive())resetCoopP2();
  else coopGroup.visible=false;
  updateHUD();
}
function showOverlay(id){
  ["menuOv","pauseOv","overOv","shopOv","storyOv"].forEach(function(o){
    $(o).classList.toggle("hidden",o!==id);});
}
/* Item 21 do roadmap (v1.1.6): transição única de estado.
   Entrada comum de cada estado num lugar só — overlay, HUD/toque,
   arma visível, áudio (suspende na pausa, retoma ao jogar/menu),
   Pointer Lock (pede ao jogar, solta nos demais), acumulador de
   física zerado fora de "playing" e comandos segurados limpos ao
   sair do jogo (tiro/ADS/buffer/dash armado). O conteúdo específico
   (estatísticas da pausa/game over, render da loja, onda inicial,
   atores do menu) continua nas funções de fluxo, que chamam esta
   primeiro e abortam se ela recusar. Comportamento idêntico ao das
   flags espalhadas: ex. pausar NÃO cancela o dash em curso (o
   gameTime congela e ele continua ao retomar), loja/game over/
   menu cancelam; fechar a loja "retoma" um áudio que não estava
   suspenso, o que é no-op em resumeAudio. */
var invalidTransitionCount=0,lastInvalidTransition="";
function clearActionInputs(){
  fireHeld=false;adsHeld=false;clearShotBuffer();
  shiftDashArmed=false; /* soltar o Shift fora do jogo não vira dash */
  /* controle (v1.2.7): gatilhos segurados não vazam pra próxima
     tela; o poll só redispara na próxima borda de apertar */
  padState.fireHeld=false;padState.adsHeld=false;
  padState.sprintHeld=false;padState.move={x:0,y:0,mag:0};
}
function transitionTo(next){
  if(!canTransition(mode,next)){
    invalidTransitionCount++;
    lastInvalidTransition=mode+"->"+next;
    return false;
  }
  mode=next;
  if(next!=="menu"&&typeof menuLightSweep!=="undefined"&&
     menuLightSweep)menuLightSweep.material.opacity=0;
  /* correção v1.1.8: fora do "playing" o HUD de combate esmaece
     atrás do painel (body.overlayOpen no CSS) */
  document.body.classList.toggle("overlayOpen",next!=="playing");
  if(next==="playing"){
    showOverlay(null);
    syncDiagUI(); /* transição não altera settings.diag; só reflete */
    $("hud").classList.add("on");
    $("touchUI").classList.add("playing");
    gunGroup.visible=true;
    AudioSys.resumeAudio();
    requestLock();
  }else{
    physAccum=0; /* pausa/loja/menu/game over: sem acumular física */
    hideEdgeMarkers(); /* indicador de borda é só de combate */
    clearActionInputs();
    if(next!=="paused"){dashUntil=0;dashWasActive=false;}
    if(next==="shop"){meleeSwingUntil=0;meleeGroup.visible=false;}
    showOverlay(next==="paused"?"pauseOv":
      next==="shop"?"shopOv":
      next==="over"?"overOv":"menuOv");
    $("touchUI").classList.remove("playing");
    if(next==="over"||next==="menu"){
      $("hud").classList.remove("on");
      gunGroup.visible=false;
      coopGroup.visible=false; /* avatar sai de cena (v1.5.2) */
    }
    if(next==="paused")AudioSys.suspendAudio();
    if(next==="menu")AudioSys.resumeAudio();
    syncDiagUI();
    if(pointerLocked)exitLock();
  }
  return true;
}
/* keepMode=true (reiniciar da pausa/game over) mantém o modo da
   partida; do menu, o modo vem da escolha salva (settings.gameMode) */
/* Estatísticas de vida inteira (v1.2.3, item 33): a partida é
   contada no startGame (games++); o resto (abates, headshots,
   tempo, melhor onda/combo, armas) é fundido uma única vez por
   partida — no game over, ao voltar pro menu no meio ou ao
   reiniciar sem morrer. committedRunToken impede contar duas
   vezes; recordes por dificuldade não passam por aqui. */
function commitRunStats(){
  /* tutorial jogável (v1.4.0): treino nunca entra no lifetime;
     partida com mod (v1.5.0) também fica fora do perfil */
  if(tutorialRun||runIsolated())return false;
  if(committedRunToken===runToken)return false;
  if(runTime<=0&&kills<=0)return false;
  committedRunToken=runToken;
  settings.lifetime=mergeLifetime(settings.lifetime,{
    kills:kills,headshots:headshots,
    playSeconds:Math.floor(runTime),bestWave:wave,
    bestCombo:comboState.best,weapons:runWeaponStats,
    /* conquistas (v1.2.7): dailyGames/survivalGames já foram
       contados no startGame, junto de games */
    bossKills:runBossKills,wavesCleared:runWavesCleared,
    hardBestWave:runDifficulty==="hard"?wave:0,
    survivalBestWave:runMode==="survival"?wave:0,
    mapsVisited:runMapsVisited});
  saveSettings();
  checkAchievements(); /* tempo de plantão e o resto (v1.2.7) */
  return true;
}
function startGame(keepMode){
  if(!canTransition(mode,"playing"))return;
  if(tutorialRun){
    /* sair do treino direto pra partida: nada do tutorial é
       commitado nem vira replay/código de desafio */
    tutorialRun=false;committedRunToken=runToken;
    stopTutorial(false);
  }else{
    commitRunStats(); /* partida anterior abandonada conta também */
    if(replayRec)finalizeReplay({score:score,wave:wave,kills:kills,
      time:runTime,died:false}); /* reinício fecha o replay anterior */
  }
  AudioSys.init();
  /* desafio assíncrono (v1.3.2): código aceito no menu trava
     modo/dificuldade/seed/data/capítulo desta partida; jogar de
     novo ou reiniciar (keepMode) repete o mesmo desafio; jogar
     do menu sem código novo limpa o desafio anterior */
  if(!keepMode&&pendingChallenge){
    runChallenge=pendingChallenge;pendingChallenge=null;
  }else if(!keepMode)runChallenge=null;
  if(runChallenge)runMode=runChallenge.mode;
  else if(!keepMode)
    runMode=settings.gameMode==="survival"?"survival":
      (settings.gameMode==="daily"?"daily":
        (settings.gameMode==="story"?"story":"normal"));
  if(runMode==="story"&&!keepMode)
    runStoryChapter=runChallenge?runChallenge.chapter
      :storyChapterDef(settings.story.selected).chapter;
  /* seed da partida: a do código, ou sorteada agora — o plano
     das ondas sai dela em todos os modos (seção 17) */
  runSeed=runChallenge&&runChallenge.seed!==null
    ?runChallenge.seed
    :(Math.floor(Math.random()*4294967296)>>>0);
  storyInterlude=null;
  /* dificuldade travada pra partida (v1.2.2): toda partida nova —
     inclusive reiniciar/jogar de novo — adota a escolha salva;
     só o CONTINUAR da pausa mantém a da partida em curso */
  runDifficulty=runChallenge?runChallenge.difficulty
    :sanitizeDifficulty(settings.difficulty);
  bestScore=bestForDifficulty(runDifficulty);
  /* desafio: regra da data local de hoje, travada pra partida;
     código importado joga a data dele (recorde do dia de hoje
     não é tocado — ver recordDailyScore) */
  if(runMode==="daily"){
    runDailyKey=runChallenge&&runChallenge.dateKey
      ?runChallenge.dateKey:dailyDateKey(new Date());
    runDaily=dailyRuleForKey(runDailyKey);
    runDailyBestAtStart=dailyBestScore(runDailyKey,runDifficulty);
  }else{runDaily=null;runDailyKey="";runDailyBestAtStart=0;}
  /* mod JSON (v1.5.0): congela a escolha da sessão nesta
     partida; código BH2 ignora o mod (comparação justa) e
     a escolha continua guardada só na memória da aba */
  runMod=(!runChallenge&&sessionModActive())
    ?cloneModConfig(sessionMod):null;
  /* coop local (v1.5.2): congela a escolha da sessão nesta
     partida; código BH2 ignora o coop (comparação justa) e
     a escolha continua só na memória da aba */
  runCoop=!runChallenge&&!!sessionCoop;
  resetGame();
  /* overlay, HUD, áudio e Pointer Lock são entrada de "playing" */
  if(!transitionTo("playing"))return;
  if(!runIsolated()){
    settings.lifetime.games=
      statCount(settings.lifetime.games+1,1000000);
    if(runMode==="daily")settings.lifetime.dailyGames=
      statCount(settings.lifetime.dailyGames+1,1000000);
    if(runMode==="survival")settings.lifetime.survivalGames=
      statCount(settings.lifetime.survivalGames+1,1000000);
    saveSettings();
  }
  padState.usedInRun=false; /* desconectar pausa só se usou (v1.2.7) */
  camera.fov=settings.fov;camera.updateProjectionMatrix();
  beginReplayRecording(); /* amostras/eventos (v1.3.2) */
  startWave(runMode==="story"?currentStoryChapterDef().wave:1);
  if(runMode==="survival")
    feed("🏆 <b>Sobrevivência</b>: ondas infinitas, <b>sem loja</b> — chefão dropa ★ arma rara");
  if(runMode==="daily"&&runDaily)
    feed("📅 <b>Desafio do dia — "+runDaily.name+"</b>: "+
      escapeHTML(applyKeyTokens(runDaily.desc,
        settings.keyBindings)));
  if(runMode==="story")
    feed("📖 <b>História · Capítulo "+runStoryChapter+": "+
      currentStoryChapterDef().title+"</b> — "+
      currentStoryChapterDef().intro);
  if(runDifficulty!=="normal")
    feed("Dificuldade <b>"+difficultyDef(runDifficulty).name+
      "</b> · recorde separado");
  /* pressão declarada na largada (v1.4.1) */
  if(pressureActive())
    feed("📈 <b>Pressão da arena ligada</b>: ajuste de até "+
      "±10% conforme teu desempenho, visível na pausa — "+
      "pontos sem multiplicador");
  if(runModActive()){
    feed("🧩 <b>Mod da sessão ativo</b>: "+
      escapeHTML(modConfigSummary(runMod))+
      " — partida de laboratório, sem recorde, ranking, "+
      "história, conquistas ou código BH2");
  }else if(runChallenge&&sessionModActive()){
    feed("🧩 Mod da sessão <b>ignorado</b> neste código BH2, "+
      "pra comparação continuar justa");
  }
  if(runCoopActive()){
    feed("👥 <b>Coop local ativo</b>: P2 nas setas "+
      "(<b>.</b> atira · <b>/</b> dash · <b>Enter</b> pula) "+
      "ou no segundo controle — inimigos com +35% de vida, "+
      "sem recorde, ranking, história ou código BH2");
  }else if(runChallenge&&sessionCoop){
    feed("👥 Coop <b>ignorado</b> neste código BH2, "+
      "pra comparação continuar justa");
  }
  /* procedural semeado (v1.5.1): layout da arena sai da
     seed da partida (ou da data, no desafio do dia) —
     código BH2 e desafio do dia reproduzem o mesmo */
  if(currentLayoutSeed()!==null)
    feed("🧬 <b>Arena procedural "+
      layoutVariantCode(currentLayoutSeed(),currentMap)+
      "</b>: barris e vidros reposicionados pela seed da "+
      "partida — mesma seed, mesmo layout");
  if(runChallenge){
    feed("🎯 <b>Desafio assíncrono</b>"+
      (runChallenge.name?" de <b>"+escapeHTML(runChallenge.name)+"</b>":"")+
      ": bata <b>"+fmt(runChallenge.target.score)+
      " pontos</b> (onda "+runChallenge.target.wave+" · "+
      runChallenge.target.kills+" abates) · pressão da arena "+
      "desligada, pra comparação ser justa");
    if(runMode==="daily"&&
       runDailyKey!==dailyDateKey(new Date()))
      feed("📅 Desafio de <b>"+fmtDateKey(runDailyKey)+
        "</b>: mesma regra e fila daquele dia; o recorde de "+
        "hoje não é afetado");
    syncChallengeUI();
  }
  /* mini tutorial (v1.2.2): primeira partida ou rever pedido nas
     configurações (tutorialDone=false) */
  if(!settings.tutorialDone)startTutorial();
  else stopTutorial(false);
  updateHUD();
  checkAchievements(); /* desafio/veterano na largada (v1.2.7) */
}
/* Tutorial jogável (v1.4.0): sequência guiada de 30-60s na
   arena do datacenter, a partir do menu (ou reinício da pausa
   do próprio treino). Não é partida: sem onda (updateWaves
   parado), sem games/lifetime, recorde, ranking, desafio,
   história, conquistas nem replay — só tutorialDone ao
   concluir ou pular. Quem já viu não é forçado: entrada é
   sempre manual pelo botão do menu/configurações. */
function startTutorialRun(){
  if(mode!=="menu"&&!(mode==="paused"&&tutorialRun))
    return false;
  if(!canTransition(mode,"playing"))return false;
  AudioSys.init();
  if(ghostReplay)stopGhostReplay();
  runMode="normal";runDaily=null;runDailyKey="";
  runChallenge=null;storyInterlude=null;runMod=null;
  runCoop=false; /* tutorial é solo (v1.5.2) */
  runDifficulty="normal";
  bestScore=bestForDifficulty(runDifficulty);
  tutorialRun=true;
  resetGame();
  committedRunToken=runToken; /* treino nunca commita */
  if(!transitionTo("playing")){tutorialRun=false;return false;}
  padState.usedInRun=false;
  camera.fov=settings.fov;camera.updateProjectionMatrix();
  ensureTutorialTargets();
  startTutorial(true);
  showBanner("🎓 TUTORIAL JOGÁVEL",
    "30–60s · SEM RECORDE · PULAR: "+(isTouch?"BOTÃO NA DICA":"TECLA T"),
    2600);
  feed("🎓 <b>Treino na arena</b>: siga os passos — alvos de "+
    "treino não atacam e nada aqui toca teu recorde");
  updateHUD();
  return true;
}
function finishTutorialRun(){
  stopTutorial(true);
  committedRunToken=runToken;
  showBanner("✓ TUTORIAL CONCLUÍDO",
    "BOM PLANTÃO, TÉCNICO · VOLTANDO AO MENU",2200);
  feed("✓ <b>Tutorial jogável concluído</b> em "+
    Math.max(1,Math.round(tutorial.elapsed))+
    "s — agora é pra valer na arena!");
  AudioSys.missionDone();
  updateHUD();
  var token=runToken;
  setTimeout(function(){
    if(token===runToken&&tutorialRun&&mode==="playing")
      toMenu();
  },2200);
}
/* pular: no guiado marca feito e volta ao menu; no mini da
   partida marca feito e o jogo continua sem as dicas */
function skipTutorial(){
  if(tutorialRun){
    stopTutorial(true);
    committedRunToken=runToken;
    toMenu();
    return true;
  }
  if(tutorial.active){
    stopTutorial(true);
    feed("Tutorial pulado — dá pra fazer o jogável pelo menu");
    return true;
  }
  return false;
}
function pauseGame(){
  if(mode!=="playing")return;
  if(!transitionTo("paused"))return; /* suspende áudio, solta o lock */
  /* pausa do treino (v1.4.0): reiniciar é o tutorial, sair é
     sair do tutorial, e pular fica visível aqui também */
  var skipBtn=$("pauseTutorialSkipBtn");
  if(skipBtn)skipBtn.hidden=!(tutorialRun||tutorial.active);
  $("restartBtnP").textContent=tutorialRun
    ?"↻ Reiniciar tutorial":"↻ Reiniciar partida";
  $("menuBtnP").textContent=tutorialRun
    ?"Sair do tutorial":"Voltar ao menu";
  syncTutorialButtons();
  $("pauseStats").textContent=tutorialRun
    ?"🎓 Tutorial jogável · passo "+
      Math.min(tutorial.index+1,6)+"/6 · sem recorde"
    :
    (runMode==="survival"?"Sobrevivência · ":
     (runMode==="daily"&&runDaily
       ?"Desafio do dia ("+runDaily.name+") · ":
       (runMode==="story"?"História · Capítulo "+runStoryChapter+
         " · ":"")))+
    difficultyDef(runDifficulty).name+" · "+
    (runMode==="story"?"":"Onda "+wave+" · ")+
    fmt(score)+" pontos · "+kills+" abates"+
    /* pressão visível na pausa (v1.4.1): nível atual, limite e
       onde ela não entra — nada escondido atrás do recorde */
    (runModActive()
      ?" · 🧩 Mod: "+modConfigSummary(runMod)+
        " · sem recorde/ranking/história/conquistas"
      :(runCoopActive()
      ?" · 👥 Coop local: P2 "+Math.ceil(coopP2.hp)+"/"+
        coopP2.maxHp+" de vida · abates do P2 "+coopP2.kills+
        " · sem recorde/ranking/história/conquistas"
      :(pressureActive()
      ?" · Pressão da arena: "+pressureLabel(pressureState.level)+
        " (limite ±10%, pontos sem multiplicador)"
      :" · Pressão da arena desligada nesta partida ("+
        (runChallenge?"código BH2":"desafio do dia")+
        ": fila comparável)")))+
    /* layout procedural da partida (v1.5.1) */
    " · 🧬 Arena "+
    layoutVariantCode(layoutAppliedSeeds[currentMap],
      currentMap);
  syncDifficultyUI();
  syncPadIndicator(); /* controle (v1.2.7) */
}
function resumeGame(){
  if(mode!=="paused")return;
  AudioSys.init();
  transitionTo("playing"); /* retoma áudio e Pointer Lock */
}
function gameOver(){
  if(tutorialRun)return; /* treino não tem game over (v1.4.0) */
  if(!transitionTo("over"))return; /* só de "playing"; senão ignora */
  stopTutorial(false); /* morreu no meio: mostra de novo na próxima */
  AudioSys.gameOver();AudioSys.explosion(player.pos);
  shake=1;
  /* recordes separados por modo (v1.1.3): normal usa settings.best,
     sobrevivência entra no ranking local e não toca no best */
  var survival=runMode==="survival";
  var daily=runMode==="daily";
  var story=runMode==="story";
  var newRecord=false,rankPosition=-1;
  if(survival){
    if(score>0&&!runIsolated()){
      /* ranking separado por dificuldade (v1.2.2); o campo antigo
         settings.survivalRank continua sendo o ranking do Normal */
      var inserted=insertSurvivalRank(rankForDifficulty(runDifficulty),
        {score:score,wave:wave,time:Math.floor(runTime),kills:kills,
         name:settings.playerName,
         difficulty:runDifficulty},
        CONFIG.survival.rankMax);
      settings.survivalRankByDifficulty[runDifficulty]=inserted.rank;
      if(runDifficulty==="normal")
        settings.survivalRank=inserted.rank;
      rankPosition=inserted.position;
      lastRankEntry=rankPosition>=0?inserted.rank[rankPosition]:null;
      lastRankPosition=rankPosition;
      saveSettings();
    }
  }else if(daily){
    /* recorde do dia comparado ao que existia antes da partida;
       com mod, nada grava e nem vira "novo recorde" */
    newRecord=!runIsolated()&&score>runDailyBestAtStart;
    recordDailyScore();
  }else if(story){
    /* história não toca recorde normal/ranking/desafio; o
       progresso salvo continua no capítulo corrente */
    newRecord=false;
  }else{
    newRecord=!runIsolated()&&
      score>bestForDifficulty(runDifficulty);
    recordNormalBest();
  }
  $("slowVin").style.opacity="0";
  hudStyle("scopeDisplay",HUD_EL.scopeOv,"display","none");
  $("stScore").textContent=fmt(score);
  $("stWave").textContent=wave;
  $("stKills").textContent=kills;
  $("stAcc").textContent=(shotsFired?Math.min(100,Math.round(shotsHit/Math.max(1,shotsFired)*100)):0)+"%";
  $("stTime").textContent=fmtTime(runTime);
  $("stHead").textContent=headshots;
  $("stDamage").textContent=fmt(Math.round(damageDealt));
  $("stBest").textContent=fmt(survival?survivalBest(runDifficulty):
    (daily?dailyBestScore(runDailyKey,runDifficulty):
      (story?settings.story.bestByDifficulty[runDifficulty]
        :bestScore)));
  $("overQuote").textContent=story
    ?("Capítulo "+runStoryChapter+" — "+
      currentStoryChapterDef().title+
      ": o backup aguenta, técnico. Repete o capítulo.")
    :(daily
    ?("Desafio de hoje — "+(runDaily?runDaily.name:"")+": "+
      (newRecord?"novo recorde do dia, técnico!"
        :"amanhã a regra muda. Bora de novo?"))
    :(survival
    ?(wave>=6?"Sobrevivência de respeito, técnico: sem loja e sem cair."
      :(wave>=3?"A sobrevivência cobrou o preço, técnico. Sem loja é osso."
      :"Caiu cedo na sobrevivência. A pamonha nem esquentou."))
    :(wave>=6?"Você segurou o datacenter como um herói, técnico."
      :(wave>=3?"Os bugs venceram dessa vez, técnico. A pamonha esfriou."
      :"Os bugs nem suaram. Bora de novo?"))));
  $("bestLineOver").innerHTML=runModActive()
    ?("🧩 <b>Partida com mod</b> ("+
      escapeHTML(modConfigSummary(runMod))+
      "): resultado de laboratório — recorde, ranking, "+
      "desafio do dia, história e conquistas intactos.")
    :runCoopActive()
    ?("👥 <b>Partida coop local</b>: P2 fez "+coopP2.kills+
      " abates e caiu "+coopP2.downs+"x — recorde, ranking, "+
      "desafio do dia, história e conquistas intactos.")
    :story
    ?("Progresso da história: capítulo <b>"+
      settings.story.unlocked+"/"+STORY_CHAPTERS.length+
      "</b> desbloqueado"+
      (settings.story.bestByDifficulty[runDifficulty]>0
        ?" · melhor campanha ("+
          difficultyDef(runDifficulty).name+"): <b>"+
          fmt(settings.story.bestByDifficulty[runDifficulty])+
          "</b> pontos":""))
    :(daily
    ?(newRecord?"★ <b>Novo recorde do desafio de hoje!</b>"
      :"Melhor do desafio de hoje ("+
        difficultyDef(runDifficulty).name+"): <b>"+
        fmt(dailyBestScore(runDailyKey,runDifficulty))+"</b> pontos")
    :(survival
    ?(rankPosition===0?"★ <b>Novo recorde da sobrevivência!</b>"
      :(rankPosition>0?"Você entrou no ranking: <b>#"+(rankPosition+1)+"</b>"
        :"Recorde da sobrevivência ("+
          difficultyDef(runDifficulty).name+"): <b>"+
          fmt(survivalBest(runDifficulty))+"</b> pontos"))
    :(newRecord?"★ <b>Novo recorde!</b>"
      :"Recorde ("+difficultyDef(runDifficulty).name+"): <b>"+
        fmt(bestScore)+"</b> pontos")));
  $("againBtn").innerHTML=story
    ?"↻&nbsp; REPETIR CAPÍTULO "+runStoryChapter
    :"↻&nbsp; JOGAR DE NOVO";
  $("overRankBox").hidden=!survival||runIsolated();
  if(survival){
    $("overRankHead").textContent="🏆 RANKING · SOBREVIVÊNCIA · "+
      difficultyDef(runDifficulty).name.toUpperCase()+" (neste aparelho)";
    renderRankList("overRankList",rankPosition,runDifficulty);
    /* pede/guarda o nome (v1.2.7): editar aqui atualiza esta
       entrada (lastRankEntry) e as próximas; sem nome, a entrada
       fica como TÉCNICO, igual às antigas */
    var nameInput=$("overPlayerName");
    if(nameInput)nameInput.value=settings.playerName||"";
    var nameNote=$("overNameNote");
    if(nameNote)nameNote.textContent=settings.playerName
      ?"Editar aqui atualiza esta entrada e as próximas. Dá pra trocar depois no perfil do menu."
      :"Você entrou sem nome (aparece como TÉCNICO). Digite nome ou iniciais pra assinar o ranking — vale pra esta entrada e as próximas.";
  }
  /* replay + desafio (v1.3.2): fecha a gravação, compara com
     a meta se era desafio e deixa o código desta partida na
     tela pra mandar pra alguém */
  recordReplayEvent("death","Caiu na onda "+wave+" · "+
    fmt(score)+" pts");
  var challengeResult=runChallenge
    ?challengeTargetMet(runChallenge,
      {score:score,wave:wave,kills:kills,time:runTime}):null;
  finalizeReplay({score:score,wave:wave,kills:kills,
    time:runTime,died:true});
  var overLine=$("overChallengeLine");
  if(overLine)overLine.innerHTML=runModActive()
    ?"🧩 Partida com mod não gera código BH2 nem replay "+
      "comparável. Remova o mod no menu pra voltar ao "+
      "desafio assíncrono."
    :runCoopActive()
    ?"👥 Partida coop não gera código BH2 nem replay "+
      "comparável. Desligue o coop no menu pra voltar ao "+
      "desafio assíncrono."
    :challengeResult
    ?(challengeResult.met
      ?"★ <b>Meta batida!</b> "+fmt(challengeResult.score)+
        " contra "+fmt(challengeResult.targetScore)+
        (runChallenge.name?" de "+escapeHTML(runChallenge.name):"")+
        ". Manda teu código de volta pra devolver o desafio."
      :"Meta <b>não batida</b>: faltaram "+
        fmt(-challengeResult.diff)+" pontos ("+
        fmt(challengeResult.score)+" de "+
        fmt(challengeResult.targetScore)+"). Jogar de novo "+
        "repete o mesmo desafio, mesma fila de ondas.")
    :"Manda o código abaixo pra alguém jogar a mesma fila de "+
      "ondas e tentar bater tua meta — sem servidor, só colar "+
      "no menu.";
  var overStatus=$("overChallengeStatus");
  if(overStatus)overStatus.textContent="";
  commitRunStats(); /* vida inteira (v1.2.3), sem tocar recordes */
  checkAchievements(); /* sobrevivência/tempo (v1.2.7) */
  renderOverFeedback();
  syncModeUI();
  runDaily=null; /* regra encerrada; de novo = startGame recalcula */
  hudClass("lowHpC",HUD_EL.lowHp,"");
  setTimeout(function(){
    if(mode!=="over")return;
    clearEntities();clearFriendlyProjectiles();
    currentMap=0;mission=null;mapOverride=null;
    resetWeather();
    restoreOriginalLayout(); /* menu no layout original */
    applyMapVisibility();
    makeMenuActors();
  },40);
}
function toMenu(){
  if(!canTransition(mode,"menu"))return;
  if(ghostReplay)stopGhostReplay();
  var wasTutorial=tutorialRun;
  if(wasTutorial)committedRunToken=runToken;
  else commitRunStats(); /* abandonou no meio: a partida conta (v1.2.3) */
  if(replayRec&&!wasTutorial){
    recordReplayEvent("end","Voltou ao menu · "+fmt(score)+" pts");
    finalizeReplay({score:score,wave:wave,kills:kills,
      time:runTime,died:false});
  }
  /* overlay, música de volta e lock solto são entrada de "menu" */
  if(!transitionTo("menu"))return;
  tutorialRun=false;
  document.body.classList.remove("coopRun");
  coopGroup.visible=false;
  stopTutorial(false);
  syncTutorialButtons(); /* rótulos voltam pro menu (v1.4.0) */
  runDaily=null;runDailyKey="";storyInterlude=null;
  currentMap=0;mission=null;mapOverride=null;
  resetWeather(); /* menu sempre na noite original */
  restoreOriginalLayout(); /* e no layout original (v1.5.1) */
  applyMapVisibility();
  clearEntities();clearFriendlyProjectiles();
  $("slowVin").style.opacity="0";
  hudStyle("scopeDisplay",HUD_EL.scopeOv,"display","none");
  hudClass("lowHpC",HUD_EL.lowHp,"");
  syncModeUI();
  makeMenuActors();
}
/* robôs decorativos patrulhando atrás do menu */
function makeMenuActors(){
  currentMap=0;
  menuActors=[];
  var defs=[["bot",-8,-6],["bug",7,-9],["drone",-4,8],["bot",10,6],["bug",-12,3]];
  defs.forEach(function(d){
    var e=spawnEnemy(d[0],portals[0]);
    e.pos.set(d[1],d[0]==="drone"?2.4:0,d[2]);
    e.group.position.copy(e.pos);
    e.state="active";
    e.group.scale.setScalar(e.scaleF||1);
    e.barGroup.visible=false;
    e.waypoint=new THREE.Vector3(rand(-16,16),e.pos.y,rand(-16,16));
    menuActors.push(e);
  });
  spawnQueue=[];
}
function updateMenuActors(dt){
  for(var i=0;i<menuActors.length;i++){
    var e=menuActors[i];
    var dx=e.waypoint.x-e.pos.x,dz=e.waypoint.z-e.pos.z;
    var d=Math.sqrt(dx*dx+dz*dz);
    if(d<1.2){e.waypoint.set(rand(-17,17),e.pos.y,rand(-17,17));continue;}
    var sp=e.def.speed*0.42;
    e.pos.x+=dx/d*sp*dt;e.pos.z+=dz/d*sp*dt;
    e.group.rotation.y=Math.atan2(dx,dz);
    e.group.position.x=e.pos.x;e.group.position.z=e.pos.z;
    animateEnemy(e,dt,true);
  }
}

