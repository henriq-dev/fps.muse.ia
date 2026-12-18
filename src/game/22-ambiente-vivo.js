/* ============ 22 · AMBIENTE VIVO ============ */
var monitorTimer=0,monitorIdx=0;
/* flicker (v1.0.7): é estado visual, não evento — re-sorteia no ritmo
   de referência (60 Hz) e segura o valor entre sorteios, então a
   fração do tempo em flicker é a mesma em 30/60/120 FPS. */
var flickerAccum=0,coreFlickVal=1,genFlickVal=1,signFlickVal=1;
function updateAmbient(dt,t){
  if(holoCore){
    holoCore.rotation.y+=dt*0.9;holoCore.rotation.x+=dt*0.35;
    holoCore.position.y=3.1+Math.sin(t*1.6)*0.14;
  }
  for(var cri=0;cri<coreRings.length;cri++){
    var cr2=coreRings[cri];
    cr2.rotation.z+=dt*(0.5+cri*0.35)*(cri%2?-1:1);
    cr2.rotation.x+=dt*0.22*(cri%2?1:-1);
    if(cri===0)cr2.position.y=3.1+Math.sin(t*1.6)*0.14;
  }
  coreFlash=Math.max(0,coreFlash-dt*0.55);
  genFlash=Math.max(0,genFlash-dt*0.55);
  flickerAccum+=dt;
  var flickerStep=1/CONFIG.timing.referenceFps;
  while(flickerAccum>=flickerStep){
    flickerAccum-=flickerStep;
    coreFlickVal=Math.random()<CONFIG.timing.chance.coreFlicker?rand(0.15,0.5):1.25;
    genFlickVal=Math.random()<CONFIG.timing.chance.coreFlicker?rand(0.15,0.5):1.3;
    signFlickVal=Math.random()<CONFIG.timing.chance.signFlicker?rand(0.25,0.6):1;
  }
  /* item 11 (v1.1.5): a luz viva é o slot 0 do pool; a fórmula é
     a mesma de cada mapa (núcleo no datacenter, gerador na rua e
     no telhado — o do telhado pulsa um pouco mais forte) */
  if(currentMap===0){
    var coreFlick=coreFlash>0?coreFlickVal:1;
    mapLightPool[0].userData.liveBase=(240+Math.sin(t*2.3)*45)*coreFlick;
  }else{
    var genFlick=genFlash>0?genFlickVal:1;
    var genBase=currentMap===2?175:(currentMap===3?165:150);
    mapLightPool[0].userData.liveBase=
      (genBase+Math.sin(t*2.1)*30)*genFlick;
  }
  /* intensidade final sai no applyWeatherVisuals (multiplicador do
     apagão); sem clima ativo o multiplicador é 1 e nada muda */
  mapLightPool[0].intensity=mapLightPool[0].userData.liveBase;
  if(holoCore&&mission&&mission.type==="protect"&&mission.failed)
    holoCore.material.emissiveIntensity=0.18;
  else if(holoCore)holoCore.material.emissiveIntensity=1.05;
  for(var i=0;i<blinkMats.length;i++){
    var b=blinkMats[i];
    if(b.shared)continue;
    var on=Math.sin(t*b.speed+b.phase)>-0.15;
    /* item 15 (v1.2.0): LED/antena fundidos piscam pela cor da
       instância; quem não fundiu continua pelo material */
    if(b.inst){
      b.inst.setColorAt(b.index,
        blinkColorScratch.copy(b.base).multiplyScalar(on?1:0.16));
      b.inst.instanceColor.needsUpdate=true;
    }else b.mat.color.copy(b.base).multiplyScalar(on?1:0.16);
  }
  if(signFlicker)signFlicker.color.setScalar(signFlickVal);
  for(var poi=0;poi<portals.length;poi++){
    var po=portals[poi];
    po.ring.rotation.z+=dt*0.8;
    po.flash=Math.max(0,po.flash-dt*1.8);
    po.disc.material.opacity=0.16+Math.sin(t*3+poi*1.7)*0.05+po.flash*0.4;
    var ps=1+po.flash*0.16;po.ring.scale.set(ps,ps,1);
  }
  if(dust.visible)dust.rotation.y+=dt*0.006;
  for(var fsi=0;fsi<fogSprites.length;fsi++){
    var fs2=fogSprites[fsi];
    if(!fs2.visible)continue;
    fs2.position.x+=fs2.userData.vx*dt;fs2.position.z+=fs2.userData.vz*dt;
    if(Math.abs(fs2.position.x)>31)fs2.userData.vx*=-1;
    if(Math.abs(fs2.position.z)>31)fs2.userData.vz*=-1;
  }
  monitorTimer-=dt;
  if(monitorTimer<=0&&monitorScreens.length){
    monitorTimer=0.3;
    var scr=monitorScreens[monitorIdx%monitorScreens.length];
    scr.t+=0.16;drawMonitor(scr);
    monitorIdx++;
  }
  updateAtmosphere(dt,t);
}

