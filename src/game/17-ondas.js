/* ============ 17 · ONDAS ============ */
/* Curva de dificuldade e eventos de onda (v1.2.8, item 42):
   funções puras (testáveis fora do jogo), balanceamento em
   CONFIG.waves. O plano da onda (buildWavePlan) decide evento,
   composição, ordem, teto de simultâneos e ritmo a partir de um
   rng: Math.random no Normal/Sobrevivência e a seed data+onda no
   desafio do dia — evento incluso, igual pra todo mundo no mesmo
   dia e em qualquer dificuldade. Chefão a cada 5 e respiro na
   onda seguinte nunca têm evento; evento nunca repete o anterior
   (no desafio, o anterior é recalculado da seed, onda a onda). */
function isBossWave(n){return Math.max(1,Math.floor(+n)||1)%5===0;}
function wavePhaseFor(n){
  n=Math.max(1,Math.floor(+n)||1);
  if(n%5===0)return "boss";
  if(n>1&&n%5===1)return "breathing";
  if(n%5===4)return "peak";
  return "normal";
}
function waveEventDef(eventId){
  return (eventId&&CONFIG.waves.events[eventId])||null;
}
/* total base da fila (sem brutos/evento; no chefão, só a escolta) */
function waveBaseTotal(n){
  var c=CONFIG.waves;
  n=Math.max(1,Math.floor(+n)||1);
  if(isBossWave(n))
    return Math.round(c.bossEscortBase+c.bossEscortPerWave*n);
  var phase=wavePhaseFor(n);
  var mul=phase==="breathing"?c.breathingMul:
    (phase==="peak"?c.peakMul:1);
  return Math.max(4,Math.round(
    (c.totalBase+c.totalPerWave*(n-1))*mul));
}
function waveTotalFor(n,eventId){
  var ev=waveEventDef(eventId);
  var base=waveBaseTotal(n);
  return ev?Math.max(4,Math.round(base*ev.totalMul)):base;
}
function bruteCountForWave(n,eventId){
  n=Math.max(1,Math.floor(+n)||1);
  if(isBossWave(n))return 0;
  if(eventId==="elite")return n>=6?1:0;
  if(eventId)return 0; /* enxame/drones/bônus: composição pura */
  if(n%3!==0)return 0;
  return n>=9?2:1;
}
function waveWeightsFor(n,eventId){
  var ev=waveEventDef(eventId);
  if(ev&&ev.weights)return ev.weights;
  n=Math.max(1,Math.floor(+n)||1);
  var stages=CONFIG.waves.weights,chosen=stages[0];
  for(var i=0;i<stages.length;i++)
    if(n>=stages[i].from)chosen=stages[i];
  return chosen;
}
function pickWaveType(n,roll,eventId){
  var weights=waveWeightsFor(n,eventId);
  var total=0,type;
  for(type in weights)if(type!=="from")total+=weights[type];
  var r=clamp(isFinite(+roll)?+roll:0,0,0.999999)*total;
  var last="bug";
  for(type in weights){
    if(type==="from")continue;
    last=type;
    r-=weights[type];
    if(r<0)return type;
  }
  return last;
}
function waveEventFor(n,rng,prevEventId){
  var c=CONFIG.waves;
  n=Math.max(1,Math.floor(+n)||1);
  if(n<c.eventFromWave||isBossWave(n)||
     wavePhaseFor(n)==="breathing")return null;
  var next=typeof rng==="function"?rng:Math.random;
  if(next()>=c.eventChance)return null;
  var idx=Math.floor(next()*c.eventOrder.length)%c.eventOrder.length;
  if(c.eventOrder[idx]===prevEventId)
    idx=(idx+1)%c.eventOrder.length;
  return c.events[c.eventOrder[idx]];
}
/* evento anterior no desafio, recalculado da seed: a sequência
   inteira é determinística desde a onda 1, então "não repetir"
   vale igual pra todo mundo sem guardar estado no save */
