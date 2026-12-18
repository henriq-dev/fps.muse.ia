/* ============ 18 · JOGADOR E CÂMERA ============ */
var joyVector={x:0,y:0};
/* entrada de movimento compartilhada entre andar e dash: teclado
   (WASD/setas) + joystick, normalizada como sempre foi */
/* item 8 (v1.1.2): rascunho reutilizável — updatePlayer e tryDash
   leem ix/iz/len na hora, ninguém guarda a referência */
var movementInputScratch={ix:0,iz:0,len:0};
/* comando de movimento único (v1.1.6): teclado (WASD/setas) e
   joystick viram o mesmo vetor; função pura, testável fora do jogo */
function moveVectorFrom(keyState,joy,out,pad,bindings,noArrows){
  /* v1.3.0: teclas de movimento configuráveis; setas seguem
     como secundárias fixas — exceto em coop (v1.5.2), onde
     as setas são do P2 e não podem arrastar o P1 junto */
  var b=sanitizeKeyBindings(bindings);
  var ix=0,iz=0;
  if(keyState[b.forward]||(!noArrows&&keyState["arrowup"]))iz-=1;
  if(keyState[b.back]||(!noArrows&&keyState["arrowdown"]))iz+=1;
  if(keyState[b.left]||(!noArrows&&keyState["arrowleft"]))ix-=1;
  if(keyState[b.right]||(!noArrows&&keyState["arrowright"]))ix+=1;
  ix+=joy.x;iz+=joy.y;
  /* controle (v1.2.7, item 41): analógico esquerdo já com
     deadzone radial; magnitude parcial anda devagar */
  if(pad){ix+=pad.x||0;iz+=pad.y||0;}
  var len=Math.sqrt(ix*ix+iz*iz);
  if(len>1){ix/=len;iz/=len;len=1;}
  out=out||{ix:0,iz:0,len:0};
  out.ix=ix;out.iz=iz;out.len=len;
  return out;
}
function movementInput(){
  return moveVectorFrom(keys,joyVector,movementInputScratch,
    padState.move,settings.keyBindings,
    typeof runCoopActive==="function"&&runCoopActive());
}
/* correr segurado, igual nos dois: Shift no PC, joystick até a
   borda no celular (o toque rápido no Shift é o dash, seção 23) */
function sprintHeld(){
  return !!(keys[settings.keyBindings.sprint]||
    joyVector.mag>0.92||padState.sprintHeld);
}
/* direção do dash no mundo: a do movimento; parado (ou quase), pra
   onde olha. frente = (-sin,-cos) · direita = (cos,-sin) */
function dashDirection(ix,iz,yaw){
  var len=Math.sqrt(ix*ix+iz*iz);
  if(len<0.15){ix=0;iz=-1;len=1;}
  ix/=len;iz/=len;
  var sin=Math.sin(yaw),cos=Math.cos(yaw);
  return{x:ix*cos+iz*sin,z:-ix*sin+iz*cos};
}
function dashCooldownRemaining(now,readyAt){
  return Math.max(0,readyAt-now);
}
/* qual pulo cabe agora: do chão, o duplo no ar, ou nenhum.
   Cair de uma caixa sem pular também deixa o pulo no ar disponível
   (um só), porque airJumpAvailable só é gasto ao usar. */
