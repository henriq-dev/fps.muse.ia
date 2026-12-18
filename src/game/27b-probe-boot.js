/* 27b · probe de boot e partida (?test, v1.3.5)
   (divisao da secao 27 na v1.3.7). */
/* ===== Probe de boot e partida (v1.3.5, auditoria) =====
   O smoke prova regras puras; o probe prova a partida: com
   ?test na URL ele joga uma sequência curta e determinística
   pelos caminhos reais do jogo (startGame, spawn da onda,
   tryShoot com raycast, coleta de pickup, pausa/retomada,
   save, game over, retorno ao menu) e publica o resultado
   estruturado em window.__bugHunter.probe.result() e
   window.__bugHunterProbeResult, com done=true no fim - a
   automação espera esse sinal, sem depender de dump-dom com
   o loop infinito rodando. Erros de window.onerror,
   unhandledrejection (coletados desde o prelude, só em modo
   de teste) e perda de contexto WebGL entram no resultado.
   Save do jogador: antes de jogar, o probe guarda o bruto do
   localStorage e uma cópia das settings; no fim restaura os
   dois byte a byte (inclusive apagar a chave se não existia)
   e confere a restauração como passo do resultado. O que o
   probe NÃO prova: Pointer Lock real, toque, gamepad, áudio
   audível, instalação do PWA e FPS em aparelho físico. */