function dailyPrevEventId(key,n){
  var prev="";
  for(var w=CONFIG.waves.eventFromWave;w<n;w++){
    var ev=waveEventFor(w,dailyWaveRng(key,w),prev);
    prev=ev?ev.id:"";
  }
  return prev;
}
function waveCapForEvent(eventId){
  var ev=waveEventDef(eventId);
  return Math.min(CONFIG.caps.enemies,
    ev?ev.cap:CONFIG.caps.enemies);
}
function currentWaveCap(){
  return waveCapForEvent(currentWaveEvent?currentWaveEvent.id:null);
}
/* ritmo de spawn: abertura normal, pico no meio da fila e
   respiro na cauda; evento e respiro pós-chefão ajustam por cima */
function spawnIntervalForWave(n,progress,eventId){
  var c=CONFIG.waves;
  n=Math.max(1,Math.floor(+n)||1);
  var base=clamp(c.spawnBase-c.spawnPerWave*(n-1),
    c.spawnMin,c.spawnBase);
  var pr=clamp(isFinite(+progress)?+progress:0,0,1);
  var mul=pr<c.spawnPeakFrom?1:
    (pr<c.spawnPeakTo?c.spawnPeakMul:c.spawnTailMul);
  if(wavePhaseFor(n)==="breathing")mul*=1.2;
  var ev=waveEventDef(eventId);
  if(ev)mul*=ev.spawnMul;
  return Math.max(0.34,base*mul);
}
/* vida/velocidade por onda (curva v1.2.8): esponja com teto
   suave, perigo vindo de composição, velocidade e eventos */
function hpScaleForWave(n,boss){
  var c=CONFIG.waves;
  n=Math.max(1,Math.floor(+n)||1);
  if(boss)return Math.min(c.bossHpScaleCap,
    1+Math.max(0,n-5)*c.bossHpPerWave);
  var early=Math.min(n,c.hpSoftFromWave);
  var late=Math.max(0,n-c.hpSoftFromWave);
  return Math.min(c.hpScaleCap,
    1+(early-1)*c.hpPerWave+late*c.hpPerWaveLate);
}
function speedScaleForWave(n){
  var c=CONFIG.waves;
  n=Math.max(1,Math.floor(+n)||1);
  return Math.min(c.speedScaleCap,1+(n-1)*c.speedPerWave);
}
/* plano completo da onda: evento, fila embaralhada (brutos
   fecham, chefão entra a 45% da fila, como sempre) e teto */
