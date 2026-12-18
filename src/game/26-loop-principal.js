/* ============ 26 · LOOP PRINCIPAL ============ */
var lastTime=performance.now(),menuTime=0,hudTimer=0,radarTimer=0,interactTimer=0,lastFrameAt=0;
var shadowFrameCount=0; /* item 11 (v1.1.5): paridade do shadowMap */
/* Item 10 do checklist (v1.1.4) — acumulador de passo fixo:
   computePhysicsSteps é pura (testável): soma o dt do frame ao
   resto, corta no teto de passos (tempo além disso é descartado,
   sem espiral) e devolve quantos passos de 1/60 rodar e o resto.
   A 30 FPS são 2 passos/frame, a 60 é 1, a 120 alterna 0/1 — a
   simulação anda sempre no mesmo ritmo, igual ao comportamento
   de referência a 60 FPS. */
var physAccum=0,lastPhysSteps=0;
var physScratch={steps:0,accum:0};
function computePhysicsSteps(accum,dt,step,maxSteps,out){
  out=out||{steps:0,accum:0};
  if(!(dt>0)||!(step>0)){out.steps=0;out.accum=accum;return out;}
  accum+=dt;
  var cap=step*maxSteps;
  if(accum>cap)accum=cap; /* teto anti-espiral: descarta o excesso */
  var steps=Math.floor((accum+1e-9)/step);
  accum-=steps*step;
  if(accum<0)accum=0;
  out.steps=steps;out.accum=accum;
  return out;
}
/* diagnóstico (v1.0.8): média de frame na janela de atualização.
   Item 39 (v1.2.6): DRAW e passes viram média da janela (a sombra
   só atualiza em metade dos frames — valor de um frame só
   alternaria entre o custo cheio e zero). diagPassAcc soma os
   deltas reais medidos na seção 05; arma/inimigos/efeitos são
   contagem equivalente (drawPassSnapshot) no fim da janela, e
   CENA é o resíduo: RenderPass − sombra − arma − inimigos/efeitos
   (mapa estático, pickups fora da lista e o resto). A soma das
   cinco parcelas fecha com o DRAW médio, a menos do erro de
   contagem por frustum — é régua pra priorizar, não contabilidade. */
var diagFrames=0,diagTimeMs=0,diagCalls=0,diagTris=0,diagGeos=0;
var diagPassAcc={frames:0,total:0,scene:0,shadow:0,post:0,
  shadowPeak:0};
var diagPassLast=null;
function countDrawsIn(obj,frustum){
  if(!obj||obj.visible===false)return 0;
  var n=0;
  if((obj.isMesh||obj.isSprite||obj.isPoints||obj.isLine)&&
     obj.layers.test(camera.layers)){
    var mat=obj.material;
    var matVisible=Array.isArray(mat)
      ?mat.some(function(m){return m&&m.visible!==false;})
      :(mat&&mat.visible!==false);
    if(matVisible){
      var culled=false;
      if(frustum&&obj.frustumCulled!==false&&obj.geometry&&
         !obj.isSprite){
        if(!obj.geometry.boundingSphere)
          obj.geometry.computeBoundingSphere();
        var sphere=obj.geometry.boundingSphere;
        if(sphere){
          var s=countDrawsIn._sphere||(countDrawsIn._sphere=
            new THREE.Sphere());
          s.copy(sphere).applyMatrix4(obj.matrixWorld);
          culled=!frustum.intersectsSphere(s);
        }
      }
      if(!culled){
        if(Array.isArray(mat)&&obj.geometry&&
           obj.geometry.groups&&obj.geometry.groups.length)
          n+=obj.geometry.groups.filter(function(g){
            return mat[g.materialIndex]&&
              mat[g.materialIndex].visible!==false;}).length;
        else n+=1;
      }
    }
  }
  var kids=obj.children;
  if(kids)for(var i=0;i<kids.length;i++)
    n+=countDrawsIn(kids[i],frustum);
  return n;
}
/* contagem equivalente de arma (viewmodel) e inimigos/efeitos:
   só roda com o diagnóstico ligado, 4x/s, sobre as subárvores
   dinâmicas — o mapa estático não é varrido (é o resíduo). */
