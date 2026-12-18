/* ============ 16 · MISSÕES, CHEFÃO, MAPAS E LOJA ============ */
var coreAlarmCd=0;
function updateBossBar(){
  var boss=null;
  for(var i=0;i<enemies.length;i++)
    if(enemies[i].boss&&enemies[i].state!=="dying")boss=enemies[i];
  if(!boss){
    hudStyle("bossWrapD",HUD_EL.bossBarWrap,"display","none");
    return;
  }
  hudStyle("bossWrapD",HUD_EL.bossBarWrap,"display","block");
  /* fase legível na barra (v1.2.9): nome + FASE n/3 e cor da
     barra por fase — fase 1 volta pro CSS (incl. daltônico),
     fase 2 azul do escudo, fase 3 laranja da fúria */
  var phase=boss.bossPhase||1;
  hudText("bossName",HUD_EL.bossName,"⚠ "+boss.def.name+
    " · FASE "+phase+"/3 ⚠");
  hudStyle("bossBarW",HUD_EL.bossBar,"width",
    clamp(boss.hp/boss.maxHp*100,0,100).toFixed(1)+"%");
  hudStyle("bossBarBg",HUD_EL.bossBar,"background",
    phase===2?"linear-gradient(90deg,#0c4a6e,#0284c7,#7dd3fc)"
    :(phase===3?"linear-gradient(90deg,#7c2d12,#ea580c,#fde047)":""));
}
/* Transição de fase do chefão (v1.2.9, item 45): anunciada com
   banner, som, partículas e mudança visual (escudo na fase 2,
   acento/olho de fúria na 3). Velocidade sobe pela razão entre
   fases, sem resetar posição nem travar a onda — recuar não
   desfaz fase. No telhado a transição acende o gerador. */
function onBossPhaseChange(e,phase){
  var prev=bossPhaseParams(e.bossPhase||1);
  var next=bossPhaseParams(phase);
  e.bossPhase=phase;
  if(prev.speedMul>0)e.speed*=next.speedMul/prev.speedMul;
  /* visual da fase (v1.4.4): paleta declarada no CONFIG,
     com variante daltônica; fase 2 escudo azul + órbita,
     fase 3 material quente + fumaça (animateEnemy mantém) */
  var phaseVis=bossPhaseVisualFor(phase,settings.colorblind);
  e.phaseVisual=phaseVis;
  if(next.shield&&!e.shieldMesh){
    var shield=new THREE.Mesh(
      new THREE.SphereGeometry((e.def.radius||1.3)*1.5,20,14),
      new THREE.MeshBasicMaterial({
        color:phaseVis?phaseVis.shield:0x38bdf8,transparent:true,
        opacity:0.16,depthWrite:false,side:THREE.DoubleSide}));
    shield.position.y=(e.eyeY||1.6)*0.78;
    shield.renderOrder=7;
    e.group.add(shield);
    e.shieldMesh=shield;
  }
  if(e.shieldMesh){
    e.shieldMesh.visible=!!next.shield;
    if(phaseVis&&e.shieldMesh.material)
      e.shieldMesh.material.color.setHex(phaseVis.shield);
  }
  if(e.mats&&phaseVis){
    e.mats.accent.color.setHex(phaseVis.accent);
    e.mats.eye.color.setHex(phaseVis.eye)
      .multiplyScalar(CONFIG.visual4.bloomBoost);
  }
  var cy=e.pos.y+((e.type==="dronemother")?0:(e.eyeY||1)*0.8);
  spawnParticles(e.pos.x,cy,e.pos.z,70,
    phaseVis?phaseVis.accent:0xff6b1a,5.5,0.9,3,1.8);
  spawnParticles(e.pos.x,cy,e.pos.z,36,0xffffff,3.6,0.7,2,1.2);
  spawnImpactFx(new THREE.Vector3(e.pos.x,cy,e.pos.z),
    phase===2?"shield":"headshot",
    phaseVis?phaseVis.accent:0);
  if(phase===3)
    spawnSmokePuff(e.pos.x,cy+0.6,e.pos.z,1.3,1.3,true);
  AudioSys.bossRoar(e.pos);
  shake=Math.min(1,shake+0.35);
  vibrate([45,35,45],true);
  var onRoof=currentMap===2;
  if(onRoof)genFlash=1; /* arena do telhado reage à transição */
  showBanner(e.def.name+" — FASE "+phase+"/3",
    (phase===2
      ?"ESCUDO ATIVO · MIRE NA CABEÇA/NÚCLEO (PONTO FRACO)"
      :"ESCUDO QUEBRADO · FÚRIA: MAIS RÁPIDO E MAIS ORBES")+
    (onRoof?" · ARENA DO TELHADO":""),2400);
  feed(phase===2
    ?"🛡 <b>Escudo do chefão ativo:</b> corpo rende menos, cabeça/núcleo é o ponto fraco"
    :"🔥 <b>Chefão em fúria:</b> escudo quebrado, mais rápido e agressivo — ponto fraco continua exposto");
  updateBossBar();
  return phase;
}
function currentStoryChapterDef(){
  return storyChapterDef(runStoryChapter);
}
function storyOverlayVisible(){
  var ov=$("storyOv");
  return !!(ov&&!ov.classList.contains("hidden"));
}
function storyNextChapterAfterShop(){
  if(storyInterlude)return storyInterlude.nextChapter;
  return Math.min(STORY_CHAPTERS.length,runStoryChapter+1);
}
/* interlúdio entre capítulos: a loja já é o estado (jogo
   pausado, sem Pointer Lock); o overlay da história fica por
   cima dela e o botão principal revela a loja — ou encerra a
   campanha no capítulo final. Teclado/controle leem o mesmo
   overlay visível (closeShop vira o botão principal). */