function jumpKind(onGround,airAvailable){
  if(onGround)return"ground";
  return airAvailable?"air":null;
}
function tryDash(){
  if(mode!=="playing")return false;
  if(isDailyRule("nodash")){
    dailyLockFeed("Desafio de hoje: <b>sem dash</b> — corre e pula duplo");
    return false;
  }
  if(dashCooldownRemaining(gameTime,dashReadyAt)>0)return false;
  var input=movementInput();
  var dir=dashDirection(input.ix,input.iz,player.yaw);
  dashDirX=dir.x;dashDirZ=dir.z;
  tutorialNote("dash"); /* mini tutorial (v1.2.2) */
  dashUntil=gameTime+CONFIG.dash.durationSeconds;
  dashReadyAt=gameTime+CONFIG.dash.cooldownSeconds;
  dashWasActive=true;
  var dashSpeed=CONFIG.dash.speed*upgrades.speedMul;
  player.velX=dashDirX*dashSpeed;
  player.velZ=dashDirZ*dashSpeed;
  AudioSys.dash();
  vibrate(15);
  spawnParticles(player.pos.x,player.pos.y+0.55,player.pos.z,
    10,0x38e0ff,2.1,0.35,0.5,0.4);
  updateHUD(); /* indicador entra em cooldown na hora */
  return true;
}
function updatePlayer(dt){
  var sprint=sprintHeld()&&adsAmount<0.4;
  var speed=(sprint?CONFIG.movement.sprintSpeed:CONFIG.movement.walkSpeed)*
    (gameTime<turboUntil?1.22:1)*(1-adsAmount*0.42)*upgrades.speedMul;
  var input=movementInput();
  var sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
  /* frente = (-sin,-cos) · direita = (cos,-sin) · iz=-1 é frente */
  var vx=(input.ix*cos+input.iz*sin)*speed;
  var vz=(-input.ix*sin+input.iz*cos)*speed;
  var dashing=gameTime<dashUntil;
  if(dashing){
    /* durante o dash a velocidade é a do impulso, sem o damp do
       andar comendo o arranque; a direção fica travada na do disparo */
    var dashSpeed=CONFIG.dash.speed*upgrades.speedMul;
    player.velX=dashDirX*dashSpeed;
    player.velZ=dashDirZ*dashSpeed;
  }else{
    if(dashWasActive){
      /* fim do dash: corta o excesso pra velocidade de corrida, senão
         o damp no ar (lento) arrastava o impulso por metros */
      dashWasActive=false;
      var curSpeed=Math.sqrt((player.velX||0)*(player.velX||0)+
        (player.velZ||0)*(player.velZ||0));
      var cap=CONFIG.movement.sprintSpeed*upgrades.speedMul*
        (gameTime<turboUntil?1.22:1);
      if(curSpeed>cap&&curSpeed>0){
        player.velX*=cap/curSpeed;player.velZ*=cap/curSpeed;
      }
    }
    var accel=player.onGround?CONFIG.timing.smooth.moveGround
      :CONFIG.timing.smooth.moveAir;
    player.velX=damp(player.velX||0,vx,accel,dt);
    player.velZ=damp(player.velZ||0,vz,accel,dt);
  }
  if(dashing){
    /* subpassos curtos com colisão em cada um: a 17 m/s e dt de
       0.05 o passo único era 0.85 m e podia pousar do outro lado
       do centro de uma parede fina, sendo empurrado pra fora dela */
    var dist=Math.sqrt(player.velX*player.velX+
      player.velZ*player.velZ)*dt;
    var steps=Math.max(1,Math.min(10,
      Math.ceil(dist/CONFIG.dash.substepDistance)));
    for(var st=0;st<steps;st++){
      player.pos.x+=player.velX*dt/steps;
      player.pos.z+=player.velZ*dt/steps;
      collideCircle(player.pos,player.radius,player.pos.y);
    }
  }else{
    player.pos.x+=player.velX*dt;
    player.pos.z+=player.velZ*dt;
    collideCircle(player.pos,player.radius,player.pos.y);
  }
  /* gravidade / pulo / chão (inclui subir em caixas) */
  var groundY=groundHeightAt(player.pos.x,player.pos.z,player.pos.y);
  if(!player.onGround||player.pos.y>groundY+0.02){
    player.velY-=CONFIG.movement.gravity*dt;
    player.pos.y+=player.velY*dt;
    if(player.pos.y<=groundY){
      if(player.velY<-6){landDip=Math.min(0.24,-player.velY*0.016);AudioSys.land();}
      player.pos.y=groundY;player.velY=0;player.onGround=true;
      airJumpAvailable=true; /* pousou: pulo duplo rearmado */
    }else{
      /* no ar de verdade (pulou ou caiu da caixa): sem isto o
         onGround antigo ficava true caindo e o pulo repetia */
      player.onGround=false;
    }
  }else{
    player.pos.y=groundY;player.onGround=true;player.velY=0;
    airJumpAvailable=true;
  }
  var hSpeed=Math.sqrt(player.velX*player.velX+player.velZ*player.velZ);
  if(player.onGround&&hSpeed>0.6)bobPhase+=dt*hSpeed*1.55;
  if(player.onGround&&hSpeed>1.2&&mode==="playing"&&!dashing){
    stepCycle+=dt*hSpeed;
    if(stepCycle>(sprint?3.6:2.7)){
      stepCycle=0;
      AudioSys.step(sprint,currentMap===1||currentMap===2);
    }
  }
  landDip=damp(landDip,0,CONFIG.timing.smooth.landDip,dt);
  /* FOV: configuração + sprint + mira/zoom da arma + câmera lenta
     + kick leve do dash (fora do ADS e sem reduced-motion) */
  var baseFov=settings.fov;
  var zoomFov=curW().zoomFov||baseFov*0.72;
  var targetFov=adsAmount>0.02?lerp(baseFov,zoomFov,adsAmount)
    :(sprint&&hSpeed>6?baseFov+7:baseFov);
  if(gameTime<slowmoUntil)targetFov+=4;
  if(dashing&&adsAmount<0.4&&!reducedMotion)
    targetFov+=CONFIG.dash.fovKick*
      clamp((dashUntil-gameTime)/CONFIG.dash.durationSeconds,0,1);
  /* o FOV em si é aplicado por frame no loop (câmera por frame,
     física em passo fixo — item 10 do checklist, v1.1.4) */
  playerTargetFov=targetFov;
  return hSpeed;
}
function jump(){
  if(mode!=="playing")return false;
  var kind=jumpKind(player.onGround,airJumpAvailable);
  if(!kind)return false;
  if(kind==="ground"){
    player.velY=CONFIG.movement.jumpVelocity;
    AudioSys.jump();
  }else{
    /* segundo toque no ar: consome o pulo duplo até pousar */
    airJumpAvailable=false;
    player.velY=CONFIG.movement.doubleJumpVelocity;
    AudioSys.doubleJump();
    spawnParticles(player.pos.x,player.pos.y+0.12,player.pos.z,
      12,0x38e0ff,2.4,0.4,1.2,-0.4);
  }
  player.onGround=false;
  return true;
}