function buildWavePlan(n,rng,prevEventId){
  var next=typeof rng==="function"?rng:Math.random;
  n=Math.max(1,Math.floor(+n)||1);
  var event=waveEventFor(n,next,prevEventId||"");
  var eventId=event?event.id:null;
  var total=waveTotalFor(n,eventId);
  var q=[];
  for(var i=0;i<total;i++)q.push(pickWaveType(n,next(),eventId));
  var brutes=bruteCountForWave(n,eventId);
  for(var s2=q.length-1;s2>0;s2--){
    var r=Math.floor(next()*(s2+1));
    var tmp=q[s2];q[s2]=q[r];q[r]=tmp;
  }
  for(var b=0;b<brutes;b++)q.push("brute");
  if(isBossWave(n)){
    var bossType=BOSS_CYCLE[(n/5-1)%BOSS_CYCLE.length];
    q.splice(Math.floor(q.length*0.45),0,bossType);
  }
  return{wave:n,phase:wavePhaseFor(n),event:event,eventId:eventId,
    queue:q,total:q.length,cap:waveCapForEvent(eventId)};
}
/* compatibilidade: fila da onda (v1.2.5) agora sai do plano */
function buildWaveQueue(n,rng,prevEventId){
  return buildWavePlan(n,rng,prevEventId).queue;
}
function startWave(n){
  wave=n;
  var targetMap=desiredMapForWave(n);
  mapOverride=null;
  if(targetMap!==currentMap)switchMap(targetMap,true);
  resetInteractables();
  coreFlash=0;genFlash=0;
  setupMission(n);
  /* plano da onda (v1.2.8): no desafio, evento e fila saem da
     seed de hoje+onda (o anterior é recalculado da seed); nos
     outros modos, sorteio comum sem repetir o evento anterior.
     Portal/posição de nascimento, drops e clima continuam fora
     da seed de propósito (ver CONFIG.daily) */
  /* v1.3.2 (item 50): fora do desafio do dia, o plano sai da
     seed da partida (runSeed) — mesma seed, mesma fila, é o que
     o código de desafio reproduz. Portal/drops/clima/IA fora.
     v1.5.1 (item 54): o plano pode vir pré-computado do
     worker; sem cache, takeWavePlan calcula síncrono com as
     mesmas funções — fila idêntica nos dois caminhos. */
  var plan=takeWavePlan(n);
  currentWaveEvent=plan.event;
  lastWaveEventId=plan.eventId||"";
  spawnQueue=plan.queue;
  waveQueueTotal=plan.total;waveSpawned=0;
  spawnTimer=0.4;
  intermission=0;
  AudioSys.waveHorn();
  var isBoss=isBossWave(n);
  if(isBoss){var token4=runToken;setTimeout(function(){if(token4===runToken&&mode==="playing")AudioSys.bossRoar({x:mapCenterX(currentMap),y:2,z:-26});},450);}
  var subs=["ELES ESTÃO VINDO","SEGURA A ONDA, TÉCNICO","NÃO DEIXA PASSAR NENHUM",
    "O DATACENTER DEPENDE DE VOCÊ","FORMATA TUDO!"];
  var bossName=isBoss?ENEMY_TYPES[BOSS_CYCLE[(n/5-1)%BOSS_CYCLE.length]].name:"";
  if(runMode==="story"){
    var sdef=currentStoryChapterDef();
    showBanner((isBoss?"⚠ ":"📖 ")+"CAPÍTULO "+sdef.chapter+
      " · "+sdef.title.toUpperCase(),
      sdef.objectiveText.toUpperCase()+" · "+MAP_NAMES[currentMap],
      3400);
    feed("📖 <b>"+sdef.title+"</b>: "+sdef.objectiveText);
    if(plan.event)feed(plan.event.icon+" <b>"+plan.event.name+
      "</b>: "+plan.event.desc);
  }else if(isBoss){
    triggerFxVignette("boss"); /* entrada do chefão (v1.4.6) */
    showBanner("⚠ CHEFÃO ⚠",
      bossName+" · "+MAP_NAMES[currentMap],2600);
  }else if(plan.event){
    /* evento anunciado e legível (v1.2.8): nome, regra e mapa */
    AudioSys.waveEvent();
    showBanner(plan.event.icon+" "+plan.event.name+" "+plan.event.icon,
      "ONDA "+n+" · "+plan.event.desc+" · "+MAP_NAMES[currentMap],
      3400);
    feed(plan.event.icon+" <b>"+plan.event.name+"</b>: "+
      plan.event.desc);
    if(plan.event.id==="bonus"){
      /* bônus na largada: pamonha e café nos pads do mapa */
      var padsHere=pickupPads.filter(function(pd){
        return (pd.map||0)===currentMap;});
      if(padsHere.length>=2){
        spawnPickup("pamonha",padsHere[0].x,padsHere[0].z);
        spawnPickup("coffee",padsHere[1].x,padsHere[1].z);
      }
      if(padsHere.length>=4){
        spawnPickup("pamonha",padsHere[2].x,padsHere[2].z);
        spawnPickup("coffee",padsHere[3].x,padsHere[3].z);
      }
    }
  }else if(plan.phase==="breathing"){
    showBanner("ONDA "+n,
      "RESPIRO DEPOIS DO CHEFÃO · "+MAP_NAMES[currentMap],2600);
  }else{
    showBanner("ONDA "+n,
      choice(subs)+" · "+MAP_NAMES[currentMap],2600);
  }
  feed(runMode==="story"
    ?"Capítulo <b>"+runStoryChapter+"</b> · "+MAP_NAMES[currentMap]
    :"Onda <b>"+n+"</b> · "+MAP_NAMES[currentMap]+" · "+
      missionText().title);
  recordReplayEvent(isBoss?"boss":(plan.event?"event":"wave"),
    (runMode==="story"
      ?"Capítulo "+runStoryChapter+" · "+currentStoryChapterDef().title
      :(isBoss?"Chefão · onda "+n:"Onda "+n))+
    (plan.event?" · "+plan.event.name:"")+
    " · "+MAP_NAMES[currentMap]);
  updateHUD();
  /* worker (v1.5.1): pré-computa layouts e as próximas
     ondas fora do loop; fallback síncrono se não vier */
  prefetchRunCompute(n+1);
}
function updateWaves(dt){
  /* tutorial jogável (v1.4.0): sem onda, loja nem bônus —
     derrubar os alvos nunca "limpa a onda" do treino */
  if(typeof tutorialRun!=="undefined"&&tutorialRun)return;
  /* filhos de vírus esperando vaga entram assim que o teto abre */
  if(pendingSplits.length)processPendingSplits();
  if(intermission>0){
    intermission-=dt;
    /* sem updateHUD() por frame aqui (v1.1.0): a contagem da próxima
       onda atualiza no tick periódico do HUD e openShop() já chama
       updateHUD() ao abrir */
    if(intermission<=0){
      /* sobrevivência: a próxima onda vem direto, sem loja */
      if(runMode==="survival")startWave(wave+1);
      else openShop();
    }
    return;
  }
  if(spawnQueue.length){
    spawnTimer-=dt;
    var alive=countAliveEnemies();
    /* teto do evento (v1.2.8): nunca acima de caps.enemies */
    var cap=currentWaveCap();
    if(spawnTimer<=0&&alive<cap){
      var progress=waveQueueTotal?waveSpawned/waveQueueTotal:1;
      spawnTimer=spawnIntervalForWave(wave,progress,
        currentWaveEvent?currentWaveEvent.id:null);
      spawnEnemy(spawnQueue.shift());
      waveSpawned++;
      updateHUD();
    }
  }else if(enemies.length===0&&pendingSplits.length===0&&mode==="playing"){
    /* avalia a missão */
    if(mission&&!mission.done&&!mission.failed){
      if(mission.type==="protect"||mission.type==="boss")completeMission();
      else if(mission.type==="nodamage"&&mission.damageTaken<=0)completeMission();
      else{
        mission.failed=true;
        feed("Missão não cumprida desta vez");
      }
    }
    runWavesCleared++; /* conquistas de onda/Difícil (v1.2.7) */
    recordReplayEvent("clear","Onda "+wave+" limpa · "+fmt(score)+" pts");
    var bonus=150+wave*50;
    addScore(bonus,runMode==="story"
      ?"Capítulo "+runStoryChapter+" limpo!"
      :"Onda "+wave+" limpa!");
    player.hp=Math.min(player.maxHp,
      player.hp+waveHealAmount(runDifficulty)); /* v1.2.2 */
    healVinLevel=Math.max(healVinLevel,0.6);
    clearProjectiles();
    var cx=mapCenterX(currentMap);
    spawnPickup("pamonha",cx+rand(-6,6),rand(-6,6));
    if(Math.random()<0.7)spawnPickup("coffee",cx+rand(-9,9),rand(-9,9));
    /* onda bônus limpa (v1.2.8): café e pamonha garantidos */
    if(currentWaveEvent&&currentWaveEvent.id==="bonus"){
      spawnPickup("coffee",cx+rand(-9,9),rand(-9,9));
      spawnPickup("pamonha",cx+rand(-6,6),rand(-6,6));
      feed("🌽 <b>Bônus da onda</b>: café e pamonha extras!");
    }
    /* recorde normal só no modo normal; sobrevivência tem ranking
       e o desafio grava o melhor do dia, sem tocar nos outros */
    recordNormalBest();
    recordDailyScore();
    intermission=6;
    if(runMode==="story"){
      var storyMet=storyObjectiveMet(runStoryChapter,mission,true);
      showBanner(storyMet?"CAPÍTULO LIMPO!":"ONDA LIMPA!",
        "+"+fmt(bonus)+" PONTOS · "+
        (storyMet?"OBJETIVO CUMPRIDO":"OBJETIVO FALHOU · REPETE O CAPÍTULO")+
        " · LOJA EM 6s ("+keyLabel(settings.keyBindings.shop)+")",2800);
    }else{
      showBanner("ONDA LIMPA!","+"+fmt(bonus)+" PONTOS · "+
        (runMode==="survival"
          ?"PRÓXIMA ONDA EM 6s · SEM LOJA · ELEVADOR (F)"
          :"LOJA EM 6s (L) · ELEVADOR (F)"),2600);
    }
    AudioSys.pickup(player.pos);
    updateHUD();
    checkAchievements();
  }
}