function showStoryInterlude(result){
  var def=storyChapterDef(result.chapter);
  var final=result.chapter>=STORY_CHAPTERS.length;
  $("storyKicker").textContent=final&&result.met
    ?"HISTÓRIA · CAMPANHA CONCLUÍDA"
    :"HISTÓRIA · CAPÍTULO "+def.chapter+"/"+STORY_CHAPTERS.length;
  $("storyTitle").textContent=result.met?def.title:
    "Objetivo não cumprido";
  $("storyText").textContent=result.met?def.outro:
    "O objetivo ficou pra trás, mas o backup ainda está aqui. "+
    "Respira, passa na loja e tenta o capítulo de novo — "+
    "técnico bom também sabe refazer o serviço.";
  var nextDef=storyChapterDef(result.nextChapter);
  $("storyObjective").innerHTML=final&&result.met
    ?"<b>Protocolo Pamonha concluído.</b> O datacenter voltou, "+
      "o laboratório fechou e o plantão finalmente acabou."
    :"<b>Próximo capítulo "+nextDef.chapter+": "+nextDef.title+
      "</b><br>"+nextDef.intro+"<br><b>Objetivo:</b> "+
      nextDef.objectiveText+" · "+MAP_NAMES[nextDef.map];
  $("storyStats").innerHTML="Pontos: <b>"+fmt(score)+"</b> · "+
    "Progresso salvo: capítulo <b>"+
    settings.story.unlocked+"/"+STORY_CHAPTERS.length+"</b>"+
    (settings.story.completed?" · campanha concluída":"");
  $("storyPrimaryBtn").innerHTML=final&&result.met
    ?"▶&nbsp; VOLTAR AO MENU"
    :"🛠&nbsp; PASSAR NA LOJA";
  $("storySecondaryBtn").innerHTML=final&&result.met
    ?"↻ Rejogar do capítulo 1":"Voltar ao menu";
  showOverlay("storyOv");
}
function storyPrimaryAction(){
  if(mode!=="shop"||!storyInterlude)return false;
  var final=storyInterlude.chapter>=STORY_CHAPTERS.length;
  if(final&&storyInterlude.met){toMenu();return true;}
  showOverlay("shopOv");
  renderShop();updateHUD();
  AudioSys.init();AudioSys.swap();
  return true;
}
function storySecondaryAction(){
  if(mode!=="shop"||!storyInterlude)return false;
  var final=storyInterlude.chapter>=STORY_CHAPTERS.length;
  if(final&&storyInterlude.met){
    settings.story.selected=1;
    saveSettings();
    runStoryChapter=1;
    storyInterlude=null;
    startGame(true);
    return true;
  }
  toMenu();
  return true;
}
function missionText(){
  if(!mission)return{title:"MISSÃO",desc:"Sobreviva à onda"};
  var m=mission;
  if(runMode==="story"){
    var def=currentStoryChapterDef();
    var prefix="CAPÍTULO "+def.chapter+" · "+def.title.toUpperCase();
    if(m.done)return{title:"✓ "+prefix,
      desc:"Objetivo cumprido · bônus garantido"};
    if(m.failed)return{title:"✗ "+prefix,
      desc:"Objetivo falhou · limpe a onda e repita o capítulo"};
    var prog=(m.type==="collect"||m.type==="marked")
      ?" ("+m.progress+"/"+m.target+")":"";
    var core=m.type==="protect"
      ?" ("+Math.ceil(m.coreHp)+"/"+m.coreMax+")":"";
    return{title:prefix,desc:def.objectiveText+prog+core};
  }
  if(m.done)return{title:"✓ MISSÃO CUMPRIDA",desc:m.title+" · bônus garantido"};
  if(m.failed)return{title:"✗ MISSÃO FALHOU",desc:m.title+" · foque em sobreviver"};
  if(m.type==="collect")return{title:"MISSÃO · COLETAR PEÇAS",
    desc:"Colete as peças de reposição: "+m.progress+"/"+m.target};
  if(m.type==="marked")return{title:"MISSÃO · ALVOS MARCADOS",
    desc:"Elimine os inimigos com brilho "+
      (settings.colorblind?"roxo":"dourado")+": "+
      m.progress+"/"+m.target};
  if(m.type==="protect")return{title:"MISSÃO · PROTEGER O SERVIDOR",
    desc:(currentMap===1?"Servidor móvel":
      (currentMap===2?"Gerador do telhado":
        (currentMap===3?"Núcleo de backup":"Núcleo do datacenter")))+
      " com "+Math.ceil(m.coreHp)+"/"+m.coreMax+" de integridade"};
  if(m.type==="nodamage")return{title:"MISSÃO · INTACTO",
    desc:m.damageTaken>0?"Você tomou dano… segure firme até o fim":
      "Termine a onda sem tomar dano"};
  if(m.type==="boss")return{title:"MISSÃO · CHEFÃO",
    desc:"Destrua o chefão da onda "+wave};
  return{title:"MISSÃO",desc:"Sobreviva à onda"};
}
function updateMissionHUD(){
  if(typeof tutorialRun!=="undefined"&&tutorialRun){
    hudText("missionTitle",HUD_EL.missionTitle,
      "🎓 TREINO NA ARENA");
    hudText("missionDesc",HUD_EL.missionDesc,
      "Siga o passo do tutorial · "+MAP_NAMES[currentMap]);
    return;
  }
  var t=missionText();
  hudText("missionTitle",HUD_EL.missionTitle,t.title);
  hudText("missionDesc",HUD_EL.missionDesc,
    t.desc+" · "+MAP_NAMES[currentMap]);
}
function completeMission(){
  if(!mission||mission.done||mission.failed)return;
  mission.done=true;
  var bonus=300+wave*40;
  addScore(bonus,"Missão cumprida");
  AudioSys.missionDone();
  feed("✓ <b>Missão cumprida!</b>");
  updateHUD();
}
function damageCore(dmg,fromPos){
  if(!mission||mission.type!=="protect"||mission.done||mission.failed)return;
  mission.coreHp-=dmg;
  if(currentMap===0)coreFlash=1;else genFlash=1;
  coreAlarmCd-=1;
  if(coreAlarmCd<=0){
    coreAlarmCd=3;
    AudioSys.coreAlarm(protectPos[currentMap]);
    feed("⚠ O servidor está <b>tomando dano!</b>");
  }
  var pp=protectPos[currentMap];
  spawnParticles(pp.x,2,pp.z,16,0xffa53d,3.4,0.6,5,1.4);
  if(mission.coreHp<=0){
    mission.coreHp=0;mission.failed=true;
    AudioSys.explosion(protectPos[currentMap]);shake=Math.min(1,shake+0.5);
    spawnParticles(pp.x,2,pp.z,90,0xff5533,6.5,1,5,2);
    showBanner("SERVIDOR CAIU","MISSÃO FALHOU · SOBREVIVA À ONDA",2600);
  }
  updateHUD();
}
function setupMission(n){
  var isBoss=n%5===0;
  var types=["collect","marked","protect","nodamage"];
  var type=isBoss?"boss":types[(n-1)%4];
  var storyDef=runMode==="story"?currentStoryChapterDef():null;
  if(storyDef)type=storyDef.objective;
  mission={type:type,title:"",target:1,progress:0,done:false,failed:false,
    damageTaken:0,coreHp:0,coreMax:0,markedToSpawn:0};
  if(type==="collect"){
    mission.title=storyDef&&currentMap===3
      ?"Coletar núcleos de backup":"Coletar peças";
    mission.target=storyDef?storyDef.target:4;
    var pts=currentMap===1
      ?[[STREET_X-11.5,-14],[STREET_X+11.5,-6],[STREET_X-11.5,10],[STREET_X+11.5,18],
        [STREET_X,-10],[STREET_X+6,22]]
      :(currentMap===2
        ?[[ROOF_X-11.5,-19],[ROOF_X+11.5,-19],[ROOF_X-11.5,19],[ROOF_X+11.5,19],
          [ROOF_X,-12],[ROOF_X+14,2],[ROOF_X-14,2]]
        :(currentMap===3
          ?[[LAB_X-11.5,-19],[LAB_X+11.5,-19],[LAB_X-11.5,19],
            [LAB_X+11.5,19],[LAB_X,-8],[LAB_X+14,2],[LAB_X-14,2]]
          :[[-15.5,-15.5],[15.5,-15.5],[-15.5,15.5],[15.5,15.5],[0,-22],[22,0],[-22,0]]));
    for(var i=pts.length-1;i>0;i--){var r=Math.floor(Math.random()*(i+1));
      var tmp=pts[i];pts[i]=pts[r];pts[r]=tmp;}
    for(var k=0;k<mission.target;k++)spawnPickup("piece",pts[k][0],pts[k][1]);
  }else if(type==="marked"){
    mission.title="Alvos marcados";
    mission.target=storyDef?storyDef.target:3;
    mission.markedToSpawn=mission.target;
  }else if(type==="protect"){
    mission.title=currentMap===3?"Proteger o núcleo de backup":
      "Proteger o servidor";
    mission.coreMax=130+n*14;mission.coreHp=mission.coreMax;
  }else if(type==="nodamage"){
    mission.title="Intacto";
  }else if(type==="boss"){
    mission.title="Derrotar o chefão";
  }
}
/* rotação natural (v1.1.9; laboratório v1.3.1): troca a cada
   2 ondas pelos quatro mapas — 1–2 datacenter, 3–4 Rua Neon,
   5–6 telhado (chefão da 5 continua no telhado), 7–8
   laboratório, 9–10 datacenter etc. O elevador continua
   podendo antecipar/segurar o mapa via mapOverride, que vale
   só pra próxima onda. Na história o mapa é o do capítulo e o
   elevador fica travado pelo roteiro. Função pura. */