/* Animacao visual do viewmodel (v1.0.3): pulso de LED/celula, pump,
   ferrolho, slide, carregador na recarga e pamonha. So visual: nao
   altera cadencia, dano nem timing de recarga/troca. */
const EMPTY_ANIM={};
function animateWeaponVisual(dt,reloadP){
  var w=curW(),a=w.model.anim||EMPTY_ANIM;
  var since=gameTime-lastShotAt;
  for(var i=0;i<weaponModels.length;i++){
    var m=weaponModels[i];
    if(i===curWeapon||!m.anim)continue;
    var oa=m.anim;
    if(oa.mag)oa.mag.position.y=oa.magY;
    if(oa.pump)oa.pump.position.z=oa.pumpZ;
    if(oa.slide)oa.slide.position.z=0;
    if(oa.bolt){oa.bolt.rotation.x=0;oa.bolt.position.z=oa.boltZ;}
    if(oa.charge)oa.charge.position.z=oa.chargeZ;
  }
  if(a.pulse){
    var pi=0.72+Math.sin(gameTime*4.2+curWeapon*1.3)*0.28+(since<0.12?1.1:0);
    /* pulso da arma na lista branca do bloom (v1.4.6) */
    a.pulse.mat.color.copy(a.pulse.base)
      .multiplyScalar(pi*CONFIG.visual4.bloomBoost);
    /* indicador no modelo (v1.4.4): munição no quarto final
       tinge o pulso inteiro de âmbar piscando (laranja no
       daltônico); pente vazio pisca mais rápido */
    if(lowAmmoVisual(w.ammo,w.mag)){
      var warn=settings.colorblind?0xd55e00:0xffb52e;
      var blink=w.ammo<=0?Math.sin(gameTime*16)>0
        :Math.sin(gameTime*7)>0.1;
      if(blink)a.pulse.mat.color.setHex(warn)
        .multiplyScalar(1.15);
    }
  }
  if(a.cellMat)
    a.cellMat.emissiveIntensity=1.9+Math.sin(gameTime*5.1)*0.6+(since<0.1?2.4:0);
  if(a.heatMat)
    a.heatMat.emissiveIntensity=0.15+Math.max(0,1.6-since*1.4);
  if(a.pump)
    a.pump.position.z=a.pumpZ+(since<0.55?Math.sin(since/0.55*Math.PI)*0.17:0);
  if(a.slide)
    a.slide.position.z=since<0.18?Math.sin(since/0.18*Math.PI)*0.09:0;
  if(a.charge)
    a.charge.position.z=a.chargeZ+(since<0.1?Math.sin(since/0.1*Math.PI)*0.055:0);
  if(a.bolt){
    var bt=clamp((since-0.14)/0.9,0,1),lift=Math.sin(bt*Math.PI);
    a.bolt.rotation.x=-lift*0.7;
    a.bolt.position.z=a.boltZ+lift*0.1;
  }
  if(a.mag){
    var drop=reloadingUntil?
      Math.sin(clamp((reloadP-0.08)/0.55,0,1)*Math.PI):0;
    a.mag.position.y=a.magY-drop*0.24;
    a.mag.rotation.x=drop*0.35;
  }
  if(a.pam){
    var reloading=!!reloadingUntil;
    a.pam.visible=w.ammo>0&&(!reloading||reloadP>0.55);
    var pop=reloading?0.55+0.45*clamp((reloadP-0.55)/0.45,0,1):1;
    a.pam.scale.setScalar(pop);
    a.pam.position.y=0.05+Math.sin(gameTime*3.4)*0.008;
    a.pam.rotation.z=Math.sin(gameTime*2.6)*0.06;
    a.pam.rotation.y=Math.sin(gameTime*1.9)*0.08;
  }
}
function updateCameraAndGun(dt,hSpeed){
  adsAmount=damp(adsAmount,adsHeld&&mode==="playing"?1:0,CONFIG.timing.smooth.ads,dt);
  recoil=damp(recoil,0,CONFIG.timing.smooth.recoil,dt);
  recoilPitch=damp(recoilPitch,0,CONFIG.timing.smooth.recoilPitch,dt);
  lookSwayX=damp(lookSwayX,0,CONFIG.timing.smooth.lookSway,dt);
  lookSwayY=damp(lookSwayY,0,CONFIG.timing.smooth.lookSway,dt);
  shake=Math.max(0,shake-dt*2.6);
  var bobY=reducedMotion?0:Math.sin(bobPhase*2)*0.028*clamp(hSpeed/6,0,1)*(1-adsAmount);
  var bobX=reducedMotion?0:Math.cos(bobPhase)*0.02*clamp(hSpeed/6,0,1)*(1-adsAmount);
  var shakeX=reducedMotion?0:(Math.random()-0.5)*shake*0.05;
  var shakeY=reducedMotion?0:(Math.random()-0.5)*shake*0.05;
  camera.position.set(
    player.pos.x+bobX*Math.cos(player.yaw),
    player.pos.y+player.eyeH+bobY-landDip+shakeY,
    player.pos.z-bobX*Math.sin(player.yaw));
  camera.rotation.set(player.pitch+recoilPitch+shakeX,player.yaw,shakeX*0.6);
  /* arma */
  var w=curW();
  var reloadP=reloadingUntil?clamp(1-(reloadingUntil-gameTime)/w.reloadTime,0,1):0;
  var reloadDip=reloadingUntil?Math.sin(reloadP*Math.PI):0;
  var swapDip=gameTime<swapUntil?Math.sin(clamp(1-(swapUntil-gameTime)/0.42,0,1)*Math.PI):0;
  var portrait=camera.aspect<1.05;
  /* retrato: arma menor e mais longe pra nao tapar mira/HUD (v1.0.3) */
  var hipX=portrait?0.13:0.25,hipY=portrait?-0.24:-0.27,hipZ=portrait?-0.95:-0.63;
  gunGroup.scale.setScalar(portrait?0.8:1);
  /* v1.0.4: ADS mais afastado por arma (adsZ do modelo); antes -0.42 punha
     o ghost ring da escopeta a 0.20 da camera e ele virava um anel gigante */
  var adsX=0,adsY=-w.model.sightY*(portrait?0.8:1),
    adsZ=(w.model.adsZ||CONFIG.ads.zDefault)+(portrait?CONFIG.ads.portraitExtra:0);
  /* sprint abaixa a arma de leve (low-ready) sem tapar a mira */
  var sprintDip=clamp((hSpeed-6.2)/2.4,0,1)*(1-adsAmount)*(reducedMotion?0.4:1);
  /* corpo a corpo (v1.1.1): a arma abaixa durante o golpe e a
     chave cruza a tela da direita pra esquerda */
  var meleeP=gameTime<meleeSwingUntil?
    clamp(1-(meleeSwingUntil-gameTime)/CONFIG.melee.swingSeconds,0,1):-1;
  var meleeDip=meleeP>=0?Math.sin(meleeP*Math.PI):0;
  var gx=lerp(hipX,adsX,adsAmount)+bobX*0.55+lookSwayX;
  var gy=lerp(hipY,adsY,adsAmount)+bobY*0.6+lookSwayY
    -reloadDip*0.17-swapDip*0.34-sprintDip*0.055-meleeDip*0.13
    +(player.onGround?0:-0.035);
  var gz=lerp(hipZ,adsZ,adsAmount)+recoil*0.085;
  gunGroup.position.set(gx,gy,gz);
  gunGroup.rotation.set(
    recoil*0.14+reloadDip*0.85+swapDip*0.7+lookSwayY*2.2+sprintDip*0.1,
    lookSwayX*2.4+sprintDip*0.22+bobX*0.9+(portrait?0.05:0.015)*(1-adsAmount),
    reloadDip*0.35+swapDip*0.2+bobX*1.5+lookSwayX*1.1+sprintDip*0.07);
  animateWeaponVisual(dt,reloadP);
  /* vida do flash por arma (v1.4.4), declarada no perfil */
  muzzleFlash.material.opacity=Math.max(0,
    muzzleFlash.material.opacity-dt*(muzzleFlashDecay||16));
  if(muzzleFlash.material.opacity<=0)muzzleFlash.visible=false;
  muzzleLight.intensity=Math.max(0,muzzleLight.intensity-dt*900);
  /* mira HUD abre com movimento/tiro; escrita só quando a abertura
     arredondada muda (v1.1.0), sem custo visual perceptível */
  var spreadPx=Math.round(Math.max(2,
    settings.chGap+recoil*26+hSpeed*1.6-adsAmount*5)*2)/2;
  hudStyle("chSpreadT",HUD_EL.chT,"bottom",spreadPx+"px");
  hudStyle("chSpreadB",HUD_EL.chB,"top",spreadPx+"px");
  hudStyle("chSpreadL",HUD_EL.chL,"right",spreadPx+"px");
  hudStyle("chSpreadR",HUD_EL.chR,"left",spreadPx+"px");
  var scoped=curW().kind==="sniper"&&adsAmount>0.62&&mode==="playing";
  /* A lente 3D da luneta ficava no centro da câmera e bloqueava o alvo durante ADS. */
  gunGroup.visible=!scoped;
  if(meleeP>=0&&!scoped&&mode==="playing"){
    meleeGroup.visible=true;
    var swing=reducedMotion?0.4:1;
    meleeGroup.position.set(
      lerp(0.34,-0.3,meleeP)*swing,
      -0.26+Math.sin(meleeP*Math.PI)*0.14*swing,
      portrait?-0.72:-0.55);
    meleeGroup.rotation.set(
      -0.5+meleeP*0.7*swing,
      lerp(-0.9,0.75,meleeP)*swing,
      lerp(0.7,-0.9,meleeP)*swing);
    meleeGroup.scale.setScalar(portrait?0.85:1);
  }else meleeGroup.visible=false;
  hudStyle("scopeDisplay",HUD_EL.scopeOv,"display",scoped?"block":"none");
  var chOpacity=scoped?0:((settings.chHideAds&&adsAmount>0.6)?0:(adsAmount>0.75?0.25:1));
  hudStyle("chOpacity",HUD_EL.crosshair,"opacity",chOpacity);
}