function drawPassSnapshot(avg){
  var frustum=new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(
      camera.projectionMatrix,camera.matrixWorldInverse));
  var viewmodel=countDrawsIn(gunGroup,frustum)+
    countDrawsIn(meleeGroup,frustum)+
    countDrawsIn(muzzleFlash,frustum);
  var enemiesFx=0,i;
  for(i=0;i<enemies.length;i++)
    enemiesFx+=countDrawsIn(enemies[i].group,frustum);
  enemiesFx+=countDrawsIn(particles,frustum);
  if(typeof rain!=="undefined"&&rain)
    enemiesFx+=countDrawsIn(rain,frustum);
  enemiesFx+=countDrawsIn(tracerLines,frustum);
  /* FX instanciado (v1.4.6): 1 draw por pool vivo */
  enemiesFx+=countDrawsIn(scorchMesh,frustum);
  enemiesFx+=countDrawsIn(impactFlashMesh,frustum);
  enemiesFx+=countDrawsIn(impactRingMesh,frustum);
  enemiesFx+=countDrawsIn(plasmaMesh,frustum);
  enemiesFx+=countDrawsIn(contactShadowMesh,frustum);
  enemyInstanceSets.forEach(function(set){
    enemiesFx+=countDrawsIn(set.mesh,frustum);});
  if(barInstanceMeshes){
    enemiesFx+=countDrawsIn(barInstanceMeshes.frame,frustum);
    enemiesFx+=countDrawsIn(barInstanceMeshes.bg,frustum);
    enemiesFx+=countDrawsIn(barInstanceMeshes.ghost,frustum);
    enemiesFx+=countDrawsIn(barInstanceMeshes.fg,frustum);
  }
  enemiesFx+=countDrawsIn(casingMesh,frustum);
  enemiesFx+=countDrawsIn(enemyOrbMesh,frustum);
  enemiesFx+=countDrawsIn(enemyOrbGlow,frustum);
  for(i=0;i<grenadePool.length;i++)
    enemiesFx+=countDrawsIn(grenadePool[i].mesh,frustum);
  for(i=0;i<launcherPool.length;i++)
    enemiesFx+=countDrawsIn(launcherPool[i].mesh,frustum);
  for(i=0;i<pickups.length;i++){
    enemiesFx+=countDrawsIn(pickups[i].mesh,frustum);
    enemiesFx+=countDrawsIn(pickups[i].ring,frustum);
  }
  var scene=Math.max(0,Math.round(
    avg.scene-avg.shadow-viewmodel-enemiesFx));
  return{total:Math.round(avg.total),scene:scene,
    shadow:Math.round(avg.shadow),shadowPeak:avg.shadowPeak,
    post:Math.round(avg.post),viewmodel:viewmodel,
    enemiesFx:enemiesFx,map:currentMap,mode:mode,
    enemies:enemies.length};
}
function updateDiagOverlay(){
  if(diagFrames<=0||diagTimeMs<=0)return;
  var ms=diagTimeMs/diagFrames;
  var rs=renderStats();
  var epool=enemyPoolCounts(); /* item 14 (v1.1.8) */
  var pf=Math.max(1,diagPassAcc.frames);
  diagPassLast=drawPassSnapshot({
    total:diagPassAcc.total/pf,scene:diagPassAcc.scene/pf,
    shadow:diagPassAcc.shadow/pf,post:diagPassAcc.post/pf,
    shadowPeak:diagPassAcc.shadowPeak});
  diagPassAcc={frames:0,total:0,scene:0,shadow:0,post:0,
    shadowPeak:0};
  var teamDiag={press:0,flank:0,cover:0,lod1:0,lod2:0,occl:0};
  enemies.forEach(function(en){
    if(en.state==="dying")return;
    if(teamDiag[en.teamRole]!==undefined)teamDiag[en.teamRole]++;
    if(en.lodLevel===1)teamDiag.lod1++;
    if(en.lodLevel>=2)teamDiag.lod2++;
    if(en.occluded)teamDiag.occl++;
  });
  hudText("diagText",HUD_EL.diagOv,
    "FPS "+Math.round(1000/ms)+" · "+ms.toFixed(1)+" ms\n"+
    "DRAW "+fmt(diagPassLast.total)+" · TRI "+fmt(diagTris)+"\n"+
    /* item 39 (v1.2.6): passes — média da janela; SOMBRA mostra
       média e pico (update a cada 2 frames); ARMA e INIM/FX são
       contagem equivalente, CENA é o resíduo do RenderPass */
    "PASSE CENA "+fmt(diagPassLast.scene)+
    " · SOM "+fmt(diagPassLast.shadow)+
    " (pico "+fmt(diagPassLast.shadowPeak)+")"+
    " · PÓS "+fmt(diagPassLast.post)+"\n"+
    "ARMA "+fmt(diagPassLast.viewmodel)+
    " · INIM/FX "+fmt(diagPassLast.enemiesFx)+"\n"+
    /* item 53 (v1.3.3): equipe e o que LOD/oclusão desligaram */
    "EQUIPE P"+teamDiag.press+" F"+teamDiag.flank+" C"+
    teamDiag.cover+" · LOD1 "+teamDiag.lod1+" LOD2 "+
    teamDiag.lod2+" · OCL "+teamDiag.occl+"\n"+
    "GEO "+fmt(diagGeos)+" · VOZES "+AudioSys.voices.length+
    "/"+CONFIG.audio.maxVoices+"\n"+
    "PART "+pActiveCount+"/"+P_MAX+" · RUA "+
    (streetPrewarmed?"OK":"--")+" · TELH "+
    (roofPrewarmed?"OK":"--")+" · LAB "+
    (labPrewarmed?"OK":"--")+" · MUS "+
    Math.round(AudioSys.musicIntensity*100)+"%\n"+
    /* itens 11–12 (v1.1.5): qualidade/resolução efetiva e custo
       de sombra/luz — CAST = peças projetando, LUZ = pontuais acesas */
    "GRAF "+qualitySetting+"/"+qualityLevel+" · PERFIL "+
    rs.profile+" · PR "+
    rs.pixelRatio.toFixed(2)+" ("+Math.round(rs.scale*100)+"%)"+
    (rs.bloom?" · BLOOM":"")+(rs.fxaa?" · FXAA":"")+"\n"+
    "CAST "+rs.casters+" · LUZ "+rs.pointLightsActive+"/"+
    rs.pointLightsTotal+(rs.shadow?" · SOMBRA":"")+"\n"+
    "BATCH "+fmt(batchStats.merged)+"→"+fmt(batchStats.batches)+
    " · INST "+fmt(batchStats.instances)+" · PROXY "+
    fmt(batchStats.proxies)+
    " · DYN "+fmt(dynamicBatchStats.merged)+"→"+
    fmt(dynamicBatchStats.batches)+"\n"+
    /* clima e pools (v1.1.7/v1.1.8): chuva %, amanhecer %, apagão
       e entidades em uso/total de cada pool, inimigos inclusive */
    "CLIMA CHUVA "+Math.round(weather.rain*100)+"% · AMANHECER "+
    Math.round(weather.dawn*100)+"%"+
    (weather.darkness>0.01?" · APAGÃO "+
      Math.round(weather.darkness*100)+"%":"")+"\n"+
    "POOL ORBE "+poolActiveCount(enemyOrbPool)+"/"+enemyOrbPool.length+
    " · GRAN "+poolActiveCount(grenadePool)+"/"+grenadePool.length+
    " · PAM "+poolActiveCount(launcherPool)+"/"+launcherPool.length+
    " · PICK "+pickups.length+
    " · INIM "+epool.active+"/"+epool.total+"\n"+
    /* procedural + worker (v1.5.1): layout da seed e
       pré-cálculo fora do loop (FB = fallback síncrono) */
    "LAYOUT "+layoutVariantCode(
      layoutAppliedSeeds[currentMap],currentMap)+
    " · WORKER "+(computeStats.disabled
      ?"OFF ("+computeStats.reason+")"
      :computeStats.done+"/"+computeStats.sent+
       " jobs · "+computeStats.lastMs+" ms")+
    " · FB "+computeStats.fallback+
    /* coop local (v1.5.2): estado do P2 e custo declarado */
    (runCoopActive()
      ?"\nCOOP P2 "+Math.ceil(coopP2.hp)+"/"+coopP2.maxHp+
        (coopP2.downed?" CAÍDO "+Math.ceil(coopP2.downT)+"s":"")+
        " · abates "+coopP2.kills+" · quedas "+coopP2.downs+
        " · avatar 11 malhas (só coop)"
      :""));
}
/* prompt de interação no mesmo esquema (v1.1.0): elementos cacheados,
   escrita só quando muda e ritmo por dt real (antes descontava
   0.016 fixo por frame, então o ritmo variava com o FPS) */