function mapForWave(n){return Math.floor((n-1)/2)%4;}
function desiredMapForWave(n){
  if(runMode==="story"){
    var def=storyChapterForWave(n);
    return def?def.map:currentStoryChapterDef().map;
  }
  if(mapOverride!==null)return mapOverride;
  return mapForWave(n);
}
function switchMap(m,announce){
  currentMap=m;
  /* layout procedural do mapa de destino (v1.5.1): só
     reposiciona barris/vidros, hp/estado não mudam */
  applyCurrentLayout(m);
  applyMapVisibility();
  invalidateShootTargets(m); /* item 9: visibilidade mudou */
  moon.position.set(mapCenterX(m)+26,42,14);
  moon.target.position.set(mapCenterX(m),0,0);
  var cx=mapCenterX(m);
  player.pos.set(cx,0,m===0?13.8:20);
  player.velX=0;player.velZ=0;player.velY=0;
  player.yaw=0;player.pitch=0;player.onGround=true;
  /* coop local (v1.5.2): elevador leva os dois — P2 renasce
     ao lado do P1 no mapa novo, vida e queda preservadas */
  if(runCoopActive())placeCoopP2BesideP1();
  /* troca de mapa corta o dash em curso (cooldown continua valendo)
     e rearma o pulo duplo no chão novo */
  dashUntil=0;dashWasActive=false;airJumpAvailable=true;
  shiftDashArmed=false;
  clearProjectiles();clearFriendlyProjectiles();clearPickups();
  var padsHere=pickupPads.filter(function(pd){return (pd.map||0)===m;});
  if(padsHere.length>=2){
    spawnPickup("pamonha",padsHere[0].x,padsHere[0].z);
    spawnPickup("coffee",padsHere[1].x,padsHere[1].z);
  }
  if(announce){feed("Mapa: <b>"+MAP_NAMES[m]+"</b>");
    recordReplayEvent("map","Mapa: "+MAP_NAMES[m]);}
  updateHUD();
  /* conquista de mapa (v1.2.7): só conta jogando/loja, nunca no
     menu nem no pré-aquecimento (que nem passa por aqui) */
  if(mode==="playing"||mode==="shop"){
    if(runMapsVisited.indexOf(m)<0)runMapsVisited.push(m);
    checkAchievements();
  }
}
function useElevator(){
  if(mode!=="playing"&&mode!=="shop")return false;
  if(tutorialRun){
    feed("🎓 <b>Tutorial</b>: o treino fica nesta arena");
    AudioSys.shopDeny();
    return false;
  }
  if(runMode==="story"){
    feed("Elevador <b>travado pelo capítulo</b> — o roteiro manda no mapa");
    AudioSys.shopDeny();
    return false;
  }
  var alive=0;
  for(var ei=0;ei<enemies.length;ei++)
    if(enemies[ei].state!=="dying")alive++;
  if(mode==="playing"&&(alive>0||spawnQueue.length>0||pendingSplits.length>0)){
    feed("Elevador <b>bloqueado</b> durante o combate");
    AudioSys.shopDeny();
    return false;
  }
  var target=nextMapIndex(currentMap); /* ciclo dos quatro mapas */
  mapOverride=target;
  triggerFxVignette("elevator"); /* transição de área (v1.4.6) */
  AudioSys.elevator();
  switchMap(target,true);
  showBanner(MAP_NAMES[target],"ELEVADOR · PRÓXIMA ONDA AQUI",1900);
  if(mode==="shop")renderShop();
  return true;
}
const SHOP_ITEMS=[
  {id:"dmg",name:"⚔ Dano +12%",desc:"Todas as armas batem mais forte, pra sempre nesta partida.",base:420},
  {id:"hp",name:"❤ Vida máxima +20",desc:"Aumenta o teto de integridade e cura 50 na hora.",base:380},
  {id:"speed",name:"👟 Velocidade +8%",desc:"Corre mais rápido pra fugir dos bugs (e dos boletos).",base:320},
  {id:"ammo",name:"🔫 Munição completa",desc:"Carregadores cheios e reserva extra pras 6 armas.",base:300},
  {id:"grenade",name:"💣 Granadas +2",desc:"Duas granadas extras pra limpar a área (tecla {grenade}).",base:220},
  {id:"ability",name:"☕ Cafezinho reforçado",desc:"Câmera lenta dura +25% e a carga enche na hora.",base:340}
];
function shopCost(item){
  return Math.round(item.base*(1+(shopLevels[item.id]||0)*0.65)/10)*10;
}
function renderShop(){
  $("shopPoints").textContent=fmt(score)+" pontos";
  var storyNext=runMode==="story"
    ?storyChapterDef(storyNextChapterAfterShop()):null;
  var nextMap=storyNext?storyNext.map:desiredMapForWave(wave+1);
  /* prévia do evento (v1.2.8): só no desafio, onde ele é
     determinístico pela seed; no normal é surpresa anunciada
     na largada da onda */
  var nextEventTxt="";
  if(runMode==="daily"&&runDailyKey&&!isBossWave(wave+1)){
    var nextEv=waveEventFor(wave+1,
      dailyWaveRng(runDailyKey,wave+1),
      dailyPrevEventId(runDailyKey,wave+1));
    if(nextEv)nextEventTxt=" · "+nextEv.icon+" "+nextEv.name;
  }
  $("shopSub").textContent=storyNext
    ?"Capítulo "+storyNext.chapter+": "+storyNext.title+
      " · mapa: "+MAP_NAMES[nextMap]+
      (storyNext.objective==="boss"?" · ⚠ CHEFÃO!":"")
    :"Onda "+(wave+1)+" a caminho · mapa: "+MAP_NAMES[nextMap]+
      ((wave+1)%5===0?" · ⚠ CHEFÃO!":nextEventTxt);
  $("shopContinueBtn").innerHTML=storyNext
    ?"▶&nbsp; CAPÍTULO "+storyNext.chapter+": "+
      storyNext.title.toUpperCase()
    :"▶&nbsp; PRÓXIMA ONDA";
  var elevBtn=$("shopElevatorBtn");
  elevBtn.disabled=runMode==="story";
  elevBtn.textContent=runMode==="story"
    ?"⇅ Elevador travado pelo capítulo"
    :"⇅ Usar elevador (trocar de mapa)";
  var grid=$("shopGrid");
  grid.innerHTML="";
  SHOP_ITEMS.forEach(function(item,idx){
    var cost=shopCost(item);
    var btn=document.createElement("button");
    btn.className="shopItem";
    btn.disabled=score<cost;
    btn.innerHTML='<span class="siLvl">Nv. '+(shopLevels[item.id]||0)+
      '</span><div class="siName">'+item.name+'</div>'+
      '<div class="siDesc">'+item.desc+'</div>'+
      '<div class="siCost">'+fmt(cost)+' pontos <span style="color:#8fb8d8">['+(idx+1)+']</span></div>';
    btn.addEventListener("click",function(){buyShopItem(item.id);});
    grid.appendChild(btn);
  });
  renderWeaponUpgrades();
  renderSkins();
}
/* Upgrades por arma (v1.2.9, item 44): seletor das 6 armas e as
   4 trilhas da selecionada, com nível em pips, efeito atual →
   próximo e preço crescente. Tudo por partida (ver CONFIG). */
