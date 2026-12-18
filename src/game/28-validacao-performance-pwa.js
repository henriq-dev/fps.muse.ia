/* ============ 28 · VALIDAÇÃO: PERFORMANCE E PWA ============ */
/* Auditoria v1.3.6, sem gameplay novo:
   - três cenários de performance reproduzíveis (perfis
     declarados em CONFIG.validation.perf), executáveis com
     ?test=perf ou na sequência completa do ?test;
   - cenário de PWA instalação/atualização/offline com
     ?test=pwa ou na sequência completa.
   Os dois publicam resultado estruturado como o probe da
   v1.3.5 (window.__bugHunterPerfResult /
   window.__bugHunterPwaResult, com done=true) e o painel
   compartilhado. Quem joga no palco (performance) guarda e
   restaura o save do jogador byte a byte, igual ao probe.
   Medição completa e meta atingida são coisas separadas:
   a meta de <250 draws com onda cheia segue não fechada no
   pior caso e o resultado diz isso em vez de esconder. */

/* ----- lógica pura (autoteste ?smoke / tests/smoke.js) ----- */
function validationStepRecord(id,label,status,detail,ms){
  var st=status==="pass"||status==="skip"?status:"fail";
  return{id:String(id||""),label:String(label||id||""),
    status:st,ok:st==="pass",
    detail:String(detail||"").slice(0,320),
    ms:Math.max(0,Math.round(+ms||0))};
}
function validationSummarize(steps){
  var list=Array.isArray(steps)?steps:[];
  var passed=0,skipped=0,failures=[];
  for(var i=0;i<list.length;i++){
    if(list[i]&&list[i].status==="pass")passed++;
    else if(list[i]&&list[i].status==="skip")skipped++;
    else failures.push(list[i]?list[i].id:"?");
  }
  return{total:list.length,passed:passed,skipped:skipped,
    failed:failures.length,
    ok:list.length>0&&failures.length===0&&passed>0,
    failures:failures};
}
function perfProfiles(){
  return CONFIG.validation.perf.profiles.slice();
}
function perfProfileById(id){
  var list=perfProfiles();
  for(var i=0;i<list.length;i++)
    if(list[i].id===id)return list[i];
  return null;
}
function perfCompositionCounts(profile){
  var counts={},total=0;
  var list=profile&&Array.isArray(profile.composition)
    ?profile.composition:[];
  list.forEach(function(item){
    counts[item.type]=(counts[item.type]||0)+1;total++;
  });
  return{total:total,byType:counts};
}
/* perfil só é reproduzível se declara tudo que muda a
   medição: mapa, onda, composição, qualidade, resolução,
   câmera e meta própria */
function perfProfileDeclared(profile){
  if(!profile)return false;
  var res=profile.resolution||{},cam=profile.camera||{};
  return typeof profile.id==="string"&&profile.id.length>0&&
    typeof profile.map==="number"&&
    typeof profile.wave==="number"&&
    Array.isArray(profile.composition)&&
    profile.composition.length>0&&
    typeof profile.quality==="string"&&
    res.width>0&&res.height>0&&res.pixelRatio>0&&
    Array.isArray(cam.position)&&cam.position.length===3&&
    cam.fov>0&&profile.targetDrawCalls>0&&
    profile.targetFrameMs>0&&
    /* orçamento por subsistema declarado (v1.4.6) */
    !!profile.drawBudget&&
    ["scene","shadow","post","viewmodel","enemiesFx"]
      .every(function(k){return profile.drawBudget[k]>0;});
}
function perfFrameStats(values){
  var list=(Array.isArray(values)?values:[])
    .filter(function(v){return isFinite(+v)&&+v>0;})
    .map(function(v){return +v;})
    .sort(function(a,b){return a-b;});
  if(!list.length)
    return{count:0,meanMs:0,medianMs:0,p95Ms:0,maxMs:0,
      fpsMean:0,fpsMedian:0};
  var sum=0;
  list.forEach(function(v){sum+=v;});
  var mean=sum/list.length;
  var median=list[Math.floor((list.length-1)/2)];
  var p95=list[Math.min(list.length-1,
    Math.ceil(list.length*0.95)-1)];
  function r2(v){return Math.round(v*100)/100;}
  return{count:list.length,meanMs:r2(mean),
    medianMs:r2(median),p95Ms:r2(p95),
    maxMs:r2(list[list.length-1]),
    fpsMean:r2(1000/mean),fpsMedian:r2(1000/median)};
}
function perfDrawStats(samples){
  var list=Array.isArray(samples)?samples:[];
  function avg(key){
    if(!list.length)return 0;
    var sum=0;
    list.forEach(function(s){sum+=+s[key]||0;});
    return Math.round(sum/list.length*10)/10;
  }
  function peak(key){
    var max=0;
    list.forEach(function(s){
      if((+s[key]||0)>max)max=+s[key];});
    return max;
  }
  return{frames:list.length,total:avg("total"),
    scenePass:avg("scene"),shadow:avg("shadow"),
    shadowPeak:peak("shadow"),post:avg("post"),
    triangles:avg("triangles"),
    trianglesPeak:peak("triangles"),
    geometries:avg("geometries"),
    geometriesPeak:peak("geometries")};
}
/* meta por perfil: draws sempre; frame time só conta como
   meta em hardware — em WebGL por software ele é registro,
   não prova de FPS em aparelho físico */
