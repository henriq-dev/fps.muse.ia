/* ============ 15 · TIRO E ARMAS — LÓGICA ============ */
var hitmarkerTimer=null;
/* números de dano flutuantes: pool de divs reaproveitados, com teto
   por qualidade. Acertos no mesmo inimigo dentro da janela curta
   somam no mesmo número (escopeta e tiro automático não viram chuva
   de algarismos); passado o teto de agregação, nasce número novo. */
var dmgNumPool=[],dmgNumTemp=new THREE.Vector3(),dmgNumFwd=new THREE.Vector3();
function spawnDamageNumber(point,amount,head,kill,enemy){
  if(!point||!(amount>0))return;
  var now=performance.now(),i,n;
  for(i=0;i<dmgNumPool.length;i++){
    n=dmgNumPool[i];
    if(n.active&&enemy&&n.enemy===enemy&&!n.kill&&
       now-n.lastAt<=CONFIG.feedback.dmgNumAggMs&&
       now-n.bornAt<=CONFIG.feedback.dmgNumAggMaxMs){
      n.amount+=amount;n.lastAt=now;
      if(head)n.head=true;
      if(kill)n.kill=true;
      n.t=Math.min(n.t,0.12);
      n.el.textContent=Math.max(1,Math.round(n.amount));
      n.el.className="dmgNum"+(n.kill?" kill":(n.head?" head":""));
      return;
    }
  }
  /* projeta o ponto atingido pra tela; atrás da câmera não mostra */
  dmgNumTemp.copy(point).sub(camera.position);
  camera.getWorldDirection(dmgNumFwd);
  if(dmgNumTemp.dot(dmgNumFwd)<=0.5)return;
  dmgNumTemp.copy(point).project(camera);
  var x=clamp((dmgNumTemp.x*0.5+0.5)*window.innerWidth,36,window.innerWidth-36);
  var y=clamp((-dmgNumTemp.y*0.5+0.5)*window.innerHeight,30,window.innerHeight-30);
  var cap=CONFIG.feedback.dmgNumMax[qualityLevel]||10,active=0,slot=null,oldest=null;
  for(i=0;i<dmgNumPool.length;i++){
    n=dmgNumPool[i];
    if(!n.active){if(!slot)slot=n;}
    else{active++;if(!oldest||n.lastAt<oldest.lastAt)oldest=n;}
  }
  if(active>=cap)slot=oldest;
  if(!slot){
    if(dmgNumPool.length>=14)slot=oldest;
    else{
      var el=document.createElement("div");
      el.className="dmgNum";$("dmgNums").appendChild(el);
      slot={el:el,active:false,t:0,life:1,x:0,y:0,amount:0,
        head:false,kill:false,enemy:null,bornAt:0,lastAt:0};
      dmgNumPool.push(slot);
    }
  }
  if(!slot)return;
  slot.active=true;slot.t=0;
  slot.life=CONFIG.feedback.dmgNumLife*(kill?1.35:(head?1.15:1));
  slot.x=x;slot.y=y;slot.amount=amount;slot.head=!!head;slot.kill=!!kill;
  slot.enemy=enemy||null;slot.bornAt=now;slot.lastAt=now;
  slot.el.textContent=Math.max(1,Math.round(amount));
  slot.el.className="dmgNum"+(kill?" kill":(head?" head":""));
  slot.el.style.opacity="1";
  slot.el.style.transform="translate("+x+"px,"+y+"px) translate(-50%,-50%)";
}
function updateDamageNumbers(dt){
  if(dt<=0)return;
  for(var i=0;i<dmgNumPool.length;i++){
    var n=dmgNumPool[i];
    if(!n.active)continue;
    n.t+=dt;
    var p=n.t/n.life;
    if(p>=1){n.active=false;n.enemy=null;n.el.style.opacity="0";continue;}
    var rise=reducedMotion?0:CONFIG.feedback.dmgNumRise*p;
    var pop=(n.head||n.kill)?1+0.3*Math.max(0,1-n.t*7):1;
    n.el.style.opacity=p<0.6?"1":String(1-(p-0.6)/0.4);
    n.el.style.transform="translate("+n.x+"px,"+(n.y-rise)+"px) "+
      "translate(-50%,-50%) scale("+pop.toFixed(3)+")";
  }
}
function showHitmarker(head,kill){
  var hm=$("hitmarker");
  hm.className=kill?"kill":(head?"head":"");
  hm.style.opacity="1";
  if(hitmarkerTimer)clearTimeout(hitmarkerTimer);
  hitmarkerTimer=setTimeout(function(){hm.style.opacity="0";},kill?240:130);
}
/* cápsulas ejetadas (pool reutilizável; v1.3.0 instanciadas:
   1 draw pras 40, cor por instância — latão ou cartucho) */
