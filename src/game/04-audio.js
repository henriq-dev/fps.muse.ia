/* ============ 04 · ÁUDIO (tudo sintetizado) ============ */
var AudioSys={
  ctx:null,master:null,musicGain:null,muted:false,noiseBuf:null,musicTimer:null,musicStep:0,nextNote:0,
  lastEvents:{},voices:[],voiceSeq:0,
  /* v1.3.1 (item 48): volumes salvos, intensidade corrente/alvo
     da trilha e última mixagem espacial (diagnóstico/teste) */
  generalVolume:1,musicVolume:1,
  musicIntensity:CONFIG.audio.music.calm,
  musicTarget:CONFIG.audio.music.calm,
  lastSpatial:null,spatialCount:0,
  /* Item 4 do checklist (v1.0.8) — controle de vozes:
     cada oscilador/fonte de ruído vira uma "voz" registrada com
     prioridade; ao passar do teto, voz baixa excedente não começa,
     normal/alta roubam a voz mais antiga de prioridade menor e a
     alta sempre entra (mesmo acima do teto, se só houver altas).
     onended desconecta fonte, ganho, filtro e o panner (com
     contagem de referências, pois um panner pode servir 2 tons). */
  claimVoice:function(prio){
    if(this.voices.length<CONFIG.audio.maxVoices)return true;
    if(prio<=0)return false;
    var victim=null;
    for(var i=0;i<this.voices.length;i++){
      var v=this.voices[i];
      if(v.prio<prio&&(!victim||v.seq<victim.seq))victim=v;
    }
    if(victim)this.killVoice(victim);
    else if(prio<2)return false;
    return true;
  },
  registerVoice:function(src,nodes,prio,dest){
    var self=this;
    var voice={src:src,nodes:nodes,prio:prio,seq:++this.voiceSeq,
      dest:dest||null,released:false};
    if(dest&&dest!==this.master&&dest!==this.musicGain)
      dest.__bhRefs=(dest.__bhRefs||0)+1;
    this.voices.push(voice);
    src.onended=function(){self.releaseVoice(voice);};
    return voice;
  },
  releaseVoice:function(voice){
    if(voice.released)return;voice.released=true;
    var i=this.voices.indexOf(voice);
    if(i>=0)this.voices.splice(i,1);
    voice.nodes.forEach(function(n){try{n.disconnect();}catch(e){}});
    var d=voice.dest;
    if(d&&d!==this.master&&d!==this.musicGain){
      d.__bhRefs=(d.__bhRefs||1)-1;
      if(d.__bhRefs<=0)this.discardDest(d);
    }
  },
  killVoice:function(voice){
    try{voice.src.stop();}catch(e){}
    this.releaseVoice(voice); /* o onended seguinte vira no-op */
  },
  /* pausa do áudio: suspender congela o relógio do contexto, então
     nada toca na pausa/aba oculta e nada "atrasado" dispara na
     volta; o reset do nextNote cobre o agendador que ficou para
     trás (timer estrangulado em segundo plano) sem rajada. */
  suspendAudio:function(){
    if(this.ctx&&this.ctx.state==="running"){
      var p=this.ctx.suspend();if(p&&p.catch)p.catch(function(){});
    }
  },
  resumeAudio:function(){
    if(!this.ctx||this.ctx.state!=="suspended"||document.hidden)return;
    var floor=this.ctx.currentTime+CONFIG.audio.musicResumeDelaySeconds;
    if(this.nextNote<floor)this.nextNote=floor;
    var p=this.ctx.resume();if(p&&p.catch)p.catch(function(){});
  },
  allowEvent:function(name,ms){
    var now=performance.now(),last=this.lastEvents[name]||-Infinity;
    if(now-last<ms)return false;this.lastEvents[name]=now;return true;
  },
  init:function(){
    if(this.ctx){
      /* clique nas configurações durante a pausa não retoma o som:
         quem retoma é resumeGame/startGame/toMenu/aba visível */
      if(typeof mode==="undefined"||mode!=="paused")this.resumeAudio();
      return;
    }
    var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    this.ctx=new AC();
    this.master=this.ctx.createGain();
    this.master.gain.value=this.muted?0:0.85*this.generalVolume;
    var comp=this.ctx.createDynamicsCompressor();
    this.master.connect(comp);comp.connect(this.ctx.destination);
    this.musicGain=this.ctx.createGain();
    this.musicGain.gain.value=CONFIG.audio.music.baseGain*
      this.musicVolume;
    this.musicGain.connect(this.master);
    var len=this.ctx.sampleRate*1.2,buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),d=buf.getChannelData(0);
    for(var i=0;i<len;i++)d[i]=Math.random()*2-1;
    this.noiseBuf=buf;
    this.startMusic();
    if((typeof mode!=="undefined"&&mode==="paused")||document.hidden)
      this.suspendAudio();
  },
  setMuted:function(m){
    this.muted=!!m;
    if(this.master)this.master.gain.value=
      this.muted?0:0.85*this.generalVolume;
  },
  /* volume geral/trilha (v1.3.1): multiplicadores salvos sobre
     os ganhos históricos; rampa curta evita clique ao arrastar
     o slider, inclusive com o contexto suspenso na pausa */
  setVolumes:function(general,music){
    this.generalVolume=sanitizeVolume(general,
      CONFIG.audio.volumeDefault);
    this.musicVolume=sanitizeVolume(music,
      CONFIG.audio.musicVolumeDefault);
    if(!this.ctx)return;
    var t=this.ctx.currentTime;
    if(this.master){
      var gv=this.muted?0:0.85*this.generalVolume;
      if(this.master.gain.setTargetAtTime)
        this.master.gain.setTargetAtTime(gv,t,0.03);
      else this.master.gain.value=gv;
    }
    if(this.musicGain){
      var mv=CONFIG.audio.music.baseGain*this.musicVolume;
      if(this.musicGain.gain.setTargetAtTime)
        this.musicGain.gain.setTargetAtTime(mv,t,0.03);
      else this.musicGain.gain.value=mv;
    }
  },
  /* cadeia espacial ganho -> StereoPanner -> master. A cadeia
     inteira viaja em __bhNodes e só desconecta quando a última
     voz que a usa termina; se o teto recusar todas as vozes,
     withDest descarta na hora (nada fica ligado vazando). */
  discardDest:function(dest){
    if(!dest||dest===this.master||dest===this.musicGain)return;
    var nodes=dest.__bhNodes||[dest];
    nodes.forEach(function(n){try{n.disconnect();}catch(e){}});
  },
  destChain:function(pan,gain){
    if(!this.ctx)return this.master;
    var p=clamp(isFinite(+pan)?+pan:0,-1,1);
    var g=clamp(isFinite(+gain)?+gain:1,0,1.5);
    if(Math.abs(p)<0.001&&Math.abs(g-1)<0.001)return this.master;
    var gainNode=this.ctx.createGain();
    gainNode.gain.value=g;
    if(this.ctx.createStereoPanner){
      var panner=this.ctx.createStereoPanner();
      panner.pan.value=p;
      gainNode.connect(panner);panner.connect(this.master);
      gainNode.__bhNodes=[gainNode,panner];
    }else{
      gainNode.connect(this.master);
      gainNode.__bhNodes=[gainNode];
    }
    gainNode.__bhRefs=0;
    return gainNode;
  },
  panDest:function(pan,gain){return this.destChain(pan,gain);},
  spatialDest:function(pos,gainMul){
    if(!this.ctx||!pos||typeof player==="undefined"||!player)
      return this.master;
    var mix=spatialAudioMix(pos,player.pos,player.yaw);
    this.lastSpatial=mix;this.spatialCount++;
    return this.destChain(mix.pan,
      mix.gain*(isFinite(+gainMul)?+gainMul:1));
  },
  withDest:function(dest,fn){
    try{return fn(dest);}
    finally{
      if(dest&&dest!==this.master&&dest!==this.musicGain&&
         !(dest.__bhRefs>0))this.discardDest(dest);
    }
  },
  withSpatial:function(pos,fn,gainMul){
    return this.withDest(this.spatialDest(pos,gainMul),fn);
  },
  /* contexto da trilha lido do estado real; na pausa quem chama
     nem atualiza (animate pula), então a intensidade congela */
  updateMusicIntensity:function(dt){
    var boss=false;
    if(typeof enemies!=="undefined"){
      for(var i=0;i<enemies.length;i++)
        if(enemies[i].boss&&enemies[i].state!=="dying"){
          boss=true;break;
        }
    }
    var ctx={mode:(typeof mode!=="undefined"?mode:"menu"),
      enemies:(typeof enemies!=="undefined"?enemies.length:0),
      queue:(typeof spawnQueue!=="undefined"?spawnQueue.length:0),
      boss:boss,
      hp:(typeof player!=="undefined"?player.hp:100),
      maxHp:(typeof player!=="undefined"?player.maxHp:100),
      intermission:(typeof intermission!=="undefined"&&
        intermission>0)};
    this.musicTarget=musicIntensityFor(ctx,this.musicIntensity);
    this.musicIntensity=approachMusicIntensity(
      this.musicIntensity,this.musicTarget,dt,
      CONFIG.audio.music.transitionSeconds);
    return this.musicIntensity;
  },
  tone:function(freq,dur,type,vol,slideTo,when,dest,prio){
    if(!this.ctx)return false;
    if(prio===undefined)prio=(dest&&dest===this.musicGain)?0:1;
    if(!this.claimVoice(prio))return false;
    var t=when||this.ctx.currentTime;
    var o=this.ctx.createOscillator(),g=this.ctx.createGain();
    o.type=type||"square";o.frequency.setValueAtTime(freq,t);
    if(slideTo)o.frequency.exponentialRampToValueAtTime(Math.max(20,slideTo),t+dur);
    g.gain.setValueAtTime(vol||0.15,t);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g);g.connect(dest||this.master);
    this.registerVoice(o,[o,g],prio,dest||this.master);
    o.start(t);o.stop(t+dur+0.02);
    return true;
  },
  noise:function(dur,filterFreq,vol,type,when,prio,dest){
    if(!this.ctx)return false;
    if(prio===undefined)prio=1;
    if(!this.claimVoice(prio))return false;
    var t=when||this.ctx.currentTime;
    var src=this.ctx.createBufferSource();src.buffer=this.noiseBuf;src.loop=true;
    var f=this.ctx.createBiquadFilter();f.type=type||"lowpass";f.frequency.value=filterFreq;
    var g=this.ctx.createGain();g.gain.setValueAtTime(vol,t);
    g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    src.connect(f);f.connect(g);g.connect(dest||this.master);
    this.registerVoice(src,[src,f,g],prio,dest||this.master);
    src.start(t);src.stop(t+dur+0.02);
    return true;
  },
  /* tom do tiro (v1.2.3, item 32): um sorteio por disparo escala
     todas as frequências do som (±3%) — metralhadora não soa
     idêntica tiro a tiro e o número de vozes não muda */
  shotPitch:function(){return shotPitchFactor(Math.random());},
  shoot:function(){var p=this.shotPitch();
    this.noise(0.09,5200*p,0.20,"bandpass",null,2);
    this.tone(880*p,0.11,"sawtooth",0.10,140*p,null,null,2);
    this.tone(150*p,0.07,"square",0.12,60*p,null,null,2);},
  shotgun:function(){var p=this.shotPitch();
    this.noise(0.34,1500*p,0.5,"lowpass",null,2);
    this.tone(110*p,0.3,"sine",0.5,38*p,null,null,2);
    this.noise(0.12,6000*p,0.18,"highpass",null,2);},
  dryFire:function(){this.tone(1400,0.04,"square",0.06,900);},
  reload:function(){var t=this.ctx?this.ctx.currentTime:0;
    this.noise(0.05,2600,0.14,"bandpass",t);this.tone(320,0.05,"square",0.07,180,t);
    this.noise(0.05,1900,0.16,"bandpass",t+0.32);this.tone(240,0.05,"square",0.08,140,t+0.32);
    this.noise(0.06,3200,0.2,"bandpass",t+0.68);this.tone(520,0.06,"square",0.09,300,t+0.68);},
  swap:function(){this.noise(0.08,2200,0.12,"bandpass");this.tone(420,0.08,"square",0.06,240);},
  hit:function(head){
    /* headshot tem tick próprio, mais agudo e em duas notas, pra
       não se confundir com o acerto comum nem ser engolido por ele */
    if(head){
      if(!this.allowEvent("hitHead",60))return;
      var t=this.ctx?this.ctx.currentTime:0;
      this.tone(2400,0.05,"square",0.09,1900,t,null,2);
      this.tone(3200,0.07,"sine",0.1,2600,t+0.035,null,2);
      return;
    }
    if(!this.allowEvent("hit",35))return;
    this.tone(1250,0.05,"square",0.07,900);
  },
  kill:function(pos){var self=this;
    this.withSpatial(pos,function(d){
      self.tone(720,0.22,"sawtooth",0.13,90,null,d);
      self.noise(0.22,2400,0.16,"lowpass",null,1,d);});},
  /* vírus se dividindo (v1.1.3): dois blips subindo, um por filho */
  virusSplit:function(pos){var self=this;
    var t=this.ctx?this.ctx.currentTime:0;
    this.withSpatial(pos,function(d){
      self.tone(340,0.16,"square",0.10,760,t,d);
      self.tone(520,0.18,"square",0.10,1080,t+0.09,d);
      self.noise(0.18,1800,0.12,"bandpass",t,1,d);});},
  /* inimigos novos (v1.2.8): bip de mira do atirador, tiro dele,
     shimmer da camuflagem e bip do pavio do explosivo (acelera
     conforme o pavio encurta; teto global pra vários explosivos
     não virarem coral) */
  sniperAim:function(pos){
    if(!this.allowEvent("sniperAim",180))return;
    var self=this;
    this.withSpatial(pos,function(d){
      self.tone(1760,0.09,"square",0.06,2210,null,d,0);});},
  enemySniperShot:function(pos){
    if(!this.allowEvent("enemySniperShot",70))return;
    var self=this;
    this.withSpatial(pos,function(d){
      self.noise(0.16,2600,0.16,"bandpass",null,0,d);
      self.tone(880,0.18,"sawtooth",0.09,220,null,d,0);});},
  ghostCloak:function(reveal,pos){
    if(!this.allowEvent("ghostCloak",220))return;
    var self=this;
    this.withSpatial(pos,function(d){
      self.tone(reveal?620:1240,0.22,"sine",0.07,
        reveal?1240:520,null,d,0);
      self.noise(0.18,3200,0.05,"bandpass",null,0,d);});},
  bomberBeep:function(final,pos){
    if(!this.allowEvent("bomberBeep",final?40:85))return;
    var self=this;
    this.withSpatial(pos,function(d){
      self.tone(final?2093:1568,0.055,"square",
        final?0.12:0.09,null,null,d,1);});},
  waveEvent:function(){var t=this.ctx?this.ctx.currentTime:0;
    this.tone(523,0.22,"sawtooth",0.1,null,t);
    this.tone(784,0.3,"sawtooth",0.1,null,t+0.14);
    this.tone(1046,0.42,"sawtooth",0.09,null,t+0.3);},
  explosion:function(pos){
    if(!this.allowEvent("explosion",
      CONFIG.audio.explosionCooldownMs))return;
    var self=this;
    this.withSpatial(pos,function(d){
      self.noise(0.5,900,0.42,"lowpass",null,1,d);
      self.tone(90,0.45,"sine",0.42,32,null,d);});},
  hurt:function(){this.tone(210,0.16,"sawtooth",0.2,90,null,null,2);this.noise(0.14,1100,0.16,"lowpass",null,2);},
  pickup:function(pos){var self=this;
    var t=this.ctx?this.ctx.currentTime:0;
    this.withSpatial(pos,function(d){
      self.tone(660,0.1,"sine",0.14,null,t,d);
      self.tone(880,0.12,"sine",0.14,null,t+0.08,d);
      self.tone(1320,0.18,"sine",0.13,null,t+0.16,d);});},
  coffee:function(pos){var self=this;
    var t=this.ctx?this.ctx.currentTime:0;
    this.withSpatial(pos,function(d){
      self.tone(523,0.1,"triangle",0.16,null,t,d);
      self.tone(784,0.1,"triangle",0.16,null,t+0.07,d);
      self.tone(1046,0.22,"triangle",0.16,null,t+0.14,d);});},
  jump:function(){this.noise(0.12,900,0.05,"bandpass");},
  /* pulo duplo (v1.1.0): sopro mais agudo + nota subindo, distinto
     do pulo comum pra confirmar o segundo impulso no ar */
  doubleJump:function(){this.noise(0.14,1500,0.06,"bandpass");
    this.tone(520,0.16,"triangle",0.08,880);},
  /* dash (v1.1.0): whoosh curto com nota subindo, prioridade normal */
  dash:function(){this.noise(0.18,1100,0.14,"bandpass");
    this.tone(300,0.18,"triangle",0.09,720);},
  /* corpo a corpo (v1.1.1): whoosh do golpe e clang metálico do
     acerto, prioridade alta pra confirmar o contato */
  meleeSwing:function(){this.noise(0.14,1800,0.12,"bandpass");
    this.tone(900,0.12,"sine",0.05,320);},
  meleeHit:function(){var t=this.ctx?this.ctx.currentTime:0;
    this.noise(0.1,2600,0.2,"bandpass",t,2);
    this.tone(1900,0.16,"square",0.09,1250,t,null,2);
    this.tone(2750,0.1,"sine",0.07,2100,t+0.02,null,2);},
  land:function(){this.noise(0.1,500,0.1,"lowpass");},
  waveHorn:function(){var t=this.ctx?this.ctx.currentTime:0;
    this.tone(196,0.5,"sawtooth",0.12,null,t);this.tone(294,0.5,"sawtooth",0.1,null,t);
    this.tone(392,0.7,"sawtooth",0.12,null,t+0.18);},
  enemyShoot:function(pos){
    if(!this.allowEvent("enemyShoot",45))return;
    var self=this;
    this.withSpatial(pos,function(d){
      self.tone(1150,0.16,"sawtooth",0.05,320,null,d,0);});
  },
  pistol:function(){var p=this.shotPitch();
    this.noise(0.07,3400*p,0.22,"bandpass",null,2);
    this.tone(620*p,0.08,"square",0.1,160*p,null,null,2);},
  smg:function(){var p=this.shotPitch();
    this.noise(0.05,6200*p,0.13,"bandpass",null,2);
    this.tone(1050*p,0.06,"sawtooth",0.06,260*p,null,null,2);},
  sniper:function(){var p=this.shotPitch();
    this.noise(0.4,1100*p,0.55,"lowpass",null,2);
    this.tone(95*p,0.42,"sine",0.55,34*p,null,null,2);
    this.noise(0.16,7200*p,0.2,"highpass",null,2);
    this.tone(1500*p,0.2,"sawtooth",0.05,300*p,null,null,2);},
  launcher:function(){var p=this.shotPitch();
    this.noise(0.3,700*p,0.4,"lowpass",null,2);
    this.tone(180*p,0.32,"sine",0.4,55*p,null,null,2);
    this.tone(520*p,0.18,"triangle",0.12,980*p,null,null,2);},
  weaponShoot:function(kind){
    if(kind==="shotgun")this.shotgun();
    else if(kind==="pistol")this.pistol();
    else if(kind==="smg")this.smg();
    else if(kind==="sniper")this.sniper();
    else if(kind==="launcher")this.launcher();
    else this.shoot();
  },
  reloadKind:function(kind){
    if(kind==="shotgun"){var t=this.ctx?this.ctx.currentTime:0;
      for(var i=0;i<3;i++){this.noise(0.06,1800,0.18,"bandpass",t+i*0.3);
        this.tone(300,0.06,"square",0.09,170,t+i*0.3);}
      this.noise(0.09,2600,0.24,"bandpass",t+1.0);}
    else if(kind==="sniper"){var t2=this.ctx?this.ctx.currentTime:0;
      this.noise(0.08,2400,0.2,"bandpass",t2);this.tone(220,0.09,"square",0.1,120,t2);
      this.noise(0.08,2000,0.2,"bandpass",t2+0.55);
      this.noise(0.1,3400,0.26,"bandpass",t2+1.15);this.tone(640,0.08,"square",0.1,340,t2+1.15);}
    else if(kind==="launcher"){var t3=this.ctx?this.ctx.currentTime:0;
      this.tone(392,0.14,"triangle",0.16,null,t3);this.tone(587,0.16,"triangle",0.16,null,t3+0.22);
      this.noise(0.12,900,0.2,"lowpass",t3+0.45);}
    else this.reload();
  },
  grenadeThrow:function(){this.noise(0.16,1200,0.1,"bandpass");this.tone(340,0.14,"sine",0.07,620);},
  grenadeBeep:function(pos){
    if(!this.allowEvent("grenadeBeep",90))return;
    var self=this;
    this.withSpatial(pos,function(d){
      self.tone(1560,0.05,"square",0.08,null,null,d,0);});
  },
  slowmo:function(){var t=this.ctx?this.ctx.currentTime:0;
    this.tone(1240,0.65,"sine",0.18,180,t);this.tone(620,0.65,"triangle",0.14,95,t);
    this.noise(0.5,2600,0.08,"bandpass",t);},
  slowmoEnd:function(){this.tone(220,0.35,"sine",0.13,980);},
  bossRoar:function(pos){var self=this;
    var t=this.ctx?this.ctx.currentTime:0;
    this.withSpatial(pos,function(d){
      self.tone(82,1.1,"sawtooth",0.34,46,t,d);
      self.tone(123,1.0,"square",0.2,61,t+0.08,d);
      self.noise(0.9,520,0.3,"lowpass",t,1,d);
      self.tone(880,0.5,"sawtooth",0.08,220,t+0.15,d);},1.25);},
  bossHit:function(pos){var self=this;
    this.withSpatial(pos,function(d){
      self.tone(140,0.2,"sawtooth",0.22,70,null,d);
      self.noise(0.18,800,0.2,"lowpass",null,1,d);});},
  shopBuy:function(){var t=this.ctx?this.ctx.currentTime:0;
    this.tone(784,0.1,"triangle",0.16,null,t,null,2);this.tone(1046,0.12,"triangle",0.16,null,t+0.08,null,2);
    this.tone(1568,0.2,"triangle",0.14,null,t+0.16,null,2);},
  shopDeny:function(){this.tone(196,0.18,"square",0.12,147);},
  missionDone:function(){var t=this.ctx?this.ctx.currentTime:0;
    var n=[523,659,784,1046];for(var i=0;i<n.length;i++)this.tone(n[i],0.22,"triangle",0.16,null,t+i*0.12);},
  glassBreak:function(pos){var self=this;
    var t=this.ctx?this.ctx.currentTime:0;
    this.withSpatial(pos,function(d){
      self.noise(0.28,6800,0.3,"highpass",null,1,d);
      for(var i=0;i<4;i++)
        self.tone(rand(2100,3400),0.09,"sine",0.07,
          rand(1200,1800),t+i*0.045,d);});},
  step:function(run,street){
    if(!this.allowEvent("step",75))return;
    this.noise(run?0.09:0.07,street?620:980,run?0.075:0.05,"lowpass",null,0);
    if(street)this.noise(0.05,3200,0.025,"highpass",null,0);},
  enemyNear:function(posOrPan,vol){
    var self=this;
    var t=this.ctx?this.ctx.currentTime:0;
    var play=function(d,baseVol){
      self.tone(1180,0.09,"square",baseVol,840,null,d,0);
      self.tone(1180,0.09,"square",baseVol*0.8,840,t+0.13,d,0);
    };
    if(posOrPan&&typeof posOrPan==="object")
      this.withSpatial(posOrPan,function(d){play(d,0.12);});
    else this.withDest(this.panDest(posOrPan),
      function(d){play(d,vol||0.05);});
  },
  hurtPan:function(pan){
    var self=this;
    this.withDest(this.panDest(pan),function(d){
      self.tone(210,0.16,"sawtooth",0.2,90,null,d,2);
      self.tone(990,0.1,"square",0.09,660,null,d,2);});
  },
  coreAlarm:function(pos){var self=this;
    var t=this.ctx?this.ctx.currentTime:0;
    this.withSpatial(pos,function(d){
      self.tone(740,0.14,"square",0.1,null,t,d);
      self.tone(740,0.14,"square",0.1,null,t+0.2,d);});},
  elevator:function(){var t=this.ctx?this.ctx.currentTime:0;
    this.tone(659,0.16,"sine",0.14,null,t);this.tone(988,0.24,"sine",0.14,null,t+0.16);
    this.noise(0.7,420,0.07,"lowpass",t);},
  door:function(pos){var self=this;
    this.withSpatial(pos,function(d){
      self.noise(0.35,900,0.09,"bandpass",null,1,d);
      self.tone(180,0.3,"sine",0.06,120,null,d);});},
  piece:function(pos){var self=this;
    var t=this.ctx?this.ctx.currentTime:0;
    this.withSpatial(pos,function(d){
      self.tone(1046,0.09,"square",0.1,null,t,d);
      self.tone(1568,0.16,"square",0.1,null,t+0.07,d);});},
  gameOver:function(){var t=this.ctx?this.ctx.currentTime:0;
    var notes=[392,330,262,196];for(var i=0;i<notes.length;i++)
      this.tone(notes[i],0.42,"triangle",0.18,null,t+i*0.34);},
  startMusic:function(){
    if(this.musicTimer||!this.ctx)return;
    var self=this;this.nextNote=this.ctx.currentTime+0.1;this.musicStep=0;
    var bassRoots=[55,55,43.65,49]; /* Lá, Lá, Fá, Sol */
    var arpNotes=[220,261.63,329.63,440,329.63,261.63];
    this.musicTimer=setInterval(function(){
      if(!self.ctx||self.ctx.state!=="running")return;
      /* ficou para trás (aba oculta/timer estrangulado): descarta as
         notas atrasadas em vez de disparar todas de uma vez */
      if(self.nextNote<self.ctx.currentTime)
        self.nextNote=self.ctx.currentTime+CONFIG.audio.musicResumeDelaySeconds;
      while(self.nextNote<self.ctx.currentTime+CONFIG.audio.musicLookaheadSeconds){
        var layer=musicLayerState(self.musicIntensity);
        var s=self.musicStep,bar=Math.floor(s/16)%4,beat=s%16,t=self.nextNote;
        if(beat%2===0)
          self.tone(bassRoots[bar]*(beat%8===6?2:1),0.21,
            "sawtooth",0.11*layer.bass,null,t,self.musicGain);
        /* menu calmo: arp esparso; combate: arp contínuo */
        if(beat%4===2&&(layer.intensity>=0.28||beat===2))
          self.tone(arpNotes[(s>>1)%arpNotes.length]*
            (bar===3?0.89:1)*(layer.intensity>=0.82?0.94:1),
            0.16,"square",0.028*layer.arp,null,t,self.musicGain);
        if(layer.kick&&beat%4===0)
          self.tone(120,0.14,"sine",0.30,42,t,self.musicGain);
        if(layer.snare&&(beat===4||beat===12))
          self.noise(0.12,1900,0.075,"bandpass",t,0,self.musicGain);
        if(layer.hat&&beat%2===1)
          self.noise(0.04,7500,0.02,"highpass",t,0,self.musicGain);
        if(layer.heartbeat&&(beat===0||beat===8))
          self.tone(58,0.18,"sine",0.2,44,t,self.musicGain);
        if(beat===0){
          var chord=bar===2?[174.61,220,261.63]:(bar===3?[196,246.94,293.66]:[220,261.63,329.63]);
          for(var ci=0;ci<chord.length;ci++)
            self.tone(chord[ci],1.9,"triangle",
              0.022*layer.chord,null,t,self.musicGain);
        }
        /* andamento acompanha a intensidade sem salto: o passo
           encurta aos poucos conforme a trilha esquenta */
        self.nextNote+=CONFIG.audio.musicStepSeconds*layer.stepMul;
        self.musicStep++;
      }
    },90);
  }
};