function perfTargetEvaluation(profile,drawAvg,frameMeanMs,
    software){
  var drawMet=isFinite(+drawAvg)&&
    +drawAvg<=profile.targetDrawCalls;
  var frameMet=software?null:
    (isFinite(+frameMeanMs)&&+frameMeanMs>0&&
     +frameMeanMs<=profile.targetFrameMs);
  return{drawTarget:profile.targetDrawCalls,drawMet:drawMet,
    frameTargetMs:profile.targetFrameMs,frameMet:frameMet,
    frameTargetApplies:!software,
    met:drawMet&&(frameMet===null||frameMet)};
}

/* Orçamento de draws por subsistema (v1.4.6): cada parcela
   (cena, sombra, pós, arma, inimigos/efeitos) tem teto de
   regressão declarado no perfil; estourar qualquer uma falha
   o cenário, pra meta global não esconder o componente
   dominante. A meta aspirational (targetDrawCalls, ex. <250
   na onda cheia) continua separada em perfTargetEvaluation. */
var PERF_BUDGET_KEYS=["scene","shadow","post","viewmodel",
  "enemiesFx"];
function perfBudgetEvaluation(profile,draws){
  var budget=(profile&&profile.drawBudget)||{};
  var parts={},over=[],dominant=null,dominantValue=-1;
  PERF_BUDGET_KEYS.forEach(function(k){
    var value=Math.round((+((draws||{})[k])||0)*10)/10;
    var cap=+budget[k]||0;
    var met=cap>0&&value<=cap;
    parts[k]={value:value,cap:cap,met:met,
      overBy:met?0:Math.round((value-cap)*10)/10};
    if(!met)over.push(k);
    if(value>dominantValue){dominantValue=value;dominant=k;}
  });
  return{parts:parts,over:over,dominant:dominant,
    dominantValue:dominantValue,met:over.length===0};
}
function perfBudgetSummary(budgets){
  if(!budgets)return"sem orçamento";
  var labels={scene:"cena",shadow:"sombra",post:"pós",
    viewmodel:"arma",enemiesFx:"inim/fx"};
  var txt="dominante "+(labels[budgets.dominant]||
    budgets.dominant)+" "+budgets.dominantValue;
  if(budgets.over.length)
    txt+=" · ESTOUROU "+budgets.over.map(function(k){
      return (labels[k]||k)+" "+
        budgets.parts[k].value+"/"+budgets.parts[k].cap;
    }).join(", ");
  else txt+=" · orçamento por subsistema ok";
  return txt;
}

/* ----- ambiente e save (compartilhado com o probe) ----- */
function validationEnvironment(){
  return{viewport:window.innerWidth+"x"+window.innerHeight,
    devicePixelRatio:window.devicePixelRatio||1,
    touch:!!isTouch,softwareGL:!!softwareGL,
    storage:storageOK?"localStorage":"memória",
    protocol:window.location.protocol,
    userAgent:String(navigator.userAgent||"").slice(0,160)};
}
function validationSnapshotSave(){
  return{raw:storeGet(CONFIG.save.key),
    settingsJson:JSON.stringify(settings),
    lastReplay:lastReplay,replayRec:replayRec,
    bestScore:bestScore};
}
function validationRestoreSave(snap){
  if(mode!=="menu"){try{toMenu();}catch(e){}}
  applySettingsInPlace(settings,JSON.parse(snap.settingsJson));
  if(snap.raw===null){
    delete memStore[CONFIG.save.key];
    try{if(storageOK)
      window.localStorage.removeItem(CONFIG.save.key);}
    catch(e){}
  }else storeSet(CONFIG.save.key,snap.raw);
  lastReplay=snap.lastReplay;replayRec=snap.replayRec;
  bestScore=snap.bestScore;
  AudioSys.muted=!!settings.muted;
  AudioSys.setVolumes(settings.audioVolume,
    settings.musicVolume);
  qualitySetting=settings.quality;applyQuality();onResize();
  syncSoundButtons();updateSettingsUI();syncModeUI();
  if(typeof renderProfile==="function")renderProfile();
  updateHUD();
  return probeSaveRestored(snap.raw,
    storeGet(CONFIG.save.key));
}

