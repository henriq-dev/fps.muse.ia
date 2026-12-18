/* ============ 18 · JOGADOR E CÂMERA ============ */
var joyVector={x:0,y:0};
/* entrada de movimento compartilhada entre andar e dash: teclado
   (WASD/setas) + joystick, normalizada como sempre foi */
/* item 8 (v1.1.2): rascunho reutilizável — updatePlayer e tryDash
   leem ix/iz/len na hora, ninguém guarda a referência */
var movementInputScratch={ix:0,iz:0,len:0};
/* comando de movimento único (v1.1.6): teclado (WASD/setas) e
   joystick viram o mesmo vetor; função pura, testável fora do jogo */
function moveVectorFrom(keyState,joy,out,pad,bindings){
  /* v1.3.0: teclas de movimento configuráveis; setas seguem
     como secundárias fixas */
  var b=sanitizeKeyBindings(bindings);
  var ix=0,iz=0;
  if(keyState[b.forward]||keyState["arrowup"])iz-=1;
  if(keyState[b.back]||keyState["arrowdown"])iz+=1;
  if(keyState[b.left]||keyState["arrowleft"])ix-=1;
  if(keyState[b.right]||keyState["arrowright"])ix+=1;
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
    padState.move,settings.keyBindings);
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