/* Pacote visual 3 (v1.4.5): movimento discreto da atmosfera.
   Só a camada do mapa atual atualiza; nuvem/neblina derivam,
   vapor sobe em ciclo, drone cruza o fundo, ventilador gira,
   sirene varre, cabo balança, tela troca de mensagem e poça
   ondula. Reduced-motion desacelera/congela o que é decorativo
   e qualidade baixa já escondeu o caro em
   syncAtmosphereVisibility. Nenhuma luz nova: brilho é sprite,
   cone aditivo ou material básico compartilhado. */
var atmosphereMatrixScratch=new THREE.Matrix4();
var atmosphereQuatScratch=new THREE.Quaternion();
var atmosphereEulerScratch=new THREE.Euler();
var atmospherePosScratch=new THREE.Vector3();
var atmosphereScaleScratch=new THREE.Vector3();
var menuLightSweep=null;
function ensureMenuLightSweep(){
  if(menuLightSweep)return menuLightSweep;
  menuLightSweep=new THREE.Sprite(new THREE.SpriteMaterial({
    map:glowTex,color:0x38e0ff,transparent:true,opacity:0,
    depthWrite:false,blending:THREE.AdditiveBlending}));
  menuLightSweep.scale.set(22,7,1);
  menuLightSweep.position.set(-24,5.6,-18);
  scene.add(menuLightSweep);
  return menuLightSweep;
}
function updateAtmosphere(dt,t){
  var layer=visual3Layers[currentMap];
  if(!layer)return;
  var q=atmosphereQualityFor(qualityLevel);
  var motion=reducedMotion?0.18:1;
  var profile=atmosphereProfileFor(currentMap,settings.colorblind);
  layer.clouds.forEach(function(cloud,idx){
    if(!cloud.visible)return;
    var drift=reducedMotion?0:Math.sin(t*0.025+cloud.userData.phase)*7;
    cloud.position.x=cloud.userData.baseX+drift;
    cloud.position.z=cloud.userData.baseZ+
      Math.cos(t*0.019+cloud.userData.phase)*4*motion;
    cloud.material.color.setHex(profile.cloud);
  });
  layer.fogLayers.forEach(function(fog){
    if(!fog.visible)return;
    fog.position.x=fog.userData.baseX+
      Math.sin(t*0.035+fog.userData.phase)*5*motion;
    fog.material.color.setHex(profile.fogLayer);
  });
  if(layer.moon)layer.moon.material.color.setHex(profile.moon);
  layer.vapor.forEach(function(spr,idx){
    if(!spr.visible)return;
    var seed=spr.userData.seed;
    var cycle=(t*(seed.industrial?0.055:0.11)*motion+seed.phase)%1;
    spr.position.y=seed.y+cycle*(seed.industrial?9:3.2);
    spr.position.x=seed.x+Math.sin(t*0.7+idx)*0.35*motion+
      cycle*1.4;
    var sc=(seed.industrial?7:3.6)*(0.65+cycle*0.9);
    spr.scale.set(sc,sc*0.58,1);
    spr.material.opacity=(seed.industrial?0.15:0.18)*
      Math.sin(cycle*Math.PI);
  });
  if(layer.drones&&layer.drones.visible&&q.drones>0){
    var posAttr=layer.droneLights.geometry.attributes.position;
    for(var di=0;di<q.drones;di++){
      var da=t*(0.055+di*0.017)*motion+di*2.15+currentMap;
      var dr=54+di*13;
      var dx=Math.cos(da)*dr,dz=Math.sin(da)*dr;
      var dy=24+di*5+Math.sin(t*0.7+di)*1.4*motion;
      atmosphereEulerScratch.set(0,-da,0);
      atmosphereQuatScratch.setFromEuler(atmosphereEulerScratch);
      atmospherePosScratch.set(dx,dy,dz);
      atmosphereScaleScratch.set(1,1,1);
      atmosphereMatrixScratch.compose(atmospherePosScratch,
        atmosphereQuatScratch,atmosphereScaleScratch);
      layer.drones.setMatrixAt(di,atmosphereMatrixScratch);
      posAttr.setXYZ(di,dx,dy-0.25,dz);
    }
    layer.drones.instanceMatrix.needsUpdate=true;
    posAttr.needsUpdate=true;
    layer.droneLights.material.color.setHex(profile.accent);
  }
  layer.fans.forEach(function(fan,idx){
    if(fan.visible)fan.rotation.z+=dt*(7+idx*1.7)*motion;
  });
  layer.sirens.forEach(function(siren){
    if(!siren.visible)return;
    siren.rotation.y+=dt*1.35*motion;
    siren.children.forEach(function(child){
      if(child.material&&child.material.color)
        child.material.color.setHex(profile.accent2);
    });
  });
  if(layer.cables&&layer.cables.visible){
    var arr=layer.cables.geometry.attributes.position.array;
    var vi=0;
    layer.cableBase.forEach(function(cable,ci){
      for(var seg=0;seg<12;seg++){
        [seg/12,(seg+1)/12].forEach(function(f){
          var sway=Math.sin(t*1.15+ci*2+f*4.2)*0.22*
            Math.sin(f*Math.PI)*motion;
          arr[vi++]=lerp(cable.ax,cable.bx,f)+sway;
          arr[vi++]=lerp(cable.ay,cable.by,f)-
            Math.sin(f*Math.PI)*cable.sag;
          arr[vi++]=lerp(cable.az,cable.bz,f)+sway*0.45;
        });
      }
    });
    layer.cables.geometry.attributes.position.needsUpdate=true;
    layer.cables.material.color.setHex(profile.accent);
  }
  if(layer.screen&&layer.screenMesh.visible){
    layer.screen.timer-=dt;
    if(layer.screen.timer<=0){
      layer.screen.timer=reducedMotion?4.5:2.6;
      layer.screen.index++;
      drawVisual3Screen(layer.screen);
    }
  }
  if(layer.ripples&&layer.ripples.visible){
    var rippleN=Math.min(q.ripples,layer.puddles.length);
    layer.ripples.count=rippleN;
    for(var ri=0;ri<rippleN;ri++){
      var pud=layer.puddles[ri];
      var phase=puddleRipplePhase(t,pud.seed);
      var radius=pud.r*(0.22+phase*0.78);
      atmosphereEulerScratch.set(-Math.PI/2,0,0);
      atmosphereQuatScratch.setFromEuler(atmosphereEulerScratch);
      atmospherePosScratch.set(pud.x,0.064,pud.z);
      atmosphereScaleScratch.set(radius,radius*pud.squash,1);
      atmosphereMatrixScratch.compose(atmospherePosScratch,
        atmosphereQuatScratch,atmosphereScaleScratch);
      layer.ripples.setMatrixAt(ri,atmosphereMatrixScratch);
    }
    layer.ripples.instanceMatrix.needsUpdate=true;
    layer.ripples.material.opacity=
      0.2+0.18*(typeof weather!=="undefined"?weather.rain:0.6);
  }
  if(layer.shimmer&&layer.shimmer.visible){
    for(var si=0;si<layer.puddles.length;si++){
      var sp=layer.puddles[si];
      var pulse=0.92+Math.sin(t*2.1+sp.seed*9)*0.08*motion;
      atmosphereEulerScratch.set(-Math.PI/2,0,sp.seed*3);
      atmosphereQuatScratch.setFromEuler(atmosphereEulerScratch);
      atmospherePosScratch.set(sp.x,0.06,sp.z);
      atmosphereScaleScratch.set(sp.r*2.15*pulse,
        sp.r*2.15*sp.squash*pulse,1);
      atmosphereMatrixScratch.compose(atmospherePosScratch,
        atmosphereQuatScratch,atmosphereScaleScratch);
      layer.shimmer.setMatrixAt(si,atmosphereMatrixScratch);
    }
    layer.shimmer.instanceMatrix.needsUpdate=true;
    layer.shimmer.material.color.setHex(profile.accent);
    layer.shimmer.material.opacity=0.18+
      Math.sin(t*1.7)*0.045*motion;
  }
}
/* Menu vivo (v1.4.5): luz varrendo a arena, letreiro já pisca no
   updateAmbient, poeira/névoa já derivam e a arma equipada com a
   skin atual aparece como prévia no canto. Não atrasa entrar:
   transitionTo/updateCameraAndGun reassumem pose e visibilidade
   no primeiro frame de jogo/loja. */