/* ----- Workers com fallback (v1.5.1, item 54 fatia 2) -----
   Um Web Worker de Blob (single-file, offline, sem rede)
   PRÉ-computa o que é puro e determinístico: plano das
   próximas ondas e layout procedural dos mapas. A fonte do
   worker é montada serializando as MESMAS funções puras do
   jogo (toString) + o recorte do CONFIG que elas leem —
   sem cópia manual pra dessincronizar. O gameplay nunca
   espera a thread: startWave/applyCurrentLayout usam o
   cache se ele chegou e calculam síncrono, idêntico, se
   não chegou. Sem Worker/Blob, erro, resposta inválida ou
   timeout desligam o worker pela sessão e o caminho
   síncrono de sempre assume — inclusive em file:// e em
   iframe que bloqueia blob. */
var computeWorker=null,computeWorkerUrl="";
var computeJobSeq=0,computePending={},computePendingKeys={};
function computeWorkerSource(){
  var fns=[clamp,dailySeed,mulberry32,dailyWaveSeed,
    dailyWaveRng,runSeedWaveSeed,runSeedWaveRng,
    seededPrevEventId,dailyPrevEventId,isBossWave,
    wavePhaseFor,waveEventDef,waveBaseTotal,waveTotalFor,
    bruteCountForWave,waveWeightsFor,pickWaveType,
    waveEventFor,waveCapForEvent,buildWavePlan,
    layoutAabbOverlap,proceduralLayout];
  return "var CONFIG="+JSON.stringify({caps:CONFIG.caps,
      waves:CONFIG.waves,item54:CONFIG.item54})+";\n"+
    "var BOSS_CYCLE="+JSON.stringify(BOSS_CYCLE)+";\n"+
    fns.map(function(fn){return fn.toString();}).join("\n")+
    "\nonmessage=function(e){var j=e.data;try{"+
    "var p=j.payload,out=null;"+
    "if(j.kind==='wavePlan'){out=p.dateKey?"+
    "buildWavePlan(p.wave,dailyWaveRng(p.dateKey,p.wave),"+
    "dailyPrevEventId(p.dateKey,p.wave)):"+
    "buildWavePlan(p.wave,runSeedWaveRng(p.seed,p.wave),"+
    "seededPrevEventId(p.seed,p.wave));}"+
    "else if(j.kind==='layout'){out=proceduralLayout("+
    "p.seed,p.map,p.centerX,p.items,p.obstacles,p.zones);}"+
    "postMessage({id:j.id,key:j.key,ok:true,result:out});"+
    "}catch(err){postMessage({id:j.id,key:j.key,ok:false,"+
    "error:String(err&&err.message||err)});}};";
}
function disableComputeWorker(reason){
  computeStats.disabled=true;
  computeStats.reason=reason||"erro";
  if(computeWorker){
    try{computeWorker.terminate();}catch(e){}
    computeWorker=null;
  }
  Object.keys(computePending).forEach(function(id){
    var pending=computePending[id];
    clearTimeout(pending.timer);
    delete computePending[id];
    delete computePendingKeys[pending.key];
    if(pending.onDone)pending.onDone(null);
  });
  if(typeof syncProceduralUI==="function")syncProceduralUI();
}
function ensureComputeWorker(){
  if(computeStats.disabled)return null;
  if(computeWorker)return computeWorker;
  try{
    if(typeof Worker==="undefined"||
       typeof Blob==="undefined"||
       !window.URL||!URL.createObjectURL)
      throw new Error("sem suporte");
    computeWorkerUrl=URL.createObjectURL(new Blob(
      [computeWorkerSource()],{type:"text/javascript"}));
    computeWorker=new Worker(computeWorkerUrl);
    computeWorker.onmessage=function(e){
      var msg=e.data||{};
      var pending=computePending[msg.id];
      if(!pending||pending.key!==msg.key)return;
      clearTimeout(pending.timer);
      delete computePending[msg.id];
      delete computePendingKeys[pending.key];
      computeStats.lastMs=Math.max(0,
        Math.round(performance.now()-pending.t0));
      if(msg.ok&&pending.validate(msg.result)){
        computeStats.done++;
        pending.onDone(msg.result);
      }else pending.onDone(null);
      if(typeof syncProceduralUI==="function")
        syncProceduralUI();
    };
    computeWorker.onerror=function(){
      disableComputeWorker("erro na thread");
    };
  }catch(e){
    disableComputeWorker("sem suporte neste aparelho");
    return null;
  }
  return computeWorker;
}
/* envia um job de pré-cálculo; onDone(result|null) — null
   significa "não veio, usa o síncrono quando precisar".
   Nunca bloqueia quem chama. */