/* ----- cenários de performance ----- */
var perfResult=null,perfRunning=false;
function perfSetResolution(profile){
  var res=profile.resolution;
  renderer.setPixelRatio(res.pixelRatio);
  renderer.setSize(res.width,res.height,false);
  if(composer){
    if(composer.setPixelRatio)
      composer.setPixelRatio(res.pixelRatio);
    composer.setSize(res.width,res.height);
  }
  camera.aspect=res.width/res.height;
  camera.fov=profile.camera.fov;
  camera.updateProjectionMatrix();
  syncFxaaResolution();
}
function perfPinEnemy(e,item,profile){
  var cx=mapCenterX(profile.map);
  e.state="active";e.spawnT=1;
  e.pos.x=cx+item.dx;e.pos.z=item.z;
  if(e.type!=="drone"&&e.type!=="dronemother")e.pos.y=0;
  e.group.position.copy(e.pos);
  e.group.scale.setScalar(e.scaleF||1);
  e.group.visible=true;e.occluded=false;
  e.speed=0;e.attackCd=999;e.shootCd=999;e.abilityCd=999;
  e.knock.set(0,0,0);
  e.cloaked=false;e.revealUntil=gameTime+999;
  e.aiming=e.type==="sniper";
  e.fuseT=-1;
  if(e.barGroup)
    e.barGroup.visible=!e.boss&&profile.wave>0;
  var tx=profile.camera.position[0],
      tz=profile.camera.position[2];
  e.group.rotation.set(0,Math.atan2(tx-e.pos.x,tz-e.pos.z),0);
}
function perfRefreshEffects(profile,spawned){
  var fx=profile.effects||{};
  var cx=mapCenterX(profile.map);
  var camZ=profile.camera.position[2];
  /* orbes: repõe até a contagem declarada e fixa no ar
     entre a câmera e o chefão, pra não cair durante a
     amostragem */
  var guard=0;
  while(projectiles.length<(fx.orbs||0)&&spawned.length&&
        guard++<64){
    var src=spawned[guard%spawned.length];
    var before=projectiles.length;
    fireEnemyOrb(src,1,0.3,0.5,false);
    if(projectiles.length===before)break;
  }
  projectiles.forEach(function(orb,i){
    orb.pos.set(cx+((i%6)-2.5)*2.2,
      1.2+Math.floor(i/6)*0.85,camZ-6-(i%3)*1.6);
    orb.vel.set(0,0,0);orb.life=999;
  });
  /* projéteis amigos: granada + pamonha do lança no ar */
  guard=0;
  while(friendlyProjectiles.length<(fx.friendly||0)&&
        guard++<8){
    var kind=friendlyProjectiles.length%2===0
      ?"grenade":"launcher";
    var ent=acquireFriendly(kind);
    ent.life=999;ent.radius=5.4;ent.dmg=0;
    friendlyProjectiles.push(ent);
  }
  friendlyProjectiles.forEach(function(p,i){
    p.mesh.position.set(cx+(i===0?-1.6:1.6),2.2,camZ-5);
    p.vel.set(0,0,0);p.life=999;p.mesh.visible=true;
  });
  if(fx.particles>0&&spawned.length){
    particlesSpawnedThisFrame=0;
    var per=Math.ceil(fx.particles/4);
    var colors=[0xffa53d,0x38bdf8,0xff3355,0xffffff];
    for(var b=0;b<4;b++){
      var at=spawned[b%spawned.length];
      spawnParticles(at.pos.x,1.6,at.pos.z,per,
        colors[b],4.2,1.4,2.5,1.4);
    }
  }
  if(fx.tracers>0&&spawned.length){
    var from=new THREE.Vector3(cx-0.25,1.45,camZ-0.6);
    for(var t=0;t<fx.tracers;t++){
      var target=spawned[t%spawned.length];
      spawnTracer(from,new THREE.Vector3(
        target.pos.x,1.2,target.pos.z),0x38e0ff);
    }
  }
}
function perfSetupProfile(profile){
  settings.quality=profile.quality;
  qualitySetting=profile.quality;autoLevel=null;
  applyQuality();perfSetResolution(profile);
  resetWeather();
  var spawned=[];
  if(profile.wave===0){
    if(mode!=="menu")toMenu();
    clearEntities();clearFriendlyProjectiles();
    currentMap=profile.map;wave=0;
    applyMapVisibility();makeMenuActors();
    menuTime=0;
    spawned=menuActors.slice();
    spawned.forEach(function(e,i){
      perfPinEnemy(e,profile.composition[i],profile);
      e.barGroup.visible=false;
      e.waypoint=new THREE.Vector3(e.pos.x,e.pos.y,e.pos.z);
    });
  }else{
    if(mode==="menu"||mode==="over")startGame(false);
    if(mode==="paused")resumeGame();
    if(mode==="shop")closeShop();
    startWave(profile.wave);
    clearEntities();clearFriendlyProjectiles();
    spawnQueue=[];intermission=0;
    player.pos.set(profile.camera.position[0],0,
      profile.camera.position[2]);
    player.velX=0;player.velZ=0;player.velY=0;
    player.yaw=profile.camera.yaw||0;
    player.pitch=profile.camera.pitch||0;
    player.hp=player.maxHp;shake=0;recoilPitch=0;
    damageGraceUntil=gameTime+9999;
    playerTargetFov=profile.camera.fov;
    profile.composition.forEach(function(item){
      var e=spawnEnemy(item.type,null,{
        x:mapCenterX(profile.map)+item.dx,z:item.z,
        map:profile.map});
      perfPinEnemy(e,item,profile);
      if(item.bossPhase){
        e.hp=Math.round(e.maxHp*0.55);
        onBossPhaseChange(e,item.bossPhase);
        shake=0;
      }
      spawned.push(e);
    });
    perfRefreshEffects(profile,spawned);
    updateCameraAndGun(0.016,0);updateHUD();
  }
  perfSetResolution(profile);
  return spawned;
}
function perfPinStage(profile,spawned){
  if(profile.wave===0){
    menuTime=0;
    spawned.forEach(function(e,i){
      perfPinEnemy(e,profile.composition[i],profile);
      e.barGroup.visible=false;
      if(e.waypoint)e.waypoint.set(e.pos.x,e.pos.y,e.pos.z);
    });
    return;
  }
  spawnQueue=[];intermission=0;
  player.pos.set(profile.camera.position[0],0,
    profile.camera.position[2]);
  player.yaw=profile.camera.yaw||0;
  player.pitch=profile.camera.pitch||0;
  player.hp=player.maxHp;
  damageGraceUntil=gameTime+9999;shake=0;
  spawned.forEach(function(e,i){
    if(e.state!=="dying")
      perfPinEnemy(e,profile.composition[i],profile);
  });
  perfRefreshEffects(profile,spawned);
}
function perfSampleProfile(profile,spawned,cb){
  var cfg=CONFIG.validation.perf;
  var samples=[],frameTimes=[];
  var framesSeen=0,lastTs=null,started=Date.now();
  var finished=false;
  function finish(reason){
    if(finished)return;finished=true;
    var draw=perfDrawStats(samples);
    var snapshot=drawPassSnapshot({
      total:draw.total,scene:draw.scenePass,
      shadow:draw.shadow,post:draw.post,
      shadowPeak:draw.shadowPeak});
    var frame=perfFrameStats(frameTimes);
    var counts=perfCompositionCounts(profile);
    var alive=spawned.filter(function(e){
      return e.state!=="dying";}).length;
    var budgets=perfBudgetEvaluation(profile,{
      scene:snapshot.scene,shadow:draw.shadow,
      post:draw.post,viewmodel:snapshot.viewmodel,
      enemiesFx:snapshot.enemiesFx});
    var complete=samples.length>=cfg.sampleFrames&&
      alive===counts.total&&!fatalState.shown&&budgets.met;
    cb({
      id:profile.id,label:profile.label,
      declared:JSON.parse(JSON.stringify(profile)),
      mapName:MAP_NAMES[profile.map],
      composition:counts,
      status:complete?"pass":"fail",
      detail:reason||(complete?"medição completa":
        (!budgets.met?"orçamento por subsistema estourado: "+
          perfBudgetSummary(budgets):"medição incompleta")),
      warmupFrames:cfg.warmupFrames,
      sampleFrames:samples.length,
      requestedFrames:cfg.sampleFrames,
      durationMs:Date.now()-started,
      draws:{total:draw.total,scene:snapshot.scene,
        shadow:draw.shadow,shadowPeak:draw.shadowPeak,
        post:draw.post,viewmodel:snapshot.viewmodel,
        enemiesFx:snapshot.enemiesFx,
        scenePass:draw.scenePass},
      triangles:{mean:draw.triangles,
        peak:draw.trianglesPeak},
      geometries:{mean:draw.geometries,
        peak:draw.geometriesPeak},
      frame:frame,
      entities:{enemies:alive,
        projectiles:projectiles.length,
        friendlyProjectiles:friendlyProjectiles.length,
        particles:pActiveCount},
      budgets:budgets,
      target:perfTargetEvaluation(profile,draw.total,
        frame.meanMs,softwareGL)
    });
  }
  function tick(ts){
    if(finished)return;
    try{perfPinStage(profile,spawned);}catch(e){}
    var frameDt=lastTs!==null&&ts>lastTs?ts-lastTs:0;
    lastTs=ts;framesSeen++;
    if(framesSeen>cfg.warmupFrames&&
       lastPassCalls.total>0){
      samples.push({total:lastPassCalls.total,
        scene:lastPassCalls.scene,
        shadow:lastPassCalls.shadow,
        post:lastPassCalls.post,
        triangles:renderer.info.render.triangles,
        geometries:renderer.info.memory.geometries});
      if(frameDt>0)frameTimes.push(frameDt);
    }
    if(samples.length>=cfg.sampleFrames){
      finish("");return;
    }
    if(Date.now()-started>=cfg.timeoutMs){
      finish("timeout após "+samples.length+"/"+
        cfg.sampleFrames+" frames amostrados");
      return;
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
function runPerfScenarios(doneCb){
  if(perfRunning||probeRunning)return false;
  perfRunning=true;
  var startedAt=Date.now();
  var errorsAtStart=bhBootErrors.length;
  var snap=validationSnapshotSave();
  settings.gameMode="normal";settings.difficulty="normal";
  settings.bloom=true; /* palco mede o pós declarado */
  settings.tutorialDone=true;settings.muted=true;
  settings.fpsCap=0;settings.diag=false;
  AudioSys.muted=true;pendingChallenge=null;
  if(ghostReplay)stopGhostReplay();
  var profiles=perfProfiles();
  var results=[];
  function finish(){
    var restored=false,restoreDetail="";
    try{
      restored=validationRestoreSave(snap);
      restoreDetail=snap.raw===null?
        "chave do save removida (não existia antes)":
        "bruto do save restaurado byte a byte";
    }catch(e){
      restoreDetail="exceção ao restaurar: "+
        (e&&e.message?e.message:e);
    }
    var runtimeErrors=bhBootErrors.slice(errorsAtStart);
    var steps=results.map(function(r){
      return validationStepRecord(r.id,r.label,r.status,
        "DRAW "+r.draws.total+" (cena "+r.draws.scene+
        " · sombra "+r.draws.shadow+" pico "+
        r.draws.shadowPeak+" · pós "+r.draws.post+
        " · arma "+r.draws.viewmodel+" · inim/fx "+
        r.draws.enemiesFx+") · TRI "+r.triangles.mean+
        " · GEO "+r.geometries.mean+" · frame "+
        r.frame.meanMs+" ms ("+r.frame.fpsMean+" FPS)"+
        " · meta draws <="+r.target.drawTarget+": "+
        (r.target.drawMet?"atingida":"NÃO atingida")+
        " · "+perfBudgetSummary(r.budgets),
        r.durationMs);
    });
    steps.push(validationStepRecord("save-restaurado",
      "Save do jogador restaurado",
      restored?"pass":"fail",restoreDetail,0));
    steps.push(validationStepRecord("sem-erros-runtime",
      "Sem erros durante os cenários",
      runtimeErrors.length===0&&!fatalState.shown
        ?"pass":"fail",
      "erros="+runtimeErrors.length+
      ", tela fatal="+(fatalState.shown?fatalState.kind:"não"),
      0));
    var summary=validationSummarize(steps);
    perfResult={done:true,version:CONFIG.version,
      startedAt:new Date(startedAt).toISOString(),
      finishedAt:new Date().toISOString(),
      durationMs:Date.now()-startedAt,
      ok:summary.ok,total:summary.total,
      passed:summary.passed,skipped:summary.skipped,
      failed:summary.failed,failures:summary.failures,
      steps:steps,profiles:results,
      targetsMet:results.length>0&&results.every(
        function(r){return r.target.met;}),
      drawTargetsMet:results.length>0&&results.every(
        function(r){return r.target.drawMet;}),
      saveRestored:restored,
      environment:validationEnvironment(),
      note:softwareGL?
        "WebGL por software: draws/triângulos/geometrias "+
        "são comparáveis; frame time/FPS NÃO provam "+
        "desempenho em aparelho físico.":
        "Hardware gráfico: frame time/FPS valem pra este "+
        "aparelho, resolução e qualidade declarados."};
    window.__bugHunterPerfResult=perfResult;
    perfRunning=false;
    var lines=["BUG HUNTER "+CONFIG.version+
      " — cenários de performance: "+summary.passed+"/"+
      summary.total+" passos em "+perfResult.durationMs+
      " ms"+(summary.ok?" (medição completa)":" (FALHOU)")];
    results.forEach(function(r){
      lines.push((r.status==="pass"?"ok   ":"FALHA")+" "+
        r.label+" — DRAW "+r.draws.total+
        " (cena "+r.draws.scene+" · sombra "+
        r.draws.shadow+"/"+r.draws.shadowPeak+" · pós "+
        r.draws.post+" · arma "+r.draws.viewmodel+
        " · inim/fx "+r.draws.enemiesFx+") TRI "+
        r.triangles.mean+" GEO "+r.geometries.mean+
        " frame "+r.frame.meanMs+" ms ("+
        r.frame.fpsMean+" FPS) · meta <="+
        r.target.drawTarget+": "+
        (r.target.drawMet?"ok":"NÃO atingida")+" · "+
        perfBudgetSummary(r.budgets));
    });
    lines.push(perfResult.note);
    lines.push("save restaurado: "+(restored?"sim":"NÃO"));
    showTestOverlay(lines);
    if(window.console)console.log("[BUG HUNTER perf] "+
      lines[0]);
    if(doneCb)doneCb(perfResult);
  }
  (function nextProfile(i){
    if(i>=profiles.length){finish();return;}
    var profile=profiles[i];
    var spawned=[];
    try{spawned=perfSetupProfile(profile);}
    catch(e){
      results.push({id:profile.id,label:profile.label,
        declared:JSON.parse(JSON.stringify(profile)),
        mapName:MAP_NAMES[profile.map],
        composition:perfCompositionCounts(profile),
        status:"fail",
        detail:"exceção no palco: "+
          (e&&e.message?e.message:e),
        warmupFrames:CONFIG.validation.perf.warmupFrames,
        sampleFrames:0,
        requestedFrames:CONFIG.validation.perf.sampleFrames,
        durationMs:0,
        draws:{total:0,scene:0,shadow:0,shadowPeak:0,
          post:0,viewmodel:0,enemiesFx:0,scenePass:0},
        triangles:{mean:0,peak:0},
        geometries:{mean:0,peak:0},
        frame:perfFrameStats([]),
        entities:{enemies:0,projectiles:0,
          friendlyProjectiles:0,particles:0},
        budgets:perfBudgetEvaluation(profile,{}),
        target:perfTargetEvaluation(profile,0,0,softwareGL)});
      nextProfile(i+1);return;
    }
    perfSampleProfile(profile,spawned,function(result){
      results.push(result);
      nextProfile(i+1);
    });
  })(0);
  return true;
}

/* ----- cenário de PWA ----- */
var pwaScenarioResult=null,pwaScenarioRunning=false;
function pwaWaitFor(cond,timeoutMs){
  var started=Date.now();
  return new Promise(function(resolve){
    (function poll(){
      var value=null,ok=false;
      try{value=cond();ok=!!value;}catch(e){ok=false;}
      if(ok||Date.now()-started>=timeoutMs){
        resolve({ok:ok,value:value,
          waitedMs:Date.now()-started});
        return;
      }
      setTimeout(poll,100);
    })();
  });
}
function pwaWaitForPromise(fn,timeoutMs){
  var started=Date.now();
  return new Promise(function(resolve){
    (function poll(){
      Promise.resolve()
        .then(fn)
        .then(function(value){
          if(value||Date.now()-started>=timeoutMs){
            resolve({ok:!!value,value:value,
              waitedMs:Date.now()-started});
            return;
          }
          setTimeout(poll,150);
        })
        .catch(function(){
          if(Date.now()-started>=timeoutMs){
            resolve({ok:false,value:null,
              waitedMs:Date.now()-started});
            return;
          }
          setTimeout(poll,150);
        });
    })();
  });
}
function pwaWithTimeout(promise,timeoutMs,label){
  return Promise.race([promise,
    new Promise(function(resolve,reject){
      setTimeout(function(){
        reject(new Error(label+" não respondeu em "+
          timeoutMs+" ms"));
      },timeoutMs);
    })]);
}
function runPwaScenario(doneCb){
  if(pwaScenarioRunning)return false;
  pwaScenarioRunning=true;
  var startedAt=Date.now();
  var steps=[];
  var controllerChangesAtStart=
    pwaDiagnostics.controllerChanges;
  var environmentLimited=false;
  function add(id,label,status,detail,t0){
    steps.push(validationStepRecord(id,label,status,detail,
      t0?Date.now()-t0:0));
  }
  function finish(){
    var summary=validationSummarize(steps);
    pwaScenarioResult={done:true,version:CONFIG.version,
      startedAt:new Date(startedAt).toISOString(),
      finishedAt:new Date().toISOString(),
      durationMs:Date.now()-startedAt,
      ok:summary.ok,total:summary.total,
      passed:summary.passed,skipped:summary.skipped,
      failed:summary.failed,failures:summary.failures,
      steps:steps,environmentLimited:environmentLimited,
      cacheName:pwaCacheName(CONFIG.version),
      diagnostics:JSON.parse(JSON.stringify(pwaDiagnostics)),
      environment:validationEnvironment(),
      note:"A abertura offline aqui prova que o cache "+
        "responde o index sem rede (only-if-cached); "+
        "recarregar a página sem rede é o passo manual / "+
        "tests/pwa-offline.js --browser."};
    window.__bugHunterPwaResult=pwaScenarioResult;
    pwaScenarioRunning=false;
    var lines=["BUG HUNTER "+CONFIG.version+
      " — cenário PWA: "+summary.passed+" ok, "+
      summary.skipped+" pulados, "+summary.failed+
      " falhas em "+pwaScenarioResult.durationMs+" ms"];
    steps.forEach(function(st){
      lines.push((st.status==="pass"?"ok   ":
        st.status==="skip"?"pula ":"FALHA")+" "+st.label+
        " - "+st.detail);
    });
    lines.push(pwaScenarioResult.note);
    showTestOverlay(lines);
    if(window.console)console.log("[BUG HUNTER PWA] "+
      lines[0]);
    if(doneCb)doneCb(pwaScenarioResult);
  }
  var isTop=true;
  try{isTop=window.self===window.top;}catch(e){isTop=false;}
  var canRun=pwaShouldActivate(window.location.protocol,
      isTop)&&"serviceWorker" in navigator&&
    "caches" in window;
  if(!canRun){
    environmentLimited=true;
    add("ambiente","Ambiente permite service worker","skip",
      "protocolo="+window.location.protocol+
      ", topo="+isTop+", serviceWorker="+
      ("serviceWorker" in navigator)+", caches="+
      ("caches" in window)+
      " — hospede em http(s) no topo pra executar; "+
      "validação estática em tests/pwa-offline.js");
    ["registro","ativacao-controller","cache-itens",
     "troca-versao","offline-cache","instalacao"]
      .forEach(function(id){
        add(id,"Cenário PWA ("+id+")","skip",
          "ambiente não permite service worker");
      });
    finish();return true;
  }
  var currentCache=pwaCacheName(CONFIG.version);
  var registration=null;
  var t0=Date.now();
  navigator.serviceWorker.register(CONFIG.pwa.serviceWorker)
    .then(function(reg){
      registration=reg;
      add("registro","Registro do service worker","pass",
        "scope="+reg.scope+", script="+
        (reg.active||reg.waiting||reg.installing
          ?(reg.active||reg.waiting||reg.installing)
            .scriptURL:"sem worker ainda"),t0);
      return pwaWithTimeout(navigator.serviceWorker.ready,
        20000,"serviceWorker.ready");
    })
    .then(function(readyReg){
      registration=readyReg||registration;
      var worker=registration&&(registration.active||
        registration.waiting||registration.installing);
      return pwaWaitFor(function(){
        return navigator.serviceWorker.controller;
      },12000).then(function(waited){
        var changed=pwaDiagnostics.controllerChanges>
          controllerChangesAtStart;
        add("ativacao-controller",
          "Ativação e controllerchange",
          waited.ok?"pass":"fail",
          "worker="+(worker?worker.state:"?")+
          ", controller="+!!navigator.serviceWorker.controller+
          ", controllerchange nesta sessão="+
          pwaDiagnostics.controllerChanges+
          (changed?" (observado no cenário)":
            " (já controlava antes do cenário)"),
          t0);
      });
    })
    .then(function(){
      var tCache=Date.now();
      return caches.keys().then(function(names){
        if(names.indexOf(currentCache)<0){
          add("cache-itens","Itens do cache da versão",
            "fail","cache "+currentCache+
            " ausente; caches="+names.join(", "),tCache);
          return null;
        }
        return caches.open(currentCache)
          .then(function(cache){return cache.keys();})
          .then(function(requests){
            var urls=requests.map(function(r){return r.url;});
            var coverage=pwaCacheCoverage(urls);
            add("cache-itens","Itens do cache da versão",
              coverage.complete?"pass":"fail",
              "presentes="+coverage.present.length+"/"+
              pwaPrecacheUrls().length+
              (coverage.missing.length?
                ", faltando="+coverage.missing.join(", "):"")+
              ", falhas de precache registradas="+
              pwaDiagnostics.precacheFailures.length,
              tCache);
          });
      });
    })
    .then(function(){
      /* troca de versão: cache antigo sintético + novo
         worker (mesmo script, URL de teste) ativando — a
         ativação tem que remover o antigo e manter o atual;
         depois o registro canônico é restaurado */
      var tSwap=Date.now();
      var oldName=CONFIG.pwa.cachePrefix+
        "v0.0.0-pwa-test";
      var changesBefore=pwaDiagnostics.controllerChanges;
      return caches.open(oldName)
        .then(function(cache){
          return cache.put("./__pwa_old_test__.txt",
            new Response("cache antigo de teste"));
        })
        .then(function(){
          return navigator.serviceWorker.register(
            CONFIG.pwa.serviceWorker+
            "?bhPwaTest="+Date.now());
        })
        .then(function(){
          return pwaWaitForPromise(function(){
            return caches.keys().then(function(names){
              return names.indexOf(oldName)<0&&
                names.indexOf(currentCache)>=0
                ?names:null;
            });
          },20000);
        })
        .then(function(waited){
          return caches.keys().then(function(names){
            var removed=names.indexOf(oldName)<0;
            var kept=names.indexOf(currentCache)>=0;
            add("troca-versao",
              "Troca de versão remove cache antigo",
              removed&&kept?"pass":"fail",
              "cache antigo "+oldName+" removido="+removed+
              ", cache atual mantido="+kept+
              ", controllerchanges no cenário="+
              (pwaDiagnostics.controllerChanges-
                changesBefore)+", espera="+waited.waitedMs+
              " ms, caches="+names.join(", "),tSwap);
            if(!removed)
              return caches.delete(oldName);
            return null;
          });
        })
        .catch(function(err){
          add("troca-versao",
            "Troca de versão remove cache antigo","fail",
            "exceção: "+(err&&err.message?err.message:err)+
            " (cache sintético limpo manualmente, sem "+
            "provar a ativação)",tSwap);
          return caches.delete(oldName);
        })
        .then(function(){
          return navigator.serviceWorker.register(
            CONFIG.pwa.serviceWorker);
        })
        .then(function(reg){
          registration=reg;
          return pwaWithTimeout(
            navigator.serviceWorker.ready,20000,
            "serviceWorker.ready (registro canônico)");
        });
    })
    .then(function(){
      var tOffline=Date.now();
      return caches.match("./index.html",
          {ignoreSearch:true})
        .then(function(hit){
          if(!hit){
            add("offline-cache",
              "Abertura offline pelo cache","fail",
              "caches.match(./index.html) vazio",tOffline);
            return null;
          }
          return hit.clone().text().then(function(text){
            var hasVersion=text.indexOf(
              'version:"'+CONFIG.version+'"')>=0;
            var onlyCached=fetch("./index.html",{
              cache:"only-if-cached",mode:"same-origin"})
              .then(function(res){
                return !!(res&&res.ok);
              })
              .catch(function(){return false;});
            return onlyCached.then(function(fetchOk){
              add("offline-cache",
                "Abertura offline pelo cache",
                hasVersion&&fetchOk?"pass":"fail",
                "index no cache com a versão="+hasVersion+
                ", fetch only-if-cached="+fetchOk+
                " (sem rede; reload offline é manual/script)",
                tOffline);
            });
          });
        });
    })
    .then(function(){
      var standalone=window.matchMedia&&
        window.matchMedia("(display-mode: standalone)")
          .matches;
      if(pwaDiagnostics.installed||standalone)
        add("instalacao","Instalação do PWA","pass",
          "appinstalled="+pwaDiagnostics.installed+
          ", display-mode standalone="+!!standalone);
      else if(pwaDiagnostics.installPrompt)
        add("instalacao","Instalação do PWA","pass",
          "beforeinstallprompt recebido; botão Instalar "+
          "disponível no menu");
      else
        add("instalacao","Instalação do PWA","skip",
          "navegador ainda não ofereceu instalação nesta "+
          "sessão (critério dele); roteiro manual no README");
      finish();
    })
    .catch(function(err){
      environmentLimited=false;
      add("cenario-pwa","Cenário PWA","fail",
        "exceção: "+(err&&err.message?err.message:err),t0);
      finish();
    });
  return true;
}

/* ----- sequência ?test ----- */
var validationRunning=false;
function runValidationSequence(doneCb){
  if(validationRunning)return false;
  validationRunning=true;
  var mode=bhTestValue||"all";
  var results={mode:mode};
  function done(){
    validationRunning=false;
    window.__bugHunterValidationResult=results;
    if(doneCb)doneCb(results);
  }
  function runPwa(){
    if(mode==="all"||mode==="pwa")
      runPwaScenario(function(r){results.pwa=r;done();});
    else done();
  }
  function runPerf(){
    if(mode==="all"||mode==="perf")
      runPerfScenarios(function(r){results.perf=r;runPwa();});
    else runPwa();
  }
  if(mode==="all"||mode==="boot")
    runBootProbe(function(r){results.probe=r;runPerf();});
  else runPerf();
  return true;
}
if(bhProbeMode)
  setTimeout(function(){runValidationSequence();},400);
})();