/* ----- 18.1 · Coop local: o segundo técnico (v1.5.2) -----
   Tela compartilhada: a câmera, o HUD principal, a loja, o
   elevador e o game over continuam sendo do P1; o P2 é um
   avatar no mundo com vida, dash, pulo e tiro próprios.
   Entrada: setas + . / Enter no mesmo teclado, ou o SEGUNDO
   controle conectado (o primeiro continua do P1, como desde
   a v1.2.7). Movimento e mira são relativos à câmera do P1;
   o tiro trava no inimigo mais próximo no cone/alcance com
   linha de visão (coopAimIndex, seção 03). O avatar tem 11
   malhas e só renderiza em partida coop — no solo o grupo
   fica invisível e o custo é zero draw, então a meta de
   <250 da v1.4.9 continua valendo onde ela foi medida. */
var coopP2={
  pos:new THREE.Vector3(2.2,0,13.8),velX:0,velZ:0,velY:0,
  yaw:0,hp:CONFIG.item54.coop.maxHp,
  maxHp:CONFIG.item54.coop.maxHp,onGround:true,
  downed:false,downT:0,invulnUntil:0,lastDamageAt:-99,
  dashUntil:0,dashReadyAt:0,dashDirX:0,dashDirZ:-1,
  fireReadyAt:0,aimX:0,aimZ:-1,walkPhase:0,flashT:0,
  padIndex:-1,prevDash:false,prevJump:false,kills:0,downs:0
};
var coopGroup=new THREE.Group();
coopGroup.visible=false;
scene.add(coopGroup);
var coopParts={};
(function buildCoopAvatar(){
  /* materiais próprios (não compartilhados): o piscar de
     protegido mexe em transparent/opacity e não pode vazar
     pra arma/cenário que usa o mesmo material do cache */
  var suit=classStd(0x4c1d95,"plastic");
  var suitDark=classStd(0x2e1065,"plastic");
  var skin=classStd(0xf2c49b,"plastic");
  var visor=new THREE.MeshBasicMaterial({color:0xc4b5fd});
  visor.color.multiplyScalar(CONFIG.visual4.bloomBoost);
  /* pernas com pivô no quadril pra balançar andando */
  function leg(side){
    var hip=new THREE.Group();
    hip.position.set(0.16*side,0.86,0);
    var m=rbox(0.24,0.86,0.28,suitDark,0,-0.43,0,hip);
    m.castShadow=true;
    coopGroup.add(hip);
    return hip;
  }
  coopParts.legL=leg(-1);coopParts.legR=leg(1);
  coopParts.torso=rbox(0.62,0.72,0.36,suit,0,1.22,0,coopGroup);
  coopParts.torso.castShadow=true;
  /* faixa luminosa no peito: leitura de "aliado" no escuro */
  coopParts.stripe=box(0.5,0.09,0.02,visor,0,1.34,0.19,coopGroup);
  coopParts.stripe.castShadow=false;
  coopParts.head=rbox(0.4,0.42,0.38,skin,0,1.82,0,coopGroup);
  coopParts.head.castShadow=true;
  coopParts.visor=box(0.34,0.1,0.02,visor,0,1.86,0.2,coopGroup);
  coopParts.visor.castShadow=false;
  /* braços segurando a arma de suporte, apontando pra mira */
  coopParts.armL=rbox(0.18,0.18,0.62,suit,-0.3,1.32,0.3,coopGroup);
  coopParts.armR=rbox(0.18,0.18,0.62,suit,0.3,1.32,0.3,coopGroup);
  coopParts.gun=rbox(0.13,0.16,0.78,
    classStd(0x2b3448,"polished"),0.18,1.34,0.55,
    coopGroup);
  coopParts.gunTip=box(0.07,0.07,0.1,visor,0.18,1.36,0.96,coopGroup);
  coopParts.gunTip.castShadow=false;
  /* anel no chão: onde o P2 está, mesmo atrás de cobertura */
  var ringGeo=new THREE.RingGeometry(0.55,0.72,28);
  coopParts.ring=new THREE.Mesh(ringGeo,
    new THREE.MeshBasicMaterial({color:0xa78bfa,
      transparent:true,opacity:0.85,depthWrite:false,
      side:THREE.DoubleSide}));
  coopParts.ring.rotation.x=-Math.PI/2;
  coopParts.ring.position.y=0.04;
  coopGroup.add(coopParts.ring);
})();
function coopP2Alive(){
  return runCoopActive()&&!coopP2.downed&&coopP2.hp>0;
}
function resetCoopP2(){
  var cfg=CONFIG.item54.coop;
  coopP2.maxHp=cfg.maxHp;coopP2.hp=cfg.maxHp;
  coopP2.velX=0;coopP2.velZ=0;coopP2.velY=0;
  coopP2.downed=false;coopP2.downT=0;coopP2.invulnUntil=0;
  coopP2.lastDamageAt=-99;coopP2.dashUntil=0;
  coopP2.dashReadyAt=0;coopP2.fireReadyAt=0;
  coopP2.kills=0;coopP2.downs=0;coopP2.flashT=0;
  coopP2.prevDash=false;coopP2.prevJump=false;
  placeCoopP2BesideP1();
  syncCoopAvatar(0);
}
function placeCoopP2BesideP1(){
  /* nasce/volta ao lado do P1, olhando pra mesma direção;
     colisão empurra pra fora de parede se o lado estiver
     ocupado */
  var sideX=Math.cos(player.yaw),sideZ=-Math.sin(player.yaw);
  coopP2.pos.set(player.pos.x+sideX*2.2,player.pos.y,
    player.pos.z+sideZ*2.2);
  coopP2.yaw=player.yaw;
  coopP2.aimX=-Math.sin(player.yaw);
  coopP2.aimZ=-Math.cos(player.yaw);
  collideCircle(coopP2.pos,CONFIG.item54.coop.radius,
    coopP2.pos.y);
  coopP2.pos.y=groundHeightAt(coopP2.pos.x,coopP2.pos.z,
    coopP2.pos.y+0.5);
  coopP2.onGround=true;coopP2.velY=0;
}
function syncCoopAvatar(dt){
  coopGroup.visible=runCoopActive()&&
    (mode==="playing"||mode==="paused"||mode==="shop");
  if(!coopGroup.visible)return;
  coopGroup.position.copy(coopP2.pos);
  coopGroup.rotation.y=Math.atan2(coopP2.aimX,coopP2.aimZ);
  var speed=Math.sqrt(coopP2.velX*coopP2.velX+
    coopP2.velZ*coopP2.velZ);
  if(coopP2.onGround&&speed>0.6)
    coopP2.walkPhase+=dt*speed*1.9;
  var swing=coopP2.downed?0:
    Math.sin(coopP2.walkPhase)*clamp(speed/6,0,1)*0.65;
  coopParts.legL.rotation.x=swing;
  coopParts.legR.rotation.x=-swing;
  /* caído: tomba de lado e o anel pisca pedindo resgate */
  coopGroup.rotation.z=coopP2.downed?Math.PI/2.3:0;
  coopParts.ring.material.opacity=coopP2.downed
    ?(Math.sin(gameTime*7)>0?0.95:0.3):0.85;
  coopParts.ring.material.color.setHex(
    settings.colorblind?0x0072b2:0xa78bfa);
  /* protegido no retorno: avatar translúcido piscando */
  var prot=gameTime<coopP2.invulnUntil;
  coopGroup.traverse(function(o){
    if(o.isMesh&&o!==coopParts.ring){
      o.material.transparent=prot;
      o.material.opacity=prot?0.55:1;
    }
  });
}
/* segundo controle conectado = controle do P2; o primeiro
   (padState.index) continua do P1 e nunca é roubado */