function postComputeJob(kind,key,payload,validate,onDone){
  if(computeStats.disabled||computePendingKeys[key])
    return false;
  var worker=ensureComputeWorker();
  if(!worker)return false;
  var id=++computeJobSeq;
  var timer=setTimeout(function(){
    if(!computePending[id])return;
    disableComputeWorker("timeout de "+
      CONFIG.item54.worker.timeoutMs+" ms");
  },CONFIG.item54.worker.timeoutMs);
  computePending[id]={key:key,validate:validate,
    onDone:onDone,t0:performance.now(),timer:timer};
  computePendingKeys[key]=id;
  try{
    worker.postMessage({id:id,kind:kind,key:key,
      payload:payload});
    computeStats.sent++;
    return true;
  }catch(e){
    clearTimeout(timer);
    delete computePending[id];
    delete computePendingKeys[key];
    disableComputeWorker("postMessage recusado");
    return false;
  }
}
function pruneComputeCaches(){
  [layoutCache,wavePlanCache].forEach(function(cache){
    var keys=Object.keys(cache);
    while(keys.length>64)delete cache[keys.shift()];
  });
}
function wavePlanKey(n){
  return runMode==="daily"&&runDailyKey
    ?"plan:daily:"+runDailyKey+":"+n
    :"plan:run:"+runSeed+":"+n;
}
function computeWavePlanSync(n){
  return runMode==="daily"&&runDailyKey
    ?buildWavePlan(n,dailyWaveRng(runDailyKey,n),
       dailyPrevEventId(runDailyKey,n))
    :buildWavePlan(n,runSeedWaveRng(runSeed,n),
       seededPrevEventId(runSeed,n));
}
/* plano pré-computado é consumido uma vez (a fila é
   deslocada pelo spawn); sem cache, síncrono idêntico */