function updateMenuVisual(dt,t){
  var sweep=ensureMenuLightSweep();
  var profile=atmosphereProfileFor(0,settings.colorblind);
  if(mode!=="menu"){
    sweep.material.opacity=0;
    return;
  }
  var cycle=reducedMotion?0.5:(Math.sin(t*0.32)*0.5+0.5);
  sweep.position.x=lerp(-25,25,cycle);
  sweep.position.z=-17+Math.sin(t*0.21)*5*(reducedMotion?0:1);
  sweep.material.color.setHex(
    Math.floor(t/4)%2?profile.accent2:profile.accent);
  sweep.material.opacity=qualityLevel==="low"?0.1:0.2;
  if(typeof gunGroup!=="undefined"&&typeof weapons!=="undefined"){
    gunGroup.visible=true;
    weaponModels.forEach(function(model,idx){
      model.group.visible=idx===curWeapon;
    });
    var portrait=camera.aspect<1.05;
    gunGroup.position.set(portrait?0.34:0.52,
      portrait?-0.34:-0.4,-1.05);
    gunGroup.rotation.set(0.08,
      -0.55+Math.sin(t*0.45)*(reducedMotion?0:0.08),0.04);
    gunGroup.scale.setScalar(CONFIG.visual3.menu.previewScale*
      (portrait?0.82:1));
  }
  var label=document.getElementById("menuPreviewLabel");
  if(label&&typeof weapons!=="undefined"){
    var skin=CONFIG.skins.defs[settings.skinEquipped];
    var text="PRÉVIA · "+curW().name+" · SKIN "+
      (skin?skin.name:settings.skinEquipped);
    if(label.textContent!==text)label.textContent=text;
  }
}