function upgradeEffectText(kind,trackId,level){
  var def=weaponDefForKind(kind);
  var lv=sanitizeWeaponUpgradeLevels(weaponUpgrades[kind]);
  var now=effectiveWeaponStats(def,lv);
  if(level>=CONFIG.weaponUpgrades.maxLevel){
    if(trackId==="damage")
      return "dano "+Math.round(now.damage)+" (máx.)";
    if(trackId==="rate")
      return Math.round(now.interval*1000)+"ms/tiro · recarga "+
        now.reloadTime.toFixed(2).replace(".",",")+"s (máx.)";
    if(trackId==="mag")return "pente "+now.mag+" (máx.)";
    return "+"+now.ammoPickup+" por coleta (máx.)";
  }
  var nextLv=sanitizeWeaponUpgradeLevels(lv);
  nextLv[trackId]=level+1;
  var next=effectiveWeaponStats(def,nextLv);
  if(trackId==="damage")
    return "dano "+Math.round(now.damage)+" → "+
      Math.round(next.damage);
  if(trackId==="rate")
    return Math.round(now.interval*1000)+" → "+
      Math.round(next.interval*1000)+"ms/tiro · recarga "+
      now.reloadTime.toFixed(2).replace(".",",")+" → "+
      next.reloadTime.toFixed(2).replace(".",",")+"s";
  if(trackId==="mag")return "pente "+now.mag+" → "+next.mag;
  return "+"+now.ammoPickup+" → +"+next.ammoPickup+" por coleta";
}
function renderWeaponUpgrades(){
  var sel=$("upgradeWeapons"),grid=$("upgradeGrid");
  if(!sel||!grid)return;
  if(!weaponDefForKind(shopUpgradeKind))
    shopUpgradeKind=curW().kind;
  sel.innerHTML="";
  WEAPON_DEFS.forEach(function(def){
    var total=weaponUpgradeTotal(weaponUpgrades[def.kind]);
    var btn=document.createElement("button");
    btn.className="upWeaponBtn"+
      (shopUpgradeKind===def.kind?" on":"");
    /* função clara por arma (v1.4.0): papel + números reais
       (com upgrades) em cada arma do seletor, comparável */
    var sum=weaponRoleSummary(def,weaponUpgrades[def.kind]);
    btn.innerHTML=def.name+(total>0
      ?' <span class="upTotal">+'+total+"</span>":"")+
      '<span class="upWeaponRole">'+sum.compact+"</span>";
    btn.title=sum.full;
    btn.setAttribute("aria-label",def.name+". "+sum.full);
    btn.addEventListener("click",function(){
      shopUpgradeKind=def.kind;renderWeaponUpgrades();});
    sel.appendChild(btn);
  });
  var roleEl=$("upgradeWeaponRole");
  if(roleEl){
    var selDef=weaponDefForKind(shopUpgradeKind);
    roleEl.textContent=selDef
      ?selDef.name+" · "+weaponRoleSummary(selDef,
          weaponUpgrades[selDef.kind]).full
      :"";
  }
  grid.innerHTML="";
  var kind=shopUpgradeKind;
  var keys=["Z","X","C","V"];
  CONFIG.weaponUpgrades.order.forEach(function(trackId,idx){
    var tdef=CONFIG.weaponUpgrades.defs[trackId];
    var level=weaponUpgrades[kind][trackId]||0;
    var maxed=level>=CONFIG.weaponUpgrades.maxLevel;
    var cost=weaponUpgradeCost(kind,trackId,level);
    var btn=document.createElement("button");
    btn.className="shopItem"+(maxed?" maxed":"");
    btn.disabled=maxed||score<cost;
    var pips="";
    for(var pi=0;pi<CONFIG.weaponUpgrades.maxLevel;pi++)
      pips+=pi<level?"●":"○";
    btn.innerHTML='<span class="siLvl">Nv. '+level+"/"+
      CONFIG.weaponUpgrades.maxLevel+'</span>'+
      '<div class="siName">'+tdef.name+"</div>"+
      '<div class="siDesc">'+tdef.desc+"</div>"+
      '<div class="siDesc"><span class="siPips">'+pips+"</span> "+
      upgradeEffectText(kind,trackId,level)+"</div>"+
      '<div class="siCost">'+(maxed?"MÁXIMO ✓"
        :fmt(cost)+' pontos <span style="color:#8fb8d8">['+
          keys[idx]+"]</span>")+"</div>";
    btn.addEventListener("click",function(){
      buyWeaponUpgrade(kind,trackId);});
    grid.appendChild(btn);
  });
}
function buyWeaponUpgrade(kind,trackId){
  if(mode!=="shop"||storyOverlayVisible())return false;
  var w=weaponForKind(kind);
  if(!w||!weaponUpgradeTrackDef(trackId))return false;
  var level=weaponUpgrades[kind][trackId]||0;
  var cost=weaponUpgradeCost(kind,trackId,level);
  if(cost===null){
    feed("Trilha no <b>nível máximo</b>");AudioSys.shopDeny();
    return false;
  }
  if(score<cost){
    AudioSys.shopDeny();feed("Pontos insuficientes");return false;
  }
  score-=cost;
  weaponUpgrades[kind][trackId]=level+1;
  var magBefore=w.mag;
  applyWeaponUpgradeStats(w);
  /* pente maior já vem com as balas novas; reserva enche na hora */
  if(trackId==="mag")w.ammo+=Math.max(0,w.mag-magBefore);
  if(trackId==="reserve")w.reserve+=w.ammoPickup;
  AudioSys.shopBuy();
  vibrate(20);
  feed("Upgrade: <b>"+w.name+" · "+
    CONFIG.weaponUpgrades.defs[trackId].name+" Nv. "+(level+1)+
    "</b>");
  renderShop();updateHUD();
  return true;
}
function cycleUpgradeWeapon(dir){
  var kinds=CONFIG.stats.weaponKinds;
  var idx=kinds.indexOf(shopUpgradeKind);
  if(idx<0)idx=0;
  shopUpgradeKind=kinds[(idx+dir+kinds.length)%kinds.length];
  if(mode==="shop")renderWeaponUpgrades();
  return shopUpgradeKind;
}
/* Skins (v1.1.1): permanentes e salvas no perfil. Comprar equipa
   na hora; já possuída equipa grátis; equipada não cobra de novo. */