var casingPool=[],casingCursor=0;
const CASING_MAX=40;
var casingMesh=new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.016,0.016,0.055,8),
  new THREE.MeshStandardMaterial({color:0xffffff,
    roughness:0.35,metalness:0.9}),CASING_MAX);
casingMesh.frustumCulled=false;
casingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(casingMesh);
var casingColorScratch=new THREE.Color();
for(var cii=0;cii<CASING_MAX;cii++){
  casingPool.push({pos:new THREE.Vector3(0,-50,0),
    euler:new THREE.Euler(),vel:new THREE.Vector3(),
    rot:new THREE.Vector3(),life:0,scale:1});
  casingMesh.setColorAt(cii,casingColorScratch.setHex(0xd4af37));
}
if(casingMesh.instanceColor)
  casingMesh.instanceColor.needsUpdate=true;
var casingMatrixScratch=new THREE.Matrix4();
var casingQuatScratch=new THREE.Quaternion();
var casingScaleScratch=new THREE.Vector3();
function syncCasingInstances(){
  for(var i=0;i<casingPool.length;i++){
    var c=casingPool[i];
    if(c.life>0){
      casingQuatScratch.setFromEuler(c.euler);
      casingScaleScratch.setScalar(c.scale);
      casingMatrixScratch.compose(c.pos,casingQuatScratch,
        casingScaleScratch);
    }else{
      casingMatrixScratch.makeScale(0,0,0);
    }
    casingMesh.setMatrixAt(i,casingMatrixScratch);
  }
  casingMesh.instanceMatrix.needsUpdate=true;
}
syncCasingInstances();
function spawnCasing(kind){
  var active=0;
  for(var ci=0;ci<casingPool.length;ci++)
    if(casingPool[ci].life>0)active++;
  if(active>=(qualityLevel==="low"?14:34))return;
  var idx=casingCursor;
  casingCursor=(casingCursor+1)%casingPool.length;
  var c=casingPool[idx];
  casingLocalV.set(0.3,-0.14,-0.45);
  c.pos.copy(camera.localToWorld(casingLocalV));
  casingVelV.set(rand(1.1,1.9),rand(1.6,2.4),rand(0.2,0.9));
  c.vel.copy(casingVelV.applyQuaternion(camera.quaternion));
  c.rot.set(rand(-14,14),rand(-14,14),rand(-14,14));
  c.euler.set(0,0,0);
  var fx=weaponFxProfileFor(kind);
  c.scale=fx.casingScale||1;
  casingMesh.setColorAt(idx,casingColorScratch.setHex(
    fx.casingColor));
  if(casingMesh.instanceColor)
    casingMesh.instanceColor.needsUpdate=true;
  c.life=rand(0.8,1.25);
}
function updateCasings(dt){
  var any=false;
  for(var i=0;i<casingPool.length;i++){
    var c=casingPool[i];
    if(c.life<=0)continue;
    any=true;
    c.life-=dt;
    if(c.life<=0)continue;
    c.vel.y-=13*dt;
    c.pos.addScaledVector(c.vel,dt);
    if(c.pos.y<0.04){
      c.pos.y=0.04;
      c.vel.y*=-0.38;c.vel.x*=0.7;c.vel.z*=0.7;
      c.rot.multiplyScalar(0.6);
    }
    c.euler.x+=c.rot.x*dt;
    c.euler.y+=c.rot.y*dt;
    c.euler.z+=c.rot.z*dt;
  }
  if(any||dt>0)syncCasingInstances();
}
/* explosões, barris, vidro, granada, habilidade */
function explodeAt(pos,radius,dmg,hurtPlayer,sourceKind){
  /* fonte do dano (v1.2.3): "grenade"/"launcher"/"barrel" — vale
     pros abates por arma, pro acerto do lança e pra dica de morte */
  damageSourceKind=sourceKind||"barrel";
  var launcherHitCounted=false;
  AudioSys.explosion(pos);
  /* explosão por função (v1.4.6): destroço, energia, poeira
     e faísca com físicas próprias no mesmo orçamento */
  spawnParticlesKind("debris",pos.x,pos.y,pos.z,55,0xffa53d,7,0.8);
  spawnParticlesKind("energy",pos.x,pos.y,pos.z,34,0xff5533,5,0.9);
  spawnParticlesKind("dust",pos.x,pos.y,pos.z,26,0x94a3b8,3.2,1.4);
  spawnParticlesKind("spark",pos.x,pos.y,pos.z,20,0xffe9a8,9,0.45);
  muzzleLight.position.copy(pos);muzzleLight.intensity=95;
  var dPlayer=dist2D(pos.x,pos.z,player.pos.x,player.pos.z);
  shake=Math.min(1,shake+clamp(1.1-dPlayer/22,0,0.75)*(reducedMotion?0.35:1));
  if(dPlayer<radius+3)vibrate(55,true);
  /* item 8 (v1.1.2): laços diretos, sem slice/forEach — matar
     inimigo não remove da lista (só marca dying), barril em cadeia
     é por setTimeout e vidro não mexe nas listas; direção/ponto
     são temporários consumidos na hora pelo damageEnemy */
  for(var ei=0;ei<enemies.length;ei++){
    var e=enemies[ei];
    if(e.state==="dying")continue;
    var cy=e.pos.y+((e.type==="drone"||e.type==="dronemother")?0:(e.eyeY||1)*0.6);
    var edx=e.pos.x-pos.x,edy=cy-pos.y,edz=e.pos.z-pos.z;
    var d=Math.sqrt(edx*edx+edy*edy+edz*edz);
    if(d<radius+e.def.radius){
      if(damageSourceKind==="launcher"&&!launcherHitCounted){
        launcherHitCounted=true;
        if(!tutorialRun)runWeaponStats.launcher.hits++;
      }
      var fall=clamp(1-d/(radius+e.def.radius),0.25,1);
      explodeDirV.set(edx,0.25,edz).normalize();
      damageEnemy(e,dmg*fall,"body",
        explodePointV.set(e.pos.x,cy,e.pos.z),explodeDirV,false);
      e.knock.addScaledVector(explodeDirV,fall*7);
    }
  }
  for(var bi=0;bi<barrels.length;bi++){
    var b=barrels[bi];
    if(b.exploded||b.map!==currentMap)continue;
    if(dist2D(b.x,b.z,pos.x,pos.z)<radius+0.6){
      var token3=runToken;
      (function(bb){setTimeout(function(){
        if(token3===runToken&&mode==="playing"&&!bb.exploded)explodeBarrel(bb);},110);})(b);
    }
  }
  for(var gi=0;gi<glassPanes.length;gi++){
    var g=glassPanes[gi];
    if(!g.broken&&g.map===currentMap&&dist2D(g.x,g.z,pos.x,pos.z)<radius)
      breakGlass(g,pos);
  }
  if(hurtPlayer&&dPlayer<radius*0.8&&mode==="playing")
    damagePlayer(Math.round(dmg*0.32*clamp(1-dPlayer/(radius*0.8),0.2,1)),
      pos,damageSourceKind);
  /* coop local (v1.5.2): explosão é área — pega o P2 na
     mesma regra do P1, inclusive fogo amigo do lança */
  if(hurtPlayer&&mode==="playing"&&
     typeof coopP2Alive==="function"&&coopP2Alive()){
    var dCoop=dist2D(pos.x,pos.z,coopP2.pos.x,coopP2.pos.z);
    if(dCoop<radius*0.8)
      damageCoopP2(Math.round(dmg*0.32*
        clamp(1-dCoop/(radius*0.8),0.2,1)),pos,damageSourceKind);
  }
}
function explodeBarrel(b){
  if(b.exploded)return;
  b.exploded=true;b.group.visible=false;b.group.userData.keepHidden=true;
  syncInteractableInstances(); /* instância some junto (v1.4.8) */
  if(b.collider)b.collider.disabled=true;
  invalidateShootTargets(b.map); /* item 9: sai da lista de alvos */
  addScore(50,"Barril explosivo");
  explodeAt(explodePosV.set(b.x,0.8,b.z),5.2,140,true,"barrel");
}
function damageBarrel(b,dmg){
  if(b.exploded)return;
  b.hp-=dmg;
  spawnImpactFx(damagePointV.set(b.x,0.9,b.z),"barrel");
  if(b.hp<=0)explodeBarrel(b);
}
function breakGlass(g,point){
  if(g.broken)return;
  g.broken=true;g.group.visible=false;g.group.userData.keepHidden=true;
  syncInteractableInstances(); /* instância some junto (v1.4.8) */
  if(g.collider)g.collider.disabled=true;
  invalidateShootTargets(g.map); /* item 9: sai da lista de alvos */
  AudioSys.glassBreak(point||g);
  var p=point||glassPointV.set(g.x,1.5,g.z);
  spawnParticlesKind("spark",p.x,p.y,p.z,42,0xa8dcff,4.2,0.9);
  spawnParticles(p.x,p.y,p.z,18,0xffffff,3,0.7,7,1);
  addScore(25,"Vidro quebrado");
}
function damageGlass(g,dmg,point){
  if(g.broken)return;
  g.hp-=dmg;
  spawnImpactFx(point,"glass");
  if(g.hp<=0)breakGlass(g,point);
  else AudioSys.glassBreak(point);
}
/* Corpo a corpo (v1.1.1): arco curto à frente do jogador.
   meleeInArc é pura (testável): distância horizontal dentro do
   alcance e ângulo dentro do meio-arco; encostado sempre acerta. */
