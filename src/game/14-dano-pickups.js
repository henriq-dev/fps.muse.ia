/* ============ 14 · DANO NO JOGADOR E COLETA DE PICKUPS ============ */
function damagePlayer(dmg,fromPos,attackerType){
  /* tutorial jogável (v1.4.0): treino não machuca nem mata */
  if(typeof tutorialRun!=="undefined"&&tutorialRun)return;
  if(mode!=="playing"||gameTime<damageGraceUntil)return;
  damageGraceUntil=gameTime+0.12;
  /* último agressor (v1.2.3): só registra dano que de fato entrou
     (depois da janela de graça); granada/lança próprios viram
     "self" pra dica do game over */
  if(attackerType)
    lastAttackerType=(attackerType==="grenade"||
      attackerType==="launcher")?"self":attackerType;
  /* dificuldade escolhida (v1.2.2) × pressão da arena limitada
     (v1.4.1; 0 no desafio do dia/código BH2/tutorial) */
  dmg=scaledDamageTaken(dmg,runDifficulty,currentPressureLevel())*
    modEnemyDamageMultiplier(attackerType);
  /* causa predominante (v1.3.9): soma só o dano efetivo (sem
     overkill) por fonte, pra tela de game over */
  recordDamageTaken(runDamageTaken,attackerType,dmg,player.hp);
  notePressureDamage(Math.min(dmg,Math.max(0,player.hp)));
  player.hp-=dmg;
  dmgVinLevel=1;
  shake=Math.min(1,shake+0.38);
  vibrate(65,true);
  if(typeof mission!=="undefined"&&mission)mission.damageTaken+=dmg;
  if(fromPos){
    var ang=Math.atan2(fromPos.x-player.pos.x,fromPos.z-player.pos.z);
    var rel=ang-(player.yaw+Math.PI);
    /* normaliza pra -PI..PI: rel>0 = dano vindo da direita */
    while(rel>Math.PI)rel-=Math.PI*2;
    while(rel<-Math.PI)rel+=Math.PI*2;
    AudioSys.hurtPan(clamp(Math.sin(rel),-1,1));
    var el=$("dmgDir");
    el.style.transform="rotate("+(-rel*180/Math.PI)+"deg)";
    el.style.opacity="1";
    el.style.transition="none";
    setTimeout(function(){el.style.transition="opacity .45s";el.style.opacity="0";},140);
  }else AudioSys.hurt();
  var portrait=$("techPortrait");
  portrait.classList.remove("hurt");void portrait.offsetWidth;
  portrait.classList.add("hurt");
  if(portrait._hurtTimer)clearTimeout(portrait._hurtTimer);
  portrait._hurtTimer=setTimeout(function(){
    portrait.classList.remove("hurt");},CONFIG.portrait.hurtMs);
  updateHUD();
  if(player.hp<=0){player.hp=0;gameOver();}
}
function updatePickups(dt){
  for(var i=pickups.length-1;i>=0;i--){
    var p=pickups[i];
    p.t+=dt;p.life-=dt;
    var d=dist2D(p.x,p.z,player.pos.x,player.pos.z);
    /* coop local (v1.5.2): pickup também é do P2 — ímã e
       coleta vão pro técnico mais próximo dos dois */
    var coopNear=typeof coopP2Alive==="function"&&coopP2Alive()
      ?dist2D(p.x,p.z,coopP2.pos.x,coopP2.pos.z):Infinity;
    var byCoop=coopNear<d;
    var nearD=byCoop?coopNear:d;
    var nearX=byCoop?coopP2.pos.x:player.pos.x;
    var nearZ=byCoop?coopP2.pos.z:player.pos.z;
    if(mode==="playing"&&nearD<3.1&&nearD>0.01){
      var pull=(3.1-nearD)*2.6*dt;
      p.x+=(nearX-p.x)/nearD*pull;
      p.z+=(nearZ-p.z)/nearD*pull;
    }
    p.mesh.position.set(p.x,0.95+Math.sin(p.t*2.6)*0.16,p.z);
    p.mesh.rotation.y+=dt*2.1;
    p.ring.position.set(p.x,0.12,p.z);
    var rs=1+Math.sin(p.t*4)*0.13;p.ring.scale.set(rs,rs,1);
    if(p.type==="coffee"&&rollPerFrame(CONFIG.timing.chance.coffeeSteam,dt))
      spawnParticles(p.x,1.45,p.z,1,0xffffff,0.14,0.8,-0.7,0.5);
    if(p.type==="rare"&&rollPerFrame(0.35,dt))
      spawnParticles(p.x,1.1,p.z,2,0xffe066,0.7,0.7,1.6,0.9);
    if(mode==="playing"&&nearD<1.25){
      collectPickup(p,byCoop);
      releasePickup(p);pickups.splice(i,1);
    }else if(p.life<=0){
      releasePickup(p);pickups.splice(i,1);
    }
  }
  if(mode==="playing"){
    padTimer-=dt;
    if(padTimer<=0){
      padTimer=rand(13,19);
      var padsHere=pickupPads.filter(function(pd){return (pd.map||0)===currentMap;});
      var pad=choice(padsHere.length?padsHere:pickupPads);
      var occupied=pickups.some(function(p){return dist2D(p.x,p.z,pad.x,pad.z)<2;});
      if(!occupied)spawnPickup(player.hp<55?"pamonha":choice(["pamonha","coffee"]),pad.x,pad.z);
    }
  }
}
function collectPickup(p,byCoop){
  if(p.type==="rare"){
    /* núcleo do chefão (v1.2.9): turbina a arma equipada */
    spawnParticles(p.x,1.2,p.z,42,0xffe066,3.6,0.9,2.5,1.8);
    spawnParticles(p.x,1.2,p.z,22,0xffffff,2.4,0.7,2,1.2);
    activateRareWeapon(p);
  }else if(p.type==="piece"){
    AudioSys.piece(p);
    spawnParticles(p.x,1.1,p.z,24,0x3dff8e,2.6,0.8,2,1.6);
    if(typeof mission!=="undefined"&&mission&&mission.type==="collect"&&!mission.done){
      mission.progress++;
      feed("Peça coletada <b>"+mission.progress+"/"+mission.target+"</b>");
      if(mission.progress>=mission.target)completeMission();
    }else feed("Peça de reposição <b>coletada</b>");
    addScore(60);
  }else if(p.type==="pamonha"&&byCoop){
    /* pamonha do P2 cura o P2 (coop, v1.5.2) */
    var healed2=Math.min(38,coopP2.maxHp-coopP2.hp);
    coopP2.hp+=healed2;
    AudioSys.pickup(p);
    feed("👥 Pamonha do P2 <b>+"+Math.round(healed2)+
      " de vida</b>");
    spawnParticlesKind("heal",p.x,1.1,p.z,26,0xa78bfa,2.6,0.8);
    addScore(25);
  }else if(p.type==="pamonha"){
    var healed=Math.min(38,player.maxHp-player.hp);
    player.hp+=healed;healVinLevel=1;
    AudioSys.pickup(p);
    feed("Pamonha quentinha <b>+"+Math.round(healed)+" de vida</b>");
    spawnParticlesKind("heal",p.x,1.1,p.z,26,0xffd34d,2.6,0.8);
    addScore(25);
  }else{
    weapons.forEach(function(w){w.reserve+=w.ammoPickup||40;});
    abilityCharge=clamp(abilityCharge+35,0,100);
    turboUntil=gameTime+9;
    AudioSys.coffee(p);
    feed("Cafezinho de 16GB <b>munição + TURBO + câmera lenta</b>");
    spawnParticles(p.x,1.1,p.z,30,0x38e0ff,3,0.8,2,1.8);
    addScore(25);
  }
  updateHUD();
}