/* ----- Item 23 do roadmap (v1.1.7): clima e hora dinâmicos -----
   Três ciclos visuais sobre os mapas existentes, sem tocar em
   gameplay: chuva da Rua Neon variando de intensidade, apagão
   breve com lanterna e amanhecer ao longo da partida. O passo
   (weatherStep) é puro e testável: recebe estado, dt e ambiente
   (jogando?, onda, tempo de partida, reduced-motion, rand
   injetável) e só muta o estado + flags de evento; quem anuncia
   no HUD e aplica nas luzes é o updateWeather/applyWeatherVisuals.
   Temporizadores só andam em "playing" (pausa/loja/menu congelam o
   clima junto do jogo); o amanhecer deriva de runTime/onda, então
   também congela fora da partida. Nenhuma luz nova além da
   lanterna fixa da seção 05: pool, pré-aquecimento, bloom e
   qualidade adaptativa seguem como estavam. */
function weatherSmooth(t){
  t=clamp(t,0,1);return t*t*(3-2*t);
}
function weatherDawnFactor(runTime,wave,cfg){
  var byTime=runTime/cfg.dawn.seconds;
  var byWave=(wave-1)/cfg.dawn.waves;
  return clamp(Math.max(byTime,byWave),0,1);
}
/* gotas desenhadas: fração do teto da qualidade, sempre em pares
   de vértices (LineSegments) e nunca acima do teto */