function meleeInArc(dx,dz,fx,fz){
  var d2=dx*dx+dz*dz;
  if(d2>CONFIG.melee.range*CONFIG.melee.range)return false;
  if(d2<0.64)return true;
  var d=Math.sqrt(d2);
  return (dx*fx+dz*fz)/d>=CONFIG.melee.arcCos;
}
function tryMelee(){
  if(mode!=="playing")return false;
  if(gameTime<meleeReadyAt)return false;
  damageSourceKind="melee";
  meleeReadyAt=gameTime+CONFIG.melee.cooldownSeconds;
  meleeSwingUntil=gameTime+CONFIG.melee.swingSeconds;
  AudioSys.meleeSwing();
  vibrate(12);
  var fx=-Math.sin(player.yaw),fz=-Math.cos(player.yaw);
  meleeDirV.set(fx,0,fz);
  var hits=0;
  /* laço direto (item 8): matar só marca dying, a lista não muda
     durante o golpe; ponto/direção são temporários do melee */
  for(var ei=0;ei<enemies.length;ei++){
    var e=enemies[ei];
    if(e.state==="dying")continue;
    var dx=e.pos.x-player.pos.x,dz=e.pos.z-player.pos.z;
    if(!meleeInArc(dx,dz,fx,fz))continue;
    var centerY=e.pos.y+(e.eyeY||1)*0.7;
    if(Math.abs(centerY-(player.pos.y+1.3))>CONFIG.melee.verticalReach)
      continue;
    hits++;
    /* countHit=false: corpo a corpo não infla a precisão dos tiros;
       hitmarker/número/som vêm do damageEnemy (feedback v1.0.6) */
    damageEnemy(e,CONFIG.melee.damage*modMultiplier("weaponDamage"),"body",
      meleePointV.set(e.pos.x,centerY,e.pos.z),meleeDirV,false);
    if(e.state!=="dying"&&!e.boss){
      e.knock.x+=fx*CONFIG.melee.knockback;
      e.knock.z+=fz*CONFIG.melee.knockback;
    }
  }
  if(hits>0){AudioSys.meleeHit();vibrate(25);shake=Math.min(1,shake+0.12);}
  return true;
}
function throwGrenade(){
  if(mode!=="playing")return;
  if(grenades<=0){
    feed(runMode==="survival"
      ?"Sem granadas! <b>Chefão</b> e drops são a única fonte aqui"
      :"Sem granadas! <b>Compre na loja</b> entre ondas");
    AudioSys.shopDeny();return;
  }
  grenades--;
  AudioSys.grenadeThrow();
  vibrate(18);
  var dir=grenadeDirV.set(0,0.22,-1).normalize().applyQuaternion(camera.quaternion);
  var ent=acquireFriendly("grenade");
  ent.mesh.position.copy(camera.position).addScaledVector(dir,0.6);
  ent.mesh.position.y-=0.12;
  ent.vel.set(dir.x*16.5+(player.velX||0),dir.y*16.5,
    dir.z*16.5+(player.velZ||0));
  ent.life=1.7;ent.radius=5.4;
  ent.dmg=150*modMultiplier("weaponDamage");
  friendlyProjectiles.push(ent);
  updateHUD();
}
function activateAbility(){
  if(mode!=="playing")return;
  if(gameTime<slowmoUntil)return;
  if(abilityCharge<40){
    feed("Cafezinho ainda carregando: <b>"+Math.round(abilityCharge)+"%</b> (precisa de 40%)");
    AudioSys.shopDeny();return;
  }
  tutorialNote("coffee"); /* mini tutorial (v1.2.2) */
  var duration=(3+abilityCharge/22)*upgrades.abilityMul;
  abilityCharge=0;
  slowmoUntil=gameTime+duration;
  slowmoWasActive=true;
  AudioSys.slowmo();
  vibrate([25,35,25],true);
  $("slowVin").style.opacity="1";
  feed("☕ <b>CAFÉ 16GB: câmera lenta!</b>");
  updateHUD();
}
function updateFriendlyProjectiles(dt){
  for(var i=friendlyProjectiles.length-1;i>=0;i--){
    var p=friendlyProjectiles[i];
    p.life-=dt;
    p.vel.y-=(p.kind==="grenade"?17:8.5)*dt;
    var mp=p.mesh.position;
    var px=mp.x,py=mp.y,pz=mp.z;
    mp.x+=p.vel.x*dt;mp.y+=p.vel.y*dt;mp.z+=p.vel.z*dt;
    var ex=mp.x,ez=mp.z;
    p.mesh.rotation.x+=dt*7;p.mesh.rotation.z+=dt*5;
    /* rastros (v1.4.4): granada desenha o arco, pamonha do
       lança deixa rastro pesado com fumaça; qualidade baixa
       corta a fumaça e metade das partículas */
    if(p.kind==="launcher"){
      spawnParticles(mp.x,mp.y,mp.z,
        qualityLevel==="low"?1:3,0xffd34d,0.6,0.5,1,0.4);
      p.trailT=(p.trailT||0)-dt;
      if(p.trailT<=0){
        p.trailT=0.07;
        if(qualityLevel!=="low")
          spawnSmokePuff(mp.x,mp.y,mp.z,0.55,0.8,false);
        spawnParticles(mp.x,mp.y,mp.z,2,0xffa53d,0.8,0.4,2,0.5);
      }
      var pamPulse=0.85+Math.sin(gameTime*18)*0.05;
      p.mesh.scale.setScalar(reducedMotion?0.85:pamPulse);
    }else if(p.kind==="grenade"){
      spawnParticles(mp.x,mp.y,mp.z,
        qualityLevel==="low"?1:2,0xffb52e,0.35,0.4,0.5,0.3);
    }
    if(p.kind==="grenade"&&p.life<0.55){
      p.beepT-=dt;
      if(p.beepT<=0){p.beepT=0.16;AudioSys.grenadeBeep(mp);}
    }
    /* Item 10 do checklist (v1.1.4) — varredura do segmento do
       passo: chão, perímetro, colisores e (lança-pamonha) inimigo/
       barril com t de entrada; vale o evento mais cedo. Granada
       quica no ponto de contato, pamonha explode nele — nada
       atravessa parede fina nem inimigo em FPS baixo. */
    var evT=Infinity,evKind=null,evCol=null;
    if(mp.y<0.14){
      evT=py>=0.14?(py-0.14)/(py-mp.y):0;evKind="floor";
    }
    var tB=boundsEntryT(px,pz,mp.x,mp.z,mapCenterX(currentMap),ARENA+0.4);
    if(tB>=0&&tB<evT){evT=tB;evKind="bounds";evCol=null;}
    colliderScanStart((px+mp.x)/2,(pz+mp.z)/2,currentMap);
    var col;
    while((col=colliderScanNext())!==null){
      if(col.disabled)continue;
      var tCol=segmentAABBEntryT(px,py,pz,mp.x,mp.y,mp.z,
        col.x-col.hw,0,col.z-col.hd,col.x+col.hw,col.h,col.z+col.hd);
      if(tCol>=0&&tCol<evT){evT=tCol;evKind="collider";evCol=col;}
    }
    if(p.kind==="launcher"){
      for(var ei=0;ei<enemies.length;ei++){
        var e=enemies[ei];
        if(e.state==="dying")continue;
        var cy=e.pos.y+((e.type==="drone"||e.type==="dronemother")?0:(e.eyeY||1)*0.6);
        var tE=segmentCircleT(px,pz,mp.x,mp.z,e.pos.x,e.pos.z,
          e.def.radius+0.35);
        if(tE>=0&&tE<evT&&Math.abs(py+(mp.y-py)*tE-cy)<1.5){
          evT=tE;evKind="target";evCol=null;
        }
      }
      for(var bi=0;bi<barrels.length;bi++){
        var b=barrels[bi];
        if(b.exploded||b.map!==currentMap)continue;
        var tBar=segmentCircleT(px,pz,mp.x,mp.z,b.x,b.z,0.75);
        if(tBar>=0&&tBar<evT&&py+(mp.y-py)*tBar<1.5){
          evT=tBar;evKind="target";evCol=null;
        }
      }
    }
    var boom=false;
    if(evKind){
      mp.x=px+(mp.x-px)*evT;
      mp.y=py+(mp.y-py)*evT;
      mp.z=pz+(mp.z-pz)*evT;
      if(p.kind==="grenade"&&evKind==="floor"&&p.life>0.25){
        mp.y=0.14;
        if(p.vel.y<-1.2){ /* quique de verdade */
          p.vel.y*=-0.45;p.vel.x*=0.72;p.vel.z*=0.72;
          AudioSys.land();
        }else{ /* contato leve: desliza no chão sem travar */
          mp.x=ex;mp.z=ez;
          p.vel.y=0;p.vel.x*=0.94;p.vel.z*=0.94;
        }
      }else if(p.kind==="grenade"&&evKind==="collider"&&p.life>0.3){
        /* quica pra fora pelo eixo menor, a partir do contato */
        var px2=evCol.hw-Math.abs(mp.x-evCol.x),
            pz2=evCol.hd-Math.abs(mp.z-evCol.z);
        if(px2<pz2){mp.x=evCol.x+(mp.x>=evCol.x?1:-1)*(evCol.hw+0.05);
          p.vel.x*=-0.45;}
        else{mp.z=evCol.z+(mp.z>=evCol.z?1:-1)*(evCol.hd+0.05);
          p.vel.z*=-0.45;}
      }else boom=true;
    }
    if(boom||p.life<=0){
      /* explodeAt consome a posição na hora: sem clone (item 8) */
      explodeAt(mp,p.radius,p.dmg,true,p.kind);
      releaseProjectileEntity(p);
      friendlyProjectiles.splice(i,1);
    }
  }
}
function clearFriendlyProjectiles(){
  friendlyProjectiles.forEach(releaseProjectileEntity);
  friendlyProjectiles=[];
}
function applyAimAssist(dt){
  if(!settings.aimAssist||!isTouch||mode!=="playing")return;
  if(!adsHeld&&!fireHeld)return;
  var fwd=hotV6.set(0,0,-1).applyQuaternion(camera.quaternion);
  var best=null,bestCy=0,bestDot=adsHeld?0.978:0.988;
  for(var ei=0;ei<enemies.length;ei++){
    var e=enemies[ei];
    if(e.state!=="active"||e.cloaked)continue;
    var cy=e.pos.y+((e.type==="drone"||e.type==="dronemother")?0:(e.eyeY||1)*0.62);
    var to=hotV7.set(e.pos.x-camera.position.x,cy-camera.position.y,
      e.pos.z-camera.position.z);
    var d=to.length();
    if(d>34||d<1.2)continue;
    to.normalize();
    var dot=fwd.dot(to);
    if(dot>bestDot){bestDot=dot;best=e;bestCy=cy;}
  }
  if(!best)return;
  var dx=best.pos.x-player.pos.x,dz=best.pos.z-player.pos.z;
  var dy=bestCy-(player.pos.y+player.eyeH);
  var desiredYaw=Math.atan2(-dx,-dz);
  var desiredPitch=clamp(Math.atan2(dy,Math.sqrt(dx*dx+dz*dz)),-1.45,1.45);
  var yawDiff=desiredYaw-player.yaw;
  while(yawDiff>Math.PI)yawDiff-=Math.PI*2;
  while(yawDiff<-Math.PI)yawDiff+=Math.PI*2;
  var strength=dampFactor(adsHeld?CONFIG.timing.smooth.aimAssistAds:CONFIG.timing.smooth.aimAssistHip,dt);
  player.yaw+=yawDiff*strength;
  player.pitch+=(desiredPitch-player.pitch)*strength;
}
/* armas semiautomáticas lentas com buffer de input de 0.15s */
function isBufferedWeapon(w){
  return w.kind==="shotgun"||w.kind==="sniper"||w.kind==="launcher";
}
function clearShotBuffer(){shotBufferUntil=0;shotBufferWeapon=-1;}
function shotInterval(w,now){
  return w.interval*(now<turboUntil?0.78:1)*
    rareIntervalMulFor(rareWeapon,now,w.kind);
}
/* consome o clique guardado assim que o cooldown libera (uma vez só) */
function updateShotBuffer(){
  if(!shotBufferUntil)return;
  if(mode!=="playing"||shotBufferWeapon!==curWeapon||
     gameTime>shotBufferUntil||!isBufferedWeapon(curW())){
    clearShotBuffer();return;
  }
  if(gameTime-lastShotAt<shotInterval(curW(),gameTime)||
     gameTime<reloadingUntil||gameTime<swapUntil)return;
  clearShotBuffer();
  tryShoot(true);
}
/* perfil de efeito por arma no CONFIG.visual2 (v1.4.4):
   flash com forma própria, faísca/fumaça de cano, traçante
   com vida própria e plasma do rifle — ver weaponFxProfileFor */