function probeStepRecord(id,label,ok,detail,ms){
  return{id:String(id||""),label:String(label||id||""),
    ok:!!ok,detail:String(detail||"").slice(0,240),
    ms:Math.max(0,Math.round(+ms||0))};
}
function probeSummarize(steps){
  var list=Array.isArray(steps)?steps:[];
  var passed=0,failures=[];
  for(var i=0;i<list.length;i++){
    if(list[i]&&list[i].ok)passed++;
    else failures.push(list[i]?list[i].id:"?");
  }
  return{total:list.length,passed:passed,
    failed:list.length-passed,
    ok:list.length>0&&passed===list.length,failures:failures};
}
function probeSaveRestored(beforeRaw,afterRaw){
  return beforeRaw===afterRaw;
}
var probeResult=null,probeRunning=false,probeContextLost=0;
function probeWaitFor(cond,timeoutMs,cb){
  var started=Date.now();
  (function poll(){
    var ok=false;
    try{ok=!!cond();}catch(e){ok=false;}
    if(ok||Date.now()-started>=timeoutMs){
      cb(ok,Date.now()-started);return;
    }
    setTimeout(poll,50);
  })();
}
function runBootProbe(doneCb){
  if(probeRunning)return false;
  probeRunning=true;
  var startedAt=Date.now();
  var steps=[];
  var errorsAtStart=bhBootErrors.length;
  probeContextLost=0;
  function onContextLost(){probeContextLost++;}
  if(renderer&&renderer.domElement)
    renderer.domElement.addEventListener(
      "webglcontextlost",onContextLost);
  /* retrato do save real: bruto + settings em memória */
  var snap={raw:storeGet(CONFIG.save.key),
    settingsJson:JSON.stringify(settings),
    lastReplay:lastReplay,replayRec:replayRec,
    bestScore:bestScore};
  /* partida determinística: modo/dificuldade normais, sem
     tutorial, sem som, sem trava de FPS — tudo em memória,
     restaurado no fim junto do save */
  settings.gameMode="normal";settings.difficulty="normal";
  settings.tutorialDone=true;settings.muted=true;
  settings.fpsCap=0;AudioSys.muted=true;
  /* qualidade baixa durante o probe: em WebGL por software o
     frame leva segundos e o spawn natural (tempo de jogo)
     demoraria minutos de relógio; o palco é declarado e a
     qualidade do jogador volta na restauração */
  settings.quality="low";qualitySetting="low";applyQuality();
  /* comparação de execuções (v1.4.1): partida anterior semeada
     no palco (restaurada com o save no fim) pra tela de game
     over mostrar atual × anterior de verdade */
  settings.recentRuns=[buildRunSummary({score:100,wave:1,
    kills:2,time:60,shotsFired:10,shotsHit:5,
    dominant:{type:"bug",share:0.6},mode:"normal",
    difficulty:"normal",died:true,pressureLevel:0})];
  pendingChallenge=null;
  if(ghostReplay)stopGhostReplay();
  function visible(id){
    var el=$(id);
    return !!el&&!el.classList.contains("hidden")&&
      window.getComputedStyle(el).display!=="none";
  }
  var queue=[
    ["boot-sem-excecao","Boot sem exceção JS",function(next){
      var errs=bhBootErrors.slice(0,errorsAtStart);
      next(errs.length===0&&!fatalState.shown,
        errs.length?errs.map(function(e){
          return e.kind+": "+e.message;}).join(" | ")
          :"nenhum erro registrado desde o prelude"+
           (fatalState.shown?" (tela fatal: "+fatalState.kind+")":""));
    }],
    ["menu-visivel","Menu inicial visível",function(next){
      next(mode==="menu"&&visible("menuOv"),
        "mode="+mode+", menuOv "+(visible("menuOv")?
          "visível":"oculto"));
    }],
    ["renderer-cena","Renderer, cena e primeiro frame",
     function(next){
      var base=!!(renderer&&scene&&camera&&
        renderer.domElement&&
        renderer.domElement.parentNode===$("game")&&
        scene.children.length>0);
      if(!base){next(false,"renderer/cena/camera ausentes");return;}
      probeWaitFor(function(){return lastPassCalls.total>0;},
        12000,function(ok,waited){
          next(ok,"draws do frame="+lastPassCalls.total+
            ", objetos na cena="+scene.children.length+
            ", WebGL "+(softwareGL?"por software":"de hardware")+
            ", espera "+waited+" ms");
        });
    }],
    ["inicio-partida","Início de partida (startGame)",
     function(next){
      startGame(false);
      next(mode==="playing"&&wave>=1&&
        $("hud").classList.contains("on"),
        "mode="+mode+", onda="+wave+", mapa="+
        MAP_NAMES[currentMap]);
    }],
    ["spawn-onda","Spawn natural da onda",function(next){
      probeWaitFor(function(){return enemies.length>0;},
        20000,function(ok,waited){
          next(ok&&waveSpawned>0,
            "inimigos vivos="+enemies.length+
            (enemies.length?", primeiro="+enemies[0].type:"")+
            ", spawnados="+waveSpawned+"/"+waveQueueTotal+
            ", espera "+waited+" ms");
        });
    }],
    ["tiro-dano-morte","Tiro, dano e morte de inimigo",
     function(next){
      /* palco determinístico: limpa a onda natural (já provada
         no passo anterior), congela a fila e põe um bug a 4,5 m
         na frente da câmera; o tiro é o tryShoot real, com
         raycast, dano e killEnemy de verdade */
      clearEntities();
      spawnQueue=["bug"];spawnTimer=1e9;
      var e=spawnEnemy("bug",null,
        {x:player.pos.x,z:player.pos.z-4.5,map:currentMap});
      e.state="active";e.spawnT=1;
      /* nascimento anima a escala de ~0 ate scaleF: sem isto o
         alvo fica invisível pro raycast (achado do 1º probe) */
      e.group.scale.setScalar(e.scaleF||1);
      e.group.rotation.set(0,0,0);
      var hp0=e.hp,kills0=kills,shots0=shotsFired,
        hits0=shotsHit,ammo0=curW().ammo;
      var dx=e.pos.x-player.pos.x,dz=e.pos.z-player.pos.z;
      player.yaw=Math.atan2(-dx,-dz);
      player.pitch=Math.atan2((e.eyeY||0.75)-player.eyeH,
        Math.sqrt(dx*dx+dz*dz));
      recoilPitch=0;shake=0;
      updateCameraAndGun(0.016,0);
      e.group.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      var tiros=0;
      while(e.state!=="dying"&&tiros<8){
        lastShotAt=-9;recoilPitch=0;
        tryShoot();tiros++;
      }
      next(shotsFired>shots0&&shotsHit>hits0&&
        e.hp<hp0&&e.state==="dying"&&kills===kills0+1,
        "tiros="+tiros+", acertos="+(shotsHit-hits0)+
        ", hp "+hp0+"->"+Math.round(e.hp)+
        ", estado="+e.state+", abates="+kills+
        ", munição "+ammo0+"->"+curW().ammo);
    }],
    ["pickup","Coleta de pickup (pamonha)",function(next){
      player.hp=50;
      var p=spawnPickup("pamonha",player.pos.x,player.pos.z);
      updatePickups(0.016);
      next(player.hp>50&&pickups.indexOf(p)<0,
        "hp 50->"+Math.round(player.hp)+
        ", pickup coletado="+(pickups.indexOf(p)<0));
    }],
    ["objetivo-marcadores","Objetivo no HUD e indicadores de borda",
     function(next){
      /* palco: bug atrás do jogador + núcleo raro ao lado;
         objetivo legível e os dois indicadores na borda */
      clearEntities();
      spawnQueue=["bug"];spawnTimer=1e9;
      player.yaw=0;player.pitch=0;player.hp=50;
      var e=spawnEnemy("bug",null,
        {x:player.pos.x,z:player.pos.z+6,map:currentMap});
      e.state="active";e.spawnT=1;
      e.group.scale.setScalar(e.scaleF||1);
      spawnPickup("rare",player.pos.x+8,player.pos.z+2);
      updateHUD();
      updateEdgeMarkers(0,true);
      var waveText=$("waveNum").textContent;
      var leftText=$("enemiesLeft").textContent;
      var missionText=$("missionDesc").textContent;
      var on=0,threat=0,pickup=0;
      HUD_EL.edgeMarkers.forEach(function(el){
        if(!el.classList.contains("on"))return;
        on++;
        if(el.classList.contains("pickup"))pickup++;
        else threat++;
      });
      next(waveText.indexOf("ONDA")>=0&&
        leftText.indexOf("RESTANTES")>=0&&
        missionText.length>0&&threat>=1&&pickup>=1,
        "objetivo=\""+waveText+"\" / \""+leftText+
        "\", missão=\""+missionText+"\", marcadores="+on+
        " (ameaça="+threat+", pickup="+pickup+")");
    }],
    ["chefao-spawn-fases","Spawn dos 4 chefões e fases 2/3",
     function(next){
      /* v1.4.2 (P1 da auditoria v1.4.1): o spawn de chefão
         quebrava no builder (addBossDetails usava e.group antes
         de existir) e nenhum teste forçava esse caminho. Aqui
         cada chefão nasce pelo spawnEnemy real, um por vez, e
         precisa ter grupo na cena, hitMeshes com cabeça, barra
         (flutuante oculta + barra do HUD), detalhes anexados
         (bossDetailMeshes) e transição de fase 2 (escudo) e 3
         pelo damageEnemy real, sem morrer. */
      var details=[],okAll=true;
      BOSS_CYCLE.forEach(function(type){
        clearEntities();
        spawnQueue=["bug"];spawnTimer=1e9;
        var e=spawnEnemy(type,null,
          {x:player.pos.x,z:player.pos.z-8,map:currentMap});
        e.state="active";e.spawnT=1;
        e.group.scale.setScalar(e.scaleF||1);
        var head=false,refs=true;
        e.hitMeshes.forEach(function(m){
          if(m.userData.part==="head")head=true;
          if(m.userData.enemyRef!==e)refs=false;
        });
        updateBossBar();
        var barOk=!!(e.barGroup&&e.barFg&&
          e.barGroup.parent===e.group&&!e.barGroup.visible&&
          HUD_EL.bossBarWrap.style.display==="block"&&
          HUD_EL.bossName.textContent.indexOf("FASE 1/3")>=0);
        var spawnOk=!!(e.boss&&e.group&&e.group.parent===scene&&
          e.group.visible&&e.hitMeshes.length>0&&head&&refs&&
          e.bossDetailMeshes>=5&&e.bossPhase===1&&barOk);
        e.hp=e.maxHp*0.6;
        damageEnemy(e,1,"body",null,null,false);
        /* visual da fase 2 (v1.4.4): escudo visível na cor
           declarada e escala finita (regressão do NaN) */
        animateEnemy(e,0.016,false);
        var phase2=e.bossPhase===2&&!!e.shieldMesh&&
          e.shieldMesh.visible&&
          isFinite(e.shieldMesh.scale.x)&&
          e.shieldMesh.material.color.getHex()===
            bossPhaseVisualFor(2,settings.colorblind).shield&&
          !!e.phaseVisual;
        e.hp=e.maxHp*0.3;
        damageEnemy(e,1,"body",null,null,false);
        animateEnemy(e,0.016,false);
        var phase3=e.bossPhase===3&&!!e.shieldMesh&&
          !e.shieldMesh.visible&&e.state!=="dying"&&e.hp>0&&
          !!e.phaseVisual&&e.phaseVisual.heat!==0&&
          e.phaseVisual.smoke===true;
        updateBossBar();
        var bar3=HUD_EL.bossName.textContent
          .indexOf("FASE 3/3")>=0;
        var ok=spawnOk&&phase2&&phase3&&bar3;
        okAll=okAll&&ok;
        details.push(type+" spawn="+spawnOk+
          " detalhes="+(e.bossDetailMeshes||0)+
          " hit="+e.hitMeshes.length+
          " fase2="+phase2+" fase3="+phase3);
      });
      clearEntities();
      spawnQueue=["bug"];spawnTimer=1e9;
      shake=0;updateBossBar();
      next(okAll,details.join("; "));
    }],
    ["dano-visual-fx","Dano visual, plasma e fumaça (v1.4.4)",
     function(next){
      /* estágio de dano escurece o corpo sem depender da
         barra; pools de fumaça/plasma/anel respondem e o
         perfil de tiro por arma está fiado */
      clearEntities();
      spawnQueue=["bug"];spawnTimer=1e9;
      var e=spawnEnemy("bot",null,
        {x:player.pos.x,z:player.pos.z-8,map:currentMap});
      e.state="active";e.spawnT=1;
      e.group.scale.setScalar(e.scaleF||1);
      var baseHex=e.mats.body.color.getHex();
      e.hp=e.maxHp*0.2;
      animateEnemy(e,0.016,false);
      var stageVal=e.dmgStage;
      var stageOk=stageVal===3&&
        e.mats.body.color.getHex()!==baseHex;
      var smokeOk=spawnSmokePuff(e.pos.x,1.6,e.pos.z,0.6,0.9,true);
      var plasmaOk=spawnPlasmaOrb(camera.position,
        new THREE.Vector3(e.pos.x,1.6,e.pos.z),
        weaponFxProfileFor("rifle"));
      spawnGroundRing(e.pos.x,e.pos.z,0xffa53d,false);
      var fxOk=weaponFxProfileFor("shotgun").smoke>0&&
        weaponFxProfileFor("pistol").flashH<
          weaponFxProfileFor("shotgun").flashH;
      clearEntities();
      spawnQueue=["bug"];spawnTimer=1e9;
      next(stageOk&&smokeOk&&plasmaOk&&fxOk,
        "estágio="+stageVal+" escureceu="+
        (e.mats.body.color.getHex()!==baseHex)+
        " fumaça="+smokeOk+" plasma="+plasmaOk+" fx="+fxOk);
    }],
    ["atmosfera-cenario","Atmosfera e cenário (v1.4.5)",
     function(next){
      var layersOk=visual3Layers.length===4&&
        visual3Layers.every(function(layer,map){
          var st=visual3Stats.perMap[map];
          return layer&&layer.group&&st.towers>0&&
            st.towers<=CONFIG.visual3.backdropTowerCapPerMap&&
            st.nearDetails>0&&
            st.nearDetails<=CONFIG.visual3.nearDetailCapPerMap&&
            st.dynamicDraws.low<=
              CONFIG.visual3.dynamicCapPerMap.low&&
            st.dynamicDraws.med<=
              CONFIG.visual3.dynamicCapPerMap.med&&
            st.dynamicDraws.high<=
              CONFIG.visual3.dynamicCapPerMap.high&&
            layer.clouds.length>0&&layer.moon&&
            layer.fans.length===2&&layer.sirens.length===1&&
            layer.cables&&layer.screenMesh;
        });
      var puddlesOk=puddleDataByMap[1].length>=12&&
        puddleDataByMap[2].length>=8&&
        !!visual3Layers[1].ripples&&!!visual3Layers[2].ripples;
      qualityLevel="low";syncAtmosphereVisibility();
      var lowOk=visual3Layers.every(function(layer){
        return !layer.drones.visible&&
          layer.clouds.filter(function(c){return c.visible;})
            .length<=CONFIG.visual3.cloudCap.low;
      });
      qualityLevel="high";syncAtmosphereVisibility();
      updateAtmosphere(0.016,2.5);
      var highOk=visual3Layers[currentMap].group.visible&&
        visual3Layers[currentMap].drones.visible;
      applyQuality();
      next(layersOk&&puddlesOk&&lowOk&&highOk,
        "camadas="+layersOk+" poças="+puddlesOk+
        " baixa leve="+lowOk+" alta viva="+highOk+
        " torres="+visual3Stats.perMap.map(function(st){
          return st.towers;}).join("/")+
        " detalhe="+visual3Stats.perMap.map(function(st){
          return st.nearDetails;}).join("/"));
    }],
    ["otimizacao-visual","Otimização visual e perfis (v1.4.6)",
     function(next){
      var aoOk=visual4Stats.aoPerMap.every(function(n){
        return n>0&&n<=CONFIG.visual4.contact.staticCapPerMap;});
      var beamsOk=beamMeshes.every(function(inst,map){
        return !!inst&&visual4Stats.beamsPerMap[map]>0&&
          visual4Stats.beamsPerMap[map]<=
            CONFIG.visual4.beams.capPerMap&&
          !inst.castShadow;});
      syncBeamVisibility("low");
      var beamsLowOk=beamMeshes.every(function(inst){
        return inst.count===0;});
      syncBeamVisibility(graphicsProfile);
      /* FX instanciado: spawn real nos 4 pools, 1 draw cada */
      spawnScorch(new THREE.Vector3(0,0.1,0),
        new THREE.Vector3(0,1,0));
      spawnImpactFx(new THREE.Vector3(0,1.4,-3),"headshot");
      spawnPlasmaOrb(new THREE.Vector3(0,1.4,0),
        new THREE.Vector3(0,1.4,-9),
        weaponFxProfileFor("rifle"));
      updateScorch(0.016);updateImpactFx(0.016);
      updatePlasmaOrbs(0.016);syncContactShadows();
      if(contactShadowMesh.count===0&&allEnemyEntities.length){
        /* palco sem vivo visível: mostra um do pool só pra
           provar a sincronização, e esconde de volta */
        var sample=allEnemyEntities[0];
        sample.group.visible=true;syncContactShadows();
        sample.group.visible=false;
      }
      var fxOk=scorchMesh.count>=1&&impactFlashMesh.count>=1&&
        impactRingMesh.count>=1&&plasmaMesh.count>=1&&
        contactShadowMesh.count>=1&&
        !particles.castShadow;
      /* bloom seletivo desligável e perfil por aparelho */
      var prevQuality=qualitySetting,prevBloom=settings.bloom;
      qualitySetting="high";settings.bloom=false;applyQuality();
      var bloomOffOk=!useBloom&&
        (!fxaaPass||!fxaaPass.enabled);
      settings.bloom=true;applyQuality();
      var profileOk=graphicsProfile===
        graphicsProfileFor("high",isTouch,softwareGL)&&
        moon.shadow.mapSize.x===
          graphicsProfileDef(graphicsProfile).shadowMap;
      qualitySetting=prevQuality;settings.bloom=prevBloom;
      applyQuality();
      next(aoOk&&beamsOk&&beamsLowOk&&fxOk&&bloomOffOk&&
        profileOk,
        "ao/mapa="+visual4Stats.aoPerMap.join("/")+
        " feixes/mapa="+visual4Stats.beamsPerMap.join("/")+
        " feixe baixo=0:"+beamsLowOk+
        " fx instanciado="+fxOk+
        " (marca "+scorchMesh.count+" flash "+
        impactFlashMesh.count+" anel "+impactRingMesh.count+
        " plasma "+plasmaMesh.count+" contato "+
        contactShadowMesh.count+")"+
        " bloom desligável="+bloomOffOk+
        " perfil="+graphicsProfile);
    }],
    ["pausa-retomada","Pausa e retomada",function(next){
      pauseGame();
      var paused=mode==="paused"&&visible("pauseOv");
      /* pressão declarada na pausa (v1.4.1) */
      var pauseText=$("pauseStats").textContent;
      var pressureShown=pauseText.indexOf("Pressão da arena")>=0&&
        pauseText.indexOf("±10%")>=0&&pressureActive();
      resumeGame();
      setTimeout(function(){
        next(paused&&pressureShown&&mode==="playing",
          "pausou="+paused+", pressão na pausa="+pressureShown+
          " ("+pressureLabel(pressureState.level)+
          "), mode após retomar="+mode);
      },300);
    }],
    ["save-grava-rele","Save gravado e relido",function(next){
      settings.playerName="BH-PROBE";
      saveSettings();
      var raw=storeGet(CONFIG.save.key);
      var parsed=null;
      try{parsed=JSON.parse(raw);}catch(e){}
      var relido=parsed?migrateSettings(parsed):null;
      next(!!parsed&&parsed.playerName==="BH-PROBE"&&
        parsed.v===CONFIG.save.version&&
        !!relido&&relido.playerName==="BH-PROBE",
        "chave="+CONFIG.save.key+", versão do save="+
        (parsed?parsed.v:"?")+", marcador relido="+
        (relido?relido.playerName:"?")+
        ", storage "+(storageOK?"localStorage":"memória"));
    }],
    ["game-over","Game over (dano fatal)",function(next){
      /* causa predominante (v1.3.9): drone machuca mais na
         partida, bug dá o golpe final — a tela mostra os dois */
      player.hp=100;
      runDamageTaken=emptyDamageTakenStats(); /* palco declarado */
      damageGraceUntil=0;damagePlayer(40,null,"drone");
      damageGraceUntil=0;damagePlayer(10,null,"bug");
      damageGraceUntil=0;player.hp=20;
      damagePlayer(999,null,"bug");
      setTimeout(function(){
        var tip=$("overTip").textContent;
        var dom=dominantDamageSource(runDamageTaken);
        /* comparação atual × anterior (v1.4.1): resumo desta
           partida entrou no save, o semeado virou anterior e a
           caixa mostra os dois lados */
        var runs=sanitizeRecentRuns(settings.recentRuns);
        var compareText=$("overCompareList").textContent;
        var compareOk=runs.length===2&&runs[1].score===100&&
          runs[0].cause==="drone"&&
          !$("overCompareBox").hidden&&
          compareText.indexOf("ANTERIOR")>=0&&
          compareText.indexOf("Pontos")>=0&&
          compareText.indexOf("Precisão")>=0&&
          compareText.indexOf("Causa predominante")>=0&&
          replayComparisonText().indexOf("anterior")>=0;
        next(mode==="over"&&visible("overOv")&&player.hp===0&&
          dom&&dom.type==="drone"&&compareOk&&
          tip.indexOf("Causa predominante")>=0&&
          tip.indexOf("Drone")>=0&&
          tip.indexOf("Quem te derrubou")>=0,
          "mode="+mode+", hp="+player.hp+
          ", dominante="+(dom?dom.type+" "+
            Math.round(dom.share*100)+"%":"nenhuma")+
          ", comparação="+compareOk+" (atual "+
          (runs[0]?runs[0].score:"?")+" × anterior "+
          (runs[1]?runs[1].score:"?")+")"+
          ", tela de game over "+(visible("overOv")?
            "visível":"oculta"));
      },200);
    }],
    ["retorno-menu","Retorno ao menu",function(next){
      toMenu();
      setTimeout(function(){
        updateMenuVisual(0.016,1);
        var previewOk=gunGroup.visible&&
          $("menuPreviewLabel").textContent.indexOf("PRÉVIA")>=0;
        next(mode==="menu"&&visible("menuOv")&&previewOk,
          "mode="+mode+", menuOv "+(visible("menuOv")?
            "visível":"oculto")+", prévia="+previewOk);
      },120);
    }]
  ];
  function restoreSave(){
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
    qualitySetting=settings.quality;applyQuality();
    syncSoundButtons();updateSettingsUI();syncModeUI();
    if(typeof renderProfile==="function")renderProfile();
    updateHUD();
    return probeSaveRestored(snap.raw,
      storeGet(CONFIG.save.key));
  }
  function finish(){
    var restored=false,restoreDetail="";
    try{
      restored=restoreSave();
      restoreDetail=snap.raw===null?
        "chave do save removida (não existia antes)":
        "bruto do save restaurado byte a byte";
    }catch(e){
      restoreDetail="exceção ao restaurar: "+
        (e&&e.message?e.message:e);
    }
    steps.push(probeStepRecord("save-restaurado",
      "Save do jogador restaurado",restored,restoreDetail,0));
    var runtimeErrors=bhBootErrors.slice(errorsAtStart);
    steps.push(probeStepRecord("sem-erros-runtime",
      "Sem erros durante o probe",
      runtimeErrors.length===0&&probeContextLost===0&&
        !fatalState.shown,
      "erros="+runtimeErrors.length+
      (runtimeErrors.length?" ("+runtimeErrors.map(
        function(e){return e.kind+": "+e.message;})
        .join(" | ")+")":"")+
      ", contexto WebGL perdido="+probeContextLost+
      ", tela fatal="+(fatalState.shown?fatalState.kind:"não"),
      0));
    if(renderer&&renderer.domElement)
      renderer.domElement.removeEventListener(
        "webglcontextlost",onContextLost);
    var summary=probeSummarize(steps);
    probeResult={done:true,version:CONFIG.version,
      startedAt:new Date(startedAt).toISOString(),
      finishedAt:new Date().toISOString(),
      durationMs:Date.now()-startedAt,
      ok:summary.ok,total:summary.total,
      passed:summary.passed,failed:summary.failed,
      failures:summary.failures,steps:steps,
      errors:{boot:bhBootErrors.slice(0,errorsAtStart),
        runtime:runtimeErrors,contextLost:probeContextLost,
        fatal:fatalState.shown?fatalState.kind:null},
      saveRestored:restored,
      environment:{viewport:window.innerWidth+"x"+
          window.innerHeight,
        devicePixelRatio:window.devicePixelRatio||1,
        touch:!!isTouch,softwareGL:!!softwareGL,
        storage:storageOK?"localStorage":"memória",
        userAgent:String(navigator.userAgent||"").slice(0,160)}};
    window.__bugHunterProbeResult=probeResult;
    probeRunning=false;
    var lines=["BUG HUNTER "+CONFIG.version+
      " — probe de boot e partida: "+summary.passed+"/"+
      summary.total+" passos em "+probeResult.durationMs+
      " ms"+(summary.ok?" (ok)":" (FALHOU)")];
    if(smokeResult)lines.push("smoke puro: "+smokeResult.passed+
      "/"+smokeResult.total);
    steps.forEach(function(st){
      lines.push((st.ok?"ok   ":"FALHA")+" "+st.label+
        " - "+st.detail);
    });
    lines.push("save restaurado: "+(restored?"sim":"NÃO"));
    showTestOverlay(lines);
    if(window.console)console.log("[BUG HUNTER probe] "+
      lines[0]);
    if(doneCb)doneCb(probeResult);
  }
  (function runNext(i){
    if(i>=queue.length){finish();return;}
    var item=queue[i],t0=Date.now(),called=false;
    function next(ok,detail){
      if(called)return;called=true;
      steps.push(probeStepRecord(item[0],item[1],ok,detail,
        Date.now()-t0));
      runNext(i+1);
    }
    try{item[2](next);}
    catch(e){
      next(false,"exceção: "+(e&&e.message?e.message:e));
    }
  })(0);
  return true;
}