function coopGamepad(){
  var pads=null;
  try{
    if(navigator.getGamepads)pads=navigator.getGamepads();
  }catch(e){return null;}
  if(!pads)return null;
  for(var i=0;i<pads.length;i++){
    var pad=pads[i];
    if(pad&&pad.connected!==false&&pad.index!==padState.index)
      return pad;
  }
  return null;
}
function coopInput(){
  var kb=coopKeysInput(keys,settings.keyBindings);
  var out={ix:kb.ix,iz:kb.iz,len:kb.len,fire:kb.fire,
    dash:kb.dash,jump:kb.jump,aimIx:0,aimIz:0,hasAim:false,
    sprint:false,fromPad:false};
  var pad=coopGamepad();
  if(pad){
    var snap=padSnapshot(pad);
    if(snap.move.mag>0){
      out.ix=snap.move.x;out.iz=snap.move.y;
      out.len=snap.move.mag;
    }
    if(snap.look.mag>0.25){
      out.aimIx=snap.look.x;out.aimIz=snap.look.y;
      out.hasAim=true;
    }
    out.fire=out.fire||snap.fire;
    out.dash=out.dash||snap.buttons[GAMEPAD_BUTTONS.dash];
    out.jump=out.jump||snap.buttons[GAMEPAD_BUTTONS.jump];
    out.sprint=snap.sprint;
    out.fromPad=true;
    coopP2.padIndex=pad.index;
  }else coopP2.padIndex=-1;
  return out;
}
var coopAimScratch=[];
var coopMuzzleV=new THREE.Vector3(),coopHitV=new THREE.Vector3(),
  coopDirV=new THREE.Vector3();