var muzzleFlashDecay=16;
function tryShoot(fromBuffer){
  if(mode!=="playing"){clearShotBuffer();return;}
  if(isDailyRule("melee")){
    dailyLockFeed(applyKeyTokens("Desafio de hoje: <b>sem tiros</b> — chave ({melee}) e granada ({grenade})",settings.keyBindings));
    return;
  }
  var w=curW(),now=gameTime;
  if(now-lastShotAt<shotInterval(w,now)||
     now<reloadingUntil||now<swapUntil){
    /* clique fresco durante o cooldown fica guardado por 0.15s;
       o disparo vindo do buffer nunca se re-guarda (sem virar automático) */
    if(!fromBuffer&&isBufferedWeapon(w)){
      shotBufferUntil=now+CONFIG.input.shotBufferSeconds;
      shotBufferWeapon=curWeapon;
    }
    return;
  }
  clearShotBuffer();
  if(w.ammo<=0){
    lastShotAt=now;
    AudioSys.dryFire();
    if(w.reserve>0)startReload();
    return;
  }
  lastShotAt=now;
  w.ammo--;
  /* treino (v1.4.0) atira igual, mas não conta precisão */
  if(!tutorialRun){
    shotsFired++;
    if(runWeaponStats[w.kind])runWeaponStats[w.kind].shots++;
  }
  damageSourceKind=w.kind;
  tutorialNote("shoot"); /* mini tutorial (v1.2.2) */
  AudioSys.weaponShoot(w.kind);
  vibrate(w.kind==="shotgun"||w.kind==="sniper"||w.kind==="launcher"?26:9);
  recoil=Math.min(1,recoil+(w.kind==="rifle"||w.kind==="smg"?0.3:
    (w.kind==="pistol"?0.45:1)));
  recoilPitch+=w.kick*rand(0.85,1.2);
  shake=Math.min(1,shake+(w.kind==="shotgun"?0.34:(w.kind==="sniper"?0.3:
    (w.kind==="launcher"?0.26:0.07)))*(reducedMotion?0.3:1));
  var muzzleWorld=shotMuzzleV;
  w.model.muzzle.getWorldPosition(muzzleWorld);
  /* worldToLocal mexe no vetor recebido: usa o fim do traçante
     como rascunho (ele é reescrito antes de qualquer uso) */
  muzzleFlash.position.copy(camera.worldToLocal(
    shotEndV.copy(muzzleWorld)));
  /* forma do flash por arma (v1.4.4): pistola fina, escopeta
     larga, precisão longa; vida própria no decaimento */
  var fx=weaponFxProfileFor(w.kind);
  var fs=rand(0.85,1.15)*(reducedMotion?0.75:1);
  muzzleFlash.scale.set(fx.flashW*fs,fx.flashH*fs,1);
  muzzleFlash.material.rotation=rand(0,Math.PI*2);
  muzzleFlash.material.opacity=0.95;muzzleFlash.visible=true;
  muzzleFlashDecay=1/Math.max(0.02,fx.flashLife);
  muzzleFlash.material.color.setHex(fx.flash);
  muzzleLight.color.setHex(fx.flash);
  muzzleLight.position.copy(muzzleWorld);
  muzzleLight.intensity=w.kind==="shotgun"||w.kind==="launcher"?55:28;
  if(fx.casingScale>0)spawnCasing(w.kind);
  /* faísca e fumaça de cano por arma, cortadas na qualidade
     baixa antes de qualquer outro efeito */
  var sparkN=weaponFxCountFor(fx.sparks,qualityLevel);
  if(sparkN>0)
    spawnParticles(muzzleWorld.x,muzzleWorld.y,muzzleWorld.z,
      sparkN,fx.flash,w.kind==="shotgun"?3.4:2.2,0.32,4,0.6);
  var smokeN=weaponFxCountFor(fx.smoke,qualityLevel);
  for(var smi=0;smi<smokeN;smi++)
    spawnSmokePuff(muzzleWorld.x,muzzleWorld.y+0.05,
      muzzleWorld.z,w.kind==="launcher"?0.85:0.55,0.85,false);
  var spreadNow=w.spread*(1-adsAmount*0.72)*(player.onGround?1:1.7);
  /* arma rara (v1.2.9): dano turbinado só nela; a fonte continua
     sendo w.kind, então precisão/abates creditam a arma base */
  var dmgNow=w.damage*rareDamageMulFor(rareWeapon,now,w.kind)*
    modMultiplier("weaponDamage");
  var rareNow=dmgNow!==w.damage;
  if(w.explosive){
    var dirE=shotDirV.set(rand(-spreadNow,spreadNow),rand(-spreadNow,spreadNow),-1)
      .normalize().applyQuaternion(camera.quaternion);
    trimProjectilePool(friendlyProjectiles,MAX_FRIENDLY_PROJECTILES[qualityLevel]||4);
    var shellEnt=acquireFriendly("launcher");
    shellEnt.mesh.position.copy(muzzleWorld);
    shellEnt.vel.set(dirE.x*w.projectileSpeed,
      dirE.y*w.projectileSpeed,dirE.z*w.projectileSpeed);
    shellEnt.life=3.2;shellEnt.radius=w.blastRadius;shellEnt.dmg=dmgNow;
    friendlyProjectiles.push(shellEnt);
    spawnTracer(muzzleWorld,
      shotEndV.copy(muzzleWorld).addScaledVector(dirE,6),
      fx.tracer,fx.tracerLife);
  }else{
    /* Itens 8 e 9 (v1.1.2): alvos do cenário vêm do cache (sem
       filter) e são copiados pro rascunho do disparo junto das
       malhas dos inimigos — 1x por disparo, nunca por pellet, e
       sem mexer no array do cache. Acertos e perfurados também
       são rascunhos reutilizáveis. */
    var targets=shotTargetsScratch;targets.length=0;
    var sceneTargets=activeShootTargets(currentMap);
    for(var ti=0;ti<sceneTargets.length;ti++)targets.push(sceneTargets[ti]);
    for(var ei=0;ei<enemies.length;ei++){
      var en=enemies[ei];
      if(en.state==="active"||en.state==="spawning")
        for(var mi=0;mi<en.hitMeshes.length;mi++)
          targets.push(en.hitMeshes[mi]);
    }
    for(var pellet=0;pellet<w.pellets;pellet++){
      var dir=shotDirV.set(rand(-spreadNow,spreadNow),rand(-spreadNow,spreadNow),-1)
        .normalize().applyQuaternion(camera.quaternion);
      raycaster.set(camera.position,dir);
      raycaster.far=w.range;
      var hits=shotHitsScratch;hits.length=0;
      raycaster.intersectObjects(targets,false,hits);
      var hasEnd=false,pierced=0;
      var piercedSet=shotPiercedScratch;piercedSet.length=0;
      for(var hi=0;hi<hits.length;hi++){
        var hit=hits[hi];
        var enemyRef=hit.object.userData.enemyRef;
        if(enemyRef){
          if(piercedSet.indexOf(enemyRef)>=0)continue;
          piercedSet.push(enemyRef);
          var falloff=w.kind==="shotgun"?clamp(1.25-hit.distance/38,0.35,1.25):1;
          damageEnemy(enemyRef,dmgNow*falloff,hit.object.userData.part,hit.point,dir);
          shotEndV.copy(hit.point);hasEnd=true;
          pierced++;
          if(!w.pierce||pierced>=3)break;
          /* precisão atravessa inimigos, mas não paredes */
          continue;
        }
        shotEndV.copy(hit.point);hasEnd=true;
        if(hit.object.userData.barrelRef){
          damageBarrel(hit.object.userData.barrelRef,dmgNow);
        }else if(hit.object.userData.glassRef){
          damageGlass(hit.object.userData.glassRef,dmgNow,hit.point);
        }else{
          /* faísca na cor do material (v1.4.3): chão/concreto
             cinza, estrutura metálica dourada/ciano */
          spawnImpactFx(hit.point,
            hit.point.y<=0.08?"concrete":"metal");
          if(hit.face){
            shotNormalV.copy(hit.face.normal)
              .transformDirection(hit.object.matrixWorld);
            spawnScorch(hit.point,shotNormalV);
          }
        }
        break;
      }
      if(!hasEnd)shotEndV.copy(camera.position).addScaledVector(dir,w.range);
      spawnTracer(muzzleWorld,shotEndV,
        rareNow?0xffe066:fx.tracer,fx.tracerLife);
      /* esfera de plasma do rifle (v1.4.4): só leitura visual,
         o dano hitscan já foi resolvido acima */
      if(fx.plasma)spawnPlasmaOrb(muzzleWorld,shotEndV,fx);
    }
  }
  raycaster.far=Infinity;
  if(w.ammo===0&&w.reserve>0){var token2=runToken;
    setTimeout(function(){if(token2===runToken&&mode==="playing")startReload();},260);}
  updateHUD();
}
function startReload(){
  var w=curW();
  if(mode!=="playing"||w.ammo>=w.mag||w.reserve<=0||gameTime<reloadingUntil)return;
  reloadingUntil=gameTime+w.reloadTime;
  tutorialNote("reload"); /* mini tutorial (v1.2.2) */
  AudioSys.reloadKind(w.kind);
  updateHUD();
}
function finishReloadIfNeeded(){
  if(reloadingUntil&&gameTime>=reloadingUntil){
    var w=curW();
    var need=w.mag-w.ammo,take=Math.min(need,w.reserve);
    w.ammo+=take;w.reserve-=take;
    reloadingUntil=0;
    updateHUD();
  }
}
function swapWeapon(idx){
  idx=((idx%weapons.length)+weapons.length)%weapons.length;
  if(idx===curWeapon||mode!=="playing"||gameTime<swapUntil)return;
  if(isDailyRule("shotgun")||isDailyRule("melee")){
    dailyLockFeed(isDailyRule("shotgun")
      ?"Desafio de hoje: <b>só a escopeta</b> dispara"
      :applyKeyTokens("Desafio de hoje: <b>sem tiros</b> — chave ({melee}) e granada ({grenade})",settings.keyBindings));
    return;
  }
  clearShotBuffer();
  tutorialNote("swap"); /* tutorial jogável/mini (v1.4.0) */
  swapUntil=gameTime+0.42;swapPhase=1;
  reloadingUntil=0;
  AudioSys.swap();
  var token=runToken;
  setTimeout(function(){
    if(token!==runToken)return;
    curWeapon=idx;
    weaponModels.forEach(function(m,i){m.group.visible=i===idx;});
    updateHUD();
  },190);
  updateHUD();
}