function takeWavePlan(n){
  var key=wavePlanKey(n);
  var plan=wavePlanCache[key];
  if(plan&&validWavePlanResult(plan,n)){
    delete wavePlanCache[key];
    return plan;
  }
  computeStats.fallback++;
  return computeWavePlanSync(n);
}
function prefetchWavePlan(n){
  n=Math.max(1,Math.floor(+n)||1);
  var key=wavePlanKey(n);
  if(wavePlanCache[key])return;
  postComputeJob("wavePlan",key,
    {wave:n,seed:runSeed,
     dateKey:runMode==="daily"?runDailyKey:""},
    function(result){return validWavePlanResult(result,n);},
    function(result){
      if(result){wavePlanCache[key]=result;
        pruneComputeCaches();}
    });
}
function prefetchLayouts(seed){
  if(seed===null||seed===undefined)return;
  for(var map=0;map<4;map++){
    (function(map){
      var key="layout:"+seed+":"+map;
      if(layoutCache[key])return;
      var data=layoutJobData(seed,map);
      postComputeJob("layout",key,data,
        function(result){
          return validLayoutResult(result,data.items.length);
        },
        function(result){
          if(result){layoutCache[key]=result;
            pruneComputeCaches();}
        });
    })(map);
  }
}
/* pré-cálculo da partida: layouts dos 4 mapas + planos das
   próximas ondas. Chamado no startGame e a cada startWave;
   tudo fora do caminho crítico e com fallback síncrono. */
function prefetchRunCompute(nextWave){
  if(typeof tutorialRun!=="undefined"&&tutorialRun)return;
  prefetchLayouts(currentLayoutSeed());
  var base=Math.max(1,Math.floor(+nextWave)||1);
  for(var i=0;i<CONFIG.item54.worker.prefetchWaves;i++)
    prefetchWavePlan(base+i);
}