function coopShoot(){
  var cfg=CONFIG.item54.coop;
  if(gameTime<coopP2.fireReadyAt)return false;
  coopP2.fireReadyAt=gameTime+cfg.fireInterval;
  /* candidatos vivos do mapa atual, na ordem da lista */
  coopAimScratch.length=0;
  var refs=[];
  for(var i=0;i<enemies.length;i++){
    var e=enemies[i];
    /* camuflado não entra na mira assistida: invisível é
       invisível pros dois técnicos */
    if(e.state==="dying"||e.map!==currentMap||e.tutorialTarget||
       e.cloaked)
      continue;
    coopAimScratch.push({x:e.pos.x,z:e.pos.z,alive:true});
    refs.push(e);
  }
  var idx=coopAimIndex(coopP2.pos.x,coopP2.pos.z,
    coopP2.aimX,coopP2.aimZ,coopAimScratch);
  coopMuzzleV.set(coopP2.pos.x+coopP2.aimX*0.9,
    coopP2.pos.y+1.36,coopP2.pos.z+coopP2.aimZ*0.9);
  var target=idx>=0?refs[idx]:null;
  /* parede entre o P2 e o alvo: tiro bate na cobertura,
     igual ao do P1 — sem atravessar cenário */
  if(target&&!hasLineOfSight(coopP2.pos.x,coopP2.pos.y+0.2,
      coopP2.pos.z,target.pos.x,target.pos.y,target.pos.z))
    target=null;
  if(target){
    var cy=target.pos.y+((target.type==="drone"||
      target.type==="dronemother")?0:(target.eyeY||1)*0.65);
    coopHitV.set(target.pos.x,cy,target.pos.z);
    /* mira acompanha o alvo travado */
    var dx=target.pos.x-coopP2.pos.x,
        dz=target.pos.z-coopP2.pos.z;
    var dl=Math.sqrt(dx*dx+dz*dz)||1;
    coopP2.aimX=dx/dl;coopP2.aimZ=dz/dl;
  }else{
    coopHitV.set(coopP2.pos.x+coopP2.aimX*cfg.fireRange,
      coopP2.pos.y+1.3,coopP2.pos.z+coopP2.aimZ*cfg.fireRange);
  }
  spawnTracer(coopMuzzleV,coopHitV,
    settings.colorblind?0x56b4e9:0xa78bfa,0.09);
  spawnParticles(coopMuzzleV.x,coopMuzzleV.y,coopMuzzleV.z,
    2,0xa78bfa,0.8,0.25,0,0);
  AudioSys.smg();
  if(!target)return true;
  var prevSource=damageSourceKind;
  damageSourceKind="coop";
  var wasAlive=target.state!=="dying";
  damageEnemy(target,cfg.fireDamage*
    modMultiplier("weaponDamage"),"body",coopHitV,
    coopDirV.subVectors(coopHitV,coopMuzzleV).normalize(),
    false);
  if(wasAlive&&target.state==="dying")coopP2.kills++;
  damageSourceKind=prevSource;
  return true;
}
function damageCoopP2(dmg,fromPos,attackerType){
  if(!coopP2Alive()||mode!=="playing")return false;
  if(gameTime<coopP2.invulnUntil)return false;
  /* mesma escala do P1: dificuldade × mod (pressão é do
     solo e está desligada em coop) */
  var scaled=scaledDamageTaken(dmg,runDifficulty,0)*
    modEnemyDamageMultiplier(attackerType);
  if(!(scaled>0))return false;
  coopP2.hp-=scaled;
  coopP2.lastDamageAt=gameTime;
  coopP2.flashT=0.18;
  spawnParticles(coopP2.pos.x,coopP2.pos.y+1.2,coopP2.pos.z,
    10,0xa78bfa,2.2,0.5,1.5,1);
  AudioSys.hurt();
  if(coopP2.hp<=0){
    coopP2.hp=0;coopP2.downed=true;coopP2.downs++;
    coopP2.downT=CONFIG.item54.coop.downSeconds;
    coopP2.velX=0;coopP2.velZ=0;
    feed("👥 <b>P2 caiu!</b> Volta em "+
      CONFIG.item54.coop.downSeconds+
      "s — chega perto pra reviver mais rápido");
    AudioSys.explosion(coopP2.pos);
  }
  updateHUD();
  return true;
}
function updateCoopP2(dt){
  if(!runCoopActive())return;
  var cfg=CONFIG.item54.coop;
  if(mode!=="playing"){syncCoopAvatar(0);return;}
  if(coopP2.downed){
    var dP1=dist2D(coopP2.pos.x,coopP2.pos.z,
      player.pos.x,player.pos.z);
    coopP2.downT=coopDownTick(coopP2.downT,dt,dP1);
    if(coopP2.downT<=0){
      coopP2.downed=false;
      coopP2.hp=coopRespawnHp(coopP2.maxHp);
      coopP2.invulnUntil=gameTime+cfg.invulnSeconds;
      coopP2.lastDamageAt=gameTime;
      placeCoopP2BesideP1();
      spawnParticles(coopP2.pos.x,coopP2.pos.y+1,
        coopP2.pos.z,26,0xa78bfa,2.6,0.7,2,1.4);
      feed("👥 <b>P2 de volta</b> ao lado do técnico");
      AudioSys.pickup(coopP2.pos);
      updateHUD();
    }
    syncCoopAvatar(dt);
    return;
  }
  coopP2.hp=coopRegenHp(coopP2.hp,coopP2.maxHp,
    gameTime-coopP2.lastDamageAt,dt);
  var input=coopInput();
  var sin=Math.sin(player.yaw),cos=Math.cos(player.yaw);
  /* movimento relativo à câmera do P1, mesma convenção do
     updatePlayer: frente = (-sin,-cos), direita = (cos,-sin) */
  var wx=input.ix*cos+input.iz*sin;
  var wz=-input.ix*sin+input.iz*cos;
  if(input.hasAim){
    var ax=input.aimIx*cos+input.aimIz*sin;
    var az=-input.aimIx*sin+input.aimIz*cos;
    var al=Math.sqrt(ax*ax+az*az)||1;
    coopP2.aimX=ax/al;coopP2.aimZ=az/al;
  }else if(input.len>0.1){
    var ml=Math.sqrt(wx*wx+wz*wz)||1;
    coopP2.aimX=wx/ml;coopP2.aimZ=wz/ml;
  }
  /* dash/pulo são borda: segurar não repete */
  var dashEdge=input.dash&&!coopP2.prevDash;
  var jumpEdge=input.jump&&!coopP2.prevJump;
  coopP2.prevDash=!!input.dash;coopP2.prevJump=!!input.jump;
  if(dashEdge&&gameTime>=coopP2.dashReadyAt&&
     !isDailyRule("nodash")){
    var dd=input.len>0.1?{x:wx,z:wz}
      :{x:coopP2.aimX,z:coopP2.aimZ};
    var dl2=Math.sqrt(dd.x*dd.x+dd.z*dd.z)||1;
    coopP2.dashDirX=dd.x/dl2;coopP2.dashDirZ=dd.z/dl2;
    coopP2.dashUntil=gameTime+cfg.dashSeconds;
    coopP2.dashReadyAt=gameTime+cfg.dashCooldown;
    AudioSys.dash();
    spawnParticles(coopP2.pos.x,coopP2.pos.y+0.55,
      coopP2.pos.z,10,0xa78bfa,2.1,0.35,0.5,0.4);
  }
  if(jumpEdge&&coopP2.onGround){
    coopP2.velY=cfg.jumpVelocity;
    coopP2.onGround=false;
    AudioSys.jump();
  }
  var sprint=input.sprint||input.len>0.92;
  var speed=(sprint?cfg.sprintSpeed:cfg.walkSpeed)*
    (gameTime<turboUntil?1.22:1);
  if(gameTime<coopP2.dashUntil){
    coopP2.velX=coopP2.dashDirX*cfg.dashSpeed;
    coopP2.velZ=coopP2.dashDirZ*cfg.dashSpeed;
  }else{
    var accel=coopP2.onGround?CONFIG.timing.smooth.moveGround
      :CONFIG.timing.smooth.moveAir;
    coopP2.velX=damp(coopP2.velX,wx*speed,accel,dt);
    coopP2.velZ=damp(coopP2.velZ,wz*speed,accel,dt);
  }
  coopP2.pos.x+=coopP2.velX*dt;
  coopP2.pos.z+=coopP2.velZ*dt;
  collideCircle(coopP2.pos,cfg.radius,coopP2.pos.y);
  var groundY=groundHeightAt(coopP2.pos.x,coopP2.pos.z,
    coopP2.pos.y);
  if(!coopP2.onGround||coopP2.pos.y>groundY+0.02){
    coopP2.velY-=cfg.gravity*dt;
    coopP2.pos.y+=coopP2.velY*dt;
    if(coopP2.pos.y<=groundY){
      coopP2.pos.y=groundY;coopP2.velY=0;
      coopP2.onGround=true;
    }else coopP2.onGround=false;
  }else{
    coopP2.pos.y=groundY;coopP2.onGround=true;coopP2.velY=0;
  }
  if(input.fire)coopShoot();
  if(coopP2.flashT>0)coopP2.flashT-=dt;
  syncCoopAvatar(dt);
}