function weatherRainDrawCount(capVerts,intensity){
  var n=Math.floor(capVerts*clamp(intensity,0,1)/2)*2;
  return Math.max(0,n);
}
function weatherDefaultState(cfg){
  return{
    rain:cfg.rain.startIntensity,rainFrom:cfg.rain.startIntensity,
    rainTo:cfg.rain.startIntensity,rainT:1,
    rainTimer:cfg.rain.firstChangeSeconds,
    darkness:0,blackoutPhase:"idle",blackoutT:0,
    blackoutTimer:cfg.blackout.firstGapSeconds,
    dawn:0,dawnStage:0,
    events:{rain:0,blackout:0,dawn:0}
  };
}
function weatherStep(st,dt,env){
  var cfg=env.cfg;
  st.events.rain=0;st.events.blackout=0;st.events.dawn=0;
  st.dawn=weatherDawnFactor(env.runTime,env.wave,cfg);
  var stage=st.dawn>=1?3:(st.dawn>=cfg.dawn.stage2?2:
    (st.dawn>=cfg.dawn.stage1?1:0));
  if(stage>st.dawnStage){
    st.dawnStage=stage;
    if(env.playing)st.events.dawn=stage;
  }
  if(!env.playing||!(dt>0))return st;
  var slow=env.reducedMotion?1.8:1; /* transições mais lentas */
  /* chuva: passeia entre min/max com transição suave */
  if(st.rainT<1){
    st.rainT=Math.min(1,st.rainT+dt/(cfg.rain.transitionSeconds*slow));
    st.rain=lerp(st.rainFrom,st.rainTo,weatherSmooth(st.rainT));
  }else{
    st.rainTimer-=dt;
    if(st.rainTimer<=0){
      var target=lerp(cfg.rain.minIntensity,cfg.rain.maxIntensity,
        env.rand());
      st.rainFrom=st.rain;st.rainTo=target;st.rainT=0;
      st.rainTimer=lerp(cfg.rain.changeMinSeconds,
        cfg.rain.changeMaxSeconds,env.rand());
      if(Math.abs(target-st.rainFrom)>=cfg.rain.announceDelta)
        st.events.rain=target>st.rainFrom?1:-1;
    }
  }
  /* apagão: idle -> in (escurece) -> on -> out (volta) -> idle.
     Sem piscar: darkness é uma rampa suave de 0 a 1 e volta. */
  var fade=cfg.blackout.fadeSeconds*slow;
  if(st.blackoutPhase==="idle"){
    if(env.wave>=cfg.blackout.fromWave){
      st.blackoutTimer-=dt;
      if(st.blackoutTimer<=0){
        st.blackoutPhase="in";st.blackoutT=0;st.events.blackout=1;
      }
    }
  }else if(st.blackoutPhase==="in"){
    st.blackoutT+=dt/fade;
    st.darkness=weatherSmooth(st.blackoutT);
    if(st.blackoutT>=1){
      st.darkness=1;st.blackoutPhase="on";
      st.blackoutT=cfg.blackout.durationSeconds;
    }
  }else if(st.blackoutPhase==="on"){
    st.blackoutT-=dt;
    if(st.blackoutT<=0){st.blackoutPhase="out";st.blackoutT=0;}
  }else if(st.blackoutPhase==="out"){
    st.blackoutT+=dt/fade;
    st.darkness=1-weatherSmooth(st.blackoutT);
    if(st.blackoutT>=1){
      st.darkness=0;st.blackoutPhase="idle";
      st.blackoutTimer=lerp(cfg.blackout.minGapSeconds,
        cfg.blackout.maxGapSeconds,env.rand());
      st.events.blackout=-1;
    }
  }
  return st;
}
var weather=weatherDefaultState(CONFIG.weather);
var weatherEnv={playing:false,wave:0,runTime:0,reducedMotion:false,
  rand:Math.random,cfg:CONFIG.weather};
/* cores do amanhecer (pré-amanhecer azul-acinzentado: o neon
   continua mandando, só a luz do bairro muda). A base da noite
   é a assinatura do mapa atual (pacote visual 1, v1.4.3:
   CONFIG.visual.maps) — céu, fog, hemisfério de preenchimento
   e lua principal por mapa, misturados pro amanhecer igual. */
const WEATHER_COLORS={
  skyDawn:new THREE.Color(0x27334d),
  fogDawn:new THREE.Color(0x2c3a55),
  hemiSkyDawn:new THREE.Color(0xb9cfe8),
  hemiGroundDawn:new THREE.Color(0x2a2438),
  moonDawn:new THREE.Color(0xffd9a8)
};
/* cores-base pré-convertidas por mapa: applyWeatherVisuals roda
   todo frame e não aloca Color novo */