function renderSkins(){
  var grid=$("skinGrid");
  grid.innerHTML="";
  CONFIG.skins.order.forEach(function(id,idx){
    var def=CONFIG.skins.defs[id];
    var owned=settings.skinOwned.indexOf(id)>=0;
    var equipped=settings.skinEquipped===id;
    var btn=document.createElement("button");
    btn.className="shopItem"+(equipped?" equipped":"");
    btn.disabled=equipped||runIsolated()||
      (!owned&&score<def.price);
    var state=equipped?"EQUIPADA ✓":(owned?"EQUIPAR":
      (runModActive()?"sem compra com mod":
        (runCoopActive()?"sem compra em coop":
          fmt(def.price)+" pontos")));
    btn.innerHTML='<span class="siLvl">'+(owned?"sua":"permanente")+
      '</span><div class="siName">'+def.name+'</div>'+
      '<div class="siDesc">'+def.desc+'</div>'+
      '<div class="siCost">'+state+
      ' <span style="color:#8fb8d8">['+(idx+7)%10+']</span></div>';
    btn.addEventListener("click",function(){buySkin(id);});
    grid.appendChild(btn);
  });
}
function buySkin(id){
  if(mode!=="shop"||storyOverlayVisible())return false;
  if(runIsolated()){
    feed(runCoopActive()
      ?"👥 Skin permanente <b>não compra</b> em coop — "+
        "desligue o coop e jogue valendo"
      :"🧩 Skin permanente <b>não compra</b> em partida "+
        "com mod — remova o mod e jogue valendo");
    AudioSys.shopDeny();return false;
  }
  var def=CONFIG.skins.defs[id];
  if(!def)return false;
  if(settings.skinEquipped===id)return false; /* já equipada */
  var owned=settings.skinOwned.indexOf(id)>=0;
  if(!owned){
    if(score<def.price){
      AudioSys.shopDeny();feed("Pontos insuficientes");return false;
    }
    score-=def.price;
    settings.skinOwned.push(id);
  }
  settings.skinEquipped=id;
  saveSettings();
  applySkin(id);
  AudioSys.shopBuy();
  vibrate(20);
  feed((owned?"Skin equipada: <b>":"Skin comprada e equipada: <b>")+
    def.name+"</b>");
  checkAchievements(); /* conquista de skin (v1.2.7) */
  renderShop();updateHUD();
  return true;
}
function buyShopItem(id){
  if(mode!=="shop"||storyOverlayVisible())return;
  var item=null;
  SHOP_ITEMS.forEach(function(it){if(it.id===id)item=it;});
  if(!item)return;
  var cost=shopCost(item);
  if(score<cost){AudioSys.shopDeny();feed("Pontos insuficientes");return;}
  score-=cost;
  shopLevels[id]=(shopLevels[id]||0)+1;
  if(id==="dmg")upgrades.dmgMul*=1.12;
  else if(id==="hp"){player.maxHp+=20;player.hp=Math.min(player.maxHp,player.hp+50);
    /* coop (v1.5.2): o item de vida é da equipe */
    if(runCoopActive()){coopP2.maxHp+=20;
      coopP2.hp=Math.min(coopP2.maxHp,coopP2.hp+50);
      if(coopP2.downed){coopP2.downed=false;coopP2.downT=0;
        feed("👥 <b>P2 revivido</b> pelo item de vida da loja");}}}
  else if(id==="speed")upgrades.speedMul*=1.08;
  else if(id==="ammo")weapons.forEach(function(w){
    w.reserve+=w.ammoPickup*2;w.ammo=w.mag;});
  else if(id==="grenade")grenades+=2;
  else if(id==="ability"){upgrades.abilityMul*=1.25;abilityCharge=100;}
  AudioSys.shopBuy();
  vibrate(20);
  feed("Comprado: <b>"+item.name+"</b>");
  renderShop();updateHUD();
}
function openShop(){
  /* sobrevivência (v1.1.3): sem loja entre ondas, nunca;
     tutorial jogável (v1.4.0) também não abre loja */
  if(mode!=="playing"||runMode==="survival"||tutorialRun)
    return false;
  if(runMode==="story"&&intermission<=0){
    feed("A loja da história abre <b>entre capítulos</b>");
    AudioSys.shopDeny();
    return false;
  }
  if(!transitionTo("shop"))return false;
  recordReplayEvent("shop","Loja entre ondas");
  intermission=0;
  recordNormalBest();
  recordDailyScore(); /* desafio: grava o placar do dia (v1.1.4) */
  hudStyle("interactDisplay",HUD_EL.interactPrompt,"display","none");
  hudToggle("btnInteractShow",HUD_EL.btnInteract,"show",false);
  shopUpgradeKind=curW().kind; /* upgrades abrem na arma equipada */
  if(runMode==="story"){
    /* avalia o capítulo uma única vez: objetivo cumprido
       desbloqueia/salva; falhado repete depois da loja */
    if(!storyInterlude){
      var met=storyObjectiveMet(runStoryChapter,mission,true);
      if(runChallenge||runIsolated()){
        /* capítulo de desafio (v1.3.2), com mod (v1.5.0) ou
           em coop (v1.5.2): repete o capítulo depois da loja
           e NÃO avança o progresso salvo da história */
        storyInterlude={chapter:runStoryChapter,met:met,
          nextChapter:runStoryChapter,completedNow:false,
          unlockedNow:false,challenge:true};
        feed(runModActive()
          ?"🧩 Capítulo com mod limpo — progresso da "+
            "história <b>não</b> foi alterado"
          :(runCoopActive()
            ?"👥 Capítulo em coop limpo — progresso da "+
              "história <b>não</b> foi alterado"
            :"🎯 Capítulo de desafio limpo — progresso da "+
              "história <b>não</b> foi alterado"));
      }else{
        var advanced=storyProgressAfterChapter(settings.story,
          runStoryChapter,score,runDifficulty,met);
        settings.story=advanced.progress;
        saveSettings();
        storyInterlude={chapter:runStoryChapter,met:met,
          nextChapter:advanced.nextChapter,
          completedNow:advanced.completedNow,
          unlockedNow:advanced.unlockedNow};
      }
    }
    renderShop();updateHUD();
    showStoryInterlude(storyInterlude);
    return true;
  }
  renderShop();updateHUD();
  return true;
}
function closeShop(){
  if(mode!=="shop")return;
  if(storyOverlayVisible()){storyPrimaryAction();return;}
  AudioSys.init();
  if(!transitionTo("playing"))return;
  if(runMode==="story"){
    runStoryChapter=storyNextChapterAfterShop();
    storyInterlude=null;
    startWave(currentStoryChapterDef().wave);
  }else startWave(wave+1);
}