function updateInteractPrompt(dt){
  interactTimer+=dt;
  if(interactTimer<CONFIG.hud.interactSeconds)return;
  interactTimer=0;
  if(mode!=="playing"||tutorialRun){
    hudStyle("interactDisplay",HUD_EL.interactPrompt,"display","none");
    hudToggle("btnInteractShow",HUD_EL.btnInteract,"show",false);
    return;
  }
  var near=nearestElevator();
  var alive=countAliveEnemies()+pendingSplits.length;
  if(near.el&&near.dist<5.6){
    hudStyle("interactDisplay",HUD_EL.interactPrompt,"display","block");
    hudText("interactText",HUD_EL.interactPrompt,
      runMode==="story"
      ?"⇅ Elevador travado pelo capítulo"
      :((alive>0||spawnQueue.length>0)
        ?"⇅ Elevador bloqueado durante o combate"
        :"⇅ Elevador: aperte "+keyLabel(settings.keyBindings.interact)+" pra ir pra "+MAP_NAMES[nextMapIndex(currentMap)]));
    hudToggle("btnInteractShow",HUD_EL.btnInteract,"show",
      runMode!=="story");
  }else if(intermission>0){
    hudStyle("interactDisplay",HUD_EL.interactPrompt,"display","block");
    hudText("interactText",HUD_EL.interactPrompt,
      runMode==="survival"
        ?"Próxima onda em "+Math.ceil(intermission)+"s · sem loja · elevador troca de mapa"
        :(runMode==="story"
          ?"Loja do capítulo em "+Math.ceil(intermission)+"s · "+
            keyLabel(settings.keyBindings.shop)+" abre agora"
          :"Loja em "+Math.ceil(intermission)+"s · "+keyLabel(settings.keyBindings.shop)+" abre agora · elevador troca de mapa"));
    hudToggle("btnInteractShow",HUD_EL.btnInteract,"show",false);
  }else{
    hudStyle("interactDisplay",HUD_EL.interactPrompt,"display","none");
    hudToggle("btnInteractShow",HUD_EL.btnInteract,"show",false);
  }
}
function checkEnemyNear(dt){
  enemyNearCd-=dt;
  if(enemyNearCd>0||mode!=="playing")return;
  enemyNearCd=0.85;
  var best=null,bd=1e9;
  for(var ei=0;ei<enemies.length;ei++){
    var e=enemies[ei];
    if(e.state!=="active"||e.tutorialTarget)continue;
    var d=dist2D(e.pos.x,e.pos.z,player.pos.x,player.pos.z);
    if(d<bd){bd=d;best=e;}
  }
  if(!best||bd>11)return;
  var ang=Math.atan2(best.pos.x-player.pos.x,best.pos.z-player.pos.z);
  var rel=ang-(player.yaw+Math.PI);
  while(rel>Math.PI)rel-=Math.PI*2;
  while(rel<-Math.PI)rel+=Math.PI*2;
  var behind=Math.abs(rel)>1.9;
  if(bd<6.5||behind){
    AudioSys.enemyNear(best.pos);
  }
}
function animate(){
  /* robustez (v1.2.4): com a tela fatal aberta o loop para de
     agendar frames — nada de exceção repetida nem cena congelada
     sem explicação; a saída é o botão de recarregar */
  if(fatalState.shown)return;
  requestAnimationFrame(animate);
  var now=performance.now();
  /* trava de FPS configurável */
  if(settings.fpsCap>0&&now-lastFrameAt<1000/settings.fpsCap-1)return;
  lastFrameAt=now;
  var rawDtMs=now-lastTime;
  var dt=Math.min(0.05,rawDtMs/1000);
  lastTime=now;
  /* hit-stop (v1.2.3, item 32): escala o dt do frame por 2–4
     frames; passo fixo, input e trava de FPS seguem intactos e o
     tempo congelado é descartado (sem catch-up) */
  if(mode==="playing"){
    var hsScale=hitStopScale(now,hitStopUntil,CONFIG.hitstop.scale);
    if(hsScale<1)dt*=hsScale;
  }
  /* merge: orçamento de partículas é por frame em qualquer modo
     (a v17 só resetava em "playing" e o menu/loja esgotava o orçamento) */
  particlesSpawnedThisFrame=0;
  try{
    /* controle (v1.2.7): poll em todo modo — jogando move/mira/
       atira, nos menus navega e confirma. dt real (sem hit-stop) */
    pollGamepad(Math.min(0.05,rawDtMs/1000));
    /* trilha dinâmica (v1.3.1): intensidade persegue o contexto;
       na pausa não atualiza e o áudio suspenso congela junto */
    if(mode!=="paused")
      AudioSys.updateMusicIntensity(Math.min(0.05,rawDtMs/1000));
    if(mode==="playing"){
      runTime+=dt; /* só tempo jogando: pausa/loja/menu não contam */
      sampleReplay(); /* replay fantasma a 5 Hz (v1.3.2) */
      updatePressure(); /* pressão da arena (v1.4.1) */
      applyAimAssist(dt);
      /* Item 10 do checklist (v1.1.4): movimento, colisão, inimigos,
         projéteis, pickups e ondas rodam em passos fixos de 1/60
         (gameTime avança por passo, então dash/recarga/cooldowns
         ficam coerentes). Câmera, arma, mira e render continuam por
         frame, logo abaixo. Pausa/loja/menu não acumulam tempo:
         physAccum é zerado fora do "playing" e o dt já vem com
         teto de 0.05. A câmera lenta escala inimigos/orbes dentro
         do passo, como antes escalava o dt do frame. */
      var phys=computePhysicsSteps(physAccum,dt,
        CONFIG.physics.stepSeconds,CONFIG.physics.maxSteps,physScratch);
      physAccum=phys.accum;lastPhysSteps=phys.steps;
      for(var stepI=0;stepI<phys.steps&&mode==="playing";stepI++){
        var stepDt=CONFIG.physics.stepSeconds;
        gameTime+=stepDt;
        var slowmoActive=gameTime<slowmoUntil;
        var timeScale=slowmoActive?0.35:1;
        if(slowmoWasActive&&gameTime>=slowmoUntil){
          slowmoWasActive=false;
          $("slowVin").style.opacity="0";
          AudioSys.slowmoEnd();
        }
        if(!slowmoActive)
          abilityCharge=clamp(
            abilityCharge+stepDt*1.15*dailyAbilityMul(),0,100);
        lastHSpeed=updatePlayer(stepDt);
        /* coop local (v1.5.2): P2 anda/atira no mesmo passo
           fixo; fora de coop é um retorno imediato */
        updateCoopP2(stepDt);
        updateEnemies(stepDt*timeScale);
        if(mode!=="playing")break; /* morreu no passo: para aqui */
        updateProjectiles(stepDt*timeScale);
        if(mode!=="playing")break;
        updateFriendlyProjectiles(stepDt);
        if(mode!=="playing")break;
        updatePickups(stepDt);
        updateWaves(stepDt); /* pode abrir a loja: o laço para */
        comboAdvance(comboState,stepDt);
      }
      if(mode!=="playing"){
        /* morreu/abriu loja no meio dos passos: nada de tiro/câmera
           neste frame; o resto do loop (partículas/render) segue */
      }else{
      if(fireHeld&&curW().auto)tryShoot();
      finishReloadIfNeeded();
      /* depois da recarga: clique guardado no fim dela atira com munição */
      updateShotBuffer();
      if(Math.abs(camera.fov-playerTargetFov)>0.05){
        camera.fov=damp(camera.fov,playerTargetFov,
          CONFIG.timing.smooth.fov,dt);
        camera.updateProjectionMatrix();
      }
      updateCameraAndGun(dt,lastHSpeed);
      updateAmbient(dt,gameTime);
      updateTutorial(dt); /* mini tutorial (v1.2.2): congela na pausa */
      checkEnemyNear(dt);
      updateInteractPrompt(dt);
      /* HUD ~8 Hz e radar ~11 Hz (CONFIG.hud), acumulando dt real;
         o radar recebe o tempo decorrido pra varredura manter a
         velocidade em qualquer FPS */
      hudTimer+=dt;
      if(hudTimer>=CONFIG.hud.updateSeconds){hudTimer=0;updateHUD();}
      else if(dashHudCooling&&gameTime>=dashReadyAt)updateHUD();
      radarTimer+=dt;
      if(radarTimer>=CONFIG.hud.radarSeconds){
        drawRadar(radarTimer);radarTimer=0;
      }
      updateEdgeMarkers(dt); /* borda ~11 Hz (v1.3.9) */
      } /* fim do "continua jogando" por frame */
      /* qualidade adaptativa (item 12, v1.1.5): média móvel do
         frame time real (com teto pra troca de aba não punir),
         avaliada a cada evalSeconds pelo passo puro. Escala de
         resolução muda em silêncio; preset mudando avisa no feed. */
      if(mode==="playing"&&qualitySetting==="auto"){
        var frameMs=Math.min(rawDtMs,100);
        adaptiveEmaMs=adaptiveEmaMs<=0?frameMs
          :adaptiveEmaMs+(frameMs-adaptiveEmaMs)*CONFIG.adaptive.emaAlpha;
        adaptiveEvalAccum+=dt;
        if(adaptiveEvalAccum>=CONFIG.adaptive.evalSeconds){
          var th=adaptiveThresholds(settings.fpsCap);
          var action=adaptiveQualityStep(adaptiveState,adaptiveEmaMs,
            adaptiveEvalAccum,{
              ceilingRank:qualityRank[qualityCeiling],
              badMs:th.badMs,goodMs:th.goodMs,
              minScale:CONFIG.adaptive.minScale,step:CONFIG.adaptive.step,
              badSustainSeconds:CONFIG.adaptive.badSustainSeconds,
              goodSustainScaleSeconds:CONFIG.adaptive.goodSustainScaleSeconds,
              goodSustainLevelSeconds:CONFIG.adaptive.goodSustainLevelSeconds,
              cooldownSeconds:CONFIG.adaptive.cooldownSeconds,
              hasPost:graphicsProfileDef(graphicsProfile).bloom&&
                settings.bloom!==false,
              hasShadow:qualityLevel!=="low",
              levelDownScale:CONFIG.adaptive.levelDownScale,
              levelUpScale:CONFIG.adaptive.levelUpScale});
          adaptiveEvalAccum=0;
          if(action!=="none"){
            autoLevel=qualityNames[adaptiveState.rank];
            applyQuality();
            if(action==="level-down")
              feed("Gráficos ajustados pra rodar liso");
            else if(action==="level-up")
              feed("Gráficos restaurados após desempenho estável");
          }
        }
      }
    }else if(mode==="menu"||mode==="over"){
      menuTime+=dt;
      updateAmbient(dt,menuTime);
      if(ghostReplay){
        /* replay fantasma (v1.3.2): câmera segue o técnico
           translúcido em vez de orbitar o menu */
        updateGhostReplay(dt);
      }else{
        updateMenuActors(dt);
        var pose=menuCameraPose(menuTime,reducedMotion);
        camera.position.set(pose.x,pose.y,pose.z);
        camera.lookAt(0,pose.lookY,0);
        if(camera.fov!==pose.fov){
          camera.fov=pose.fov;camera.updateProjectionMatrix();}
        updateMenuVisual(dt,menuTime);
      }
    }else if(mode==="shop"){
      updateAmbient(dt,gameTime);
      updateCameraAndGun(dt,0);
    }
    if(mode!=="playing")physAccum=0; /* pausa/loja/menu: sem acumular */
    var fxDt=mode==="paused"?0:dt;
    updateParticles(fxDt);
    updateTracers(fxDt);
    syncOrbInstances();
    syncEnemyInstances();
    syncContactShadows(); /* oclusão falsa dos vivos (v1.4.6) */
    updateScorch(fxDt);
    updateImpactFx(fxDt); /* flash/anel de impacto (v1.4.3) */
    updateSmoke(fxDt); /* fumaça de dano/cano (v1.4.4) */
    updatePlasmaOrbs(fxDt); /* esfera do rifle (v1.4.4) */
    updateCasings(fxDt);
    updateDamageNumbers(fxDt);
    if(mode!=="paused"){
      updateWeather(dt); /* clima (v1.1.7): antes da chuva, que lê
        a intensidade; na pausa congela junto da cena */
      updateRain(dt);
      updateElevators(dt);
    }
    dmgVinLevel=Math.max(0,dmgVinLevel-dt*1.5);
    healVinLevel=Math.max(0,healVinLevel-dt*1.8);
    hudStyle("dmgVinO",HUD_EL.dmgVin,"opacity",
      (dmgVinLevel*0.92).toFixed(3));
    hudStyle("healVinO",HUD_EL.healVin,"opacity",
      (healVinLevel*0.8).toFixed(3));
    /* item 11 (v1.1.5): shadowMap a cada 2 frames (a sombra anda
       a 30 Hz num jogo a 60 — imperceptível) e forçado após troca
       de mapa/qualidade. Pausado não atualiza: cena congelada. */
    shadowFrameCount++;
    if(renderer.shadowMap.enabled&&(shadowForceUpdate||
        (mode!=="paused"&&
         shadowFrameCount%CONFIG.render.shadow.updateEveryFrames===0))){
      renderer.shadowMap.needsUpdate=true;
      shadowForceUpdate=false;
    }
    renderer.info.reset();
    /* item 39 (v1.2.6): zera os deltas por passe do frame; os
       wraps da seção 05 preenchem durante o render. Sem bloom
       (render direto) o passe de cena é o total do frame. */
    framePassCalls.scene=0;framePassCalls.shadow=0;
    framePassCalls.post=0;
    if(useBloom&&composer)composer.render();
    else renderer.render(scene,camera);
    lastPassCalls.total=renderer.info.render.calls;
    lastPassCalls.scene=(useBloom&&composer)
      ?framePassCalls.scene:lastPassCalls.total;
    lastPassCalls.shadow=framePassCalls.shadow;
    lastPassCalls.post=framePassCalls.post;
    lastPassCalls.shadowUpdated=framePassCalls.shadow>0;
    if(settings.diag){
      diagCalls=lastPassCalls.total;
      diagTris=renderer.info.render.triangles;
      diagGeos=renderer.info.memory.geometries;
      diagPassAcc.frames++;
      diagPassAcc.total+=lastPassCalls.total;
      diagPassAcc.scene+=lastPassCalls.scene;
      diagPassAcc.shadow+=lastPassCalls.shadow;
      diagPassAcc.post+=lastPassCalls.post;
      if(lastPassCalls.shadow>diagPassAcc.shadowPeak)
        diagPassAcc.shadowPeak=lastPassCalls.shadow;
      diagFrames++;diagTimeMs+=rawDtMs;
      if(diagTimeMs>=CONFIG.diag.updateMs){
        updateDiagOverlay();diagFrames=0;diagTimeMs=0;
      }
    }
  }catch(err){
    /* exceção do loop vira tela amigável com recarregar (v1.2.4);
       o frame já agendado confere fatalState e encerra o loop */
    showFatalError("loop",err&&err.message?err.message:String(err));
  }
}