var MAP_VISUAL_COLORS=CONFIG.visual.maps.map(function(m){
  return{sky:new THREE.Color(m.sky),fog:new THREE.Color(m.fog),
    hemiSky:new THREE.Color(m.hemiSky),
    hemiGround:new THREE.Color(m.hemiGround),
    moon:new THREE.Color(m.moon)};
});
function applyWeatherVisuals(){
  if(!weather)return;
  var cfg=CONFIG.weather,dawn=weather.dawn,dark=weather.darkness;
  var def=mapVisualDef(currentMap);
  var base=MAP_VISUAL_COLORS[clamp(currentMap,0,
    MAP_VISUAL_COLORS.length-1)];
  var skyMul=lerp(1,0.55,dark);
  scene.background.copy(base.sky)
    .lerp(WEATHER_COLORS.skyDawn,dawn).multiplyScalar(skyMul);
  scene.fog.color.copy(base.fog)
    .lerp(WEATHER_COLORS.fogDawn,dawn).multiplyScalar(skyMul);
  scene.fog.density=lerp(def.fogDensity,cfg.dawn.fogDensity,dawn);
  hemiLight.color.copy(base.hemiSky)
    .lerp(WEATHER_COLORS.hemiSkyDawn,dawn);
  hemiLight.groundColor.copy(base.hemiGround)
    .lerp(WEATHER_COLORS.hemiGroundDawn,dawn);
  hemiLight.intensity=lerp(def.hemi,cfg.dawn.hemi,dawn)*
    lerp(1,cfg.blackout.hemiMul,dark);
  moon.color.copy(base.moon)
    .lerp(WEATHER_COLORS.moonDawn,dawn);
  moon.intensity=lerp(def.moonIntensity,cfg.dawn.moon,dawn)*
    lerp(1,cfg.blackout.moonMul,dark);
  /* pool de luzes do mapa: base (ou liveBase do slot animado) vezes
     o multiplicador do apagão; slot desligado no gráfico baixo
     continua desligado. Letreiros/emissivos não são tocados. */
  var lightMul=lerp(1,cfg.blackout.lightMul,dark);
  var low=typeof qualityLevel!=="undefined"&&qualityLevel==="low";
  for(var i=0;i<mapLightPool.length;i++){
    var L=mapLightPool[i];
    var base=L.userData.liveBase!=null?L.userData.liveBase
      :(L.userData.baseIntensity||0);
    L.intensity=(low&&i>=CONFIG.render.lights.lowActive)
      ?0:base*lightMul;
  }
  for(var gi=0;gi<cornerGlowSprites.length;gi++)
    cornerGlowSprites[gi].material.opacity=0.17*lerp(1,0.35,dark);
  /* lanterna só onde faz sentido mirar: jogando, loja e pausa
     (congelada junto da cena); menu/game over apagam */
  flashlight.intensity=(mode==="playing"||mode==="shop"||
    mode==="paused")?cfg.blackout.flashlightIntensity*dark:0;
}
function resetWeather(){
  weather=weatherDefaultState(CONFIG.weather);
  applyWeatherVisuals();
}
function updateWeather(dt){
  weatherEnv.playing=mode==="playing";
  weatherEnv.wave=wave;weatherEnv.runTime=runTime;
  weatherEnv.reducedMotion=reducedMotion;
  weatherStep(weather,dt,weatherEnv);
  applyWeatherVisuals();
  if(mode!=="playing")return;
  var ev=weather.events;
  if(ev.blackout===1){
    feed("⚡ <b>APAGÃO!</b> Lanterna ligada — segura aí, técnico");
    AudioSys.coreAlarm(protectPos[currentMap]);
  }else if(ev.blackout===-1){
    feed("💡 <b>Energia de volta</b>");
  }
  if(ev.dawn===1)feed("🌅 O céu está <b>clareando</b> lá fora…");
  else if(ev.dawn===2)
    feed("🌅 <b>Amanhecer</b> chegando: a luz do bairro mudou");
  else if(ev.dawn===3)feed("☀️ <b>Amanheceu</b> no bairro neon");
  if(ev.rain!==0&&(currentMap===1||currentMap===2))
    feed(ev.rain>0
      ?"🌧 A chuva <b>apertou</b> "+(currentMap===2?"no telhado":"na Rua Neon")
      :"🌦 A chuva <b>aliviou</b> "+(currentMap===2?"no telhado":"na Rua Neon"));
}

