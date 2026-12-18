/* ============ 07 · PARTÍCULAS E TRAÇANTES ============ */
var P_MAX=CONFIG.particles.max,pCursor=0;
var particlesSpawnedThisFrame=0;
function particleBudget(){
  var base=CONFIG.particles.budgetPerFrame[qualityLevel]
    ||CONFIG.particles.budgetPerFrame.high;
  /* teto por perfil gráfico (v1.4.6): baixo corta metade,
     ultra desktop ganha folga; o teto absoluto P_MAX não muda */
  var mul=typeof graphicsProfile!=="undefined"
    ?graphicsProfileDef(graphicsProfile).particleMul:1;
  return Math.round(base*mul);
}
/* partícula por função (v1.4.6): faísca metálica cai rápido,
   energia sobe, destroço voa e cai, poeira flutua, cura sobe
   devagar. Mesmo pool/orçamento; só o perfil físico muda. */
function spawnParticlesKind(kind,x,y,z,count,colorHex,speed,life){
  var p=particleKindFor(kind);
  spawnParticles(x,y,z,count,colorHex,
    (speed||3)*p.speedMul,(life||0.6)*p.lifeMul,
    p.grav,p.upBias);
}
var pPos=new Float32Array(P_MAX*3),pCol=new Float32Array(P_MAX*3);
var pVel=new Float32Array(P_MAX*3),pLife=new Float32Array(P_MAX),pGrav=new Float32Array(P_MAX);
var pGeo=new THREE.BufferGeometry();
pGeo.setAttribute("position",new THREE.BufferAttribute(pPos,3));
pGeo.setAttribute("color",new THREE.BufferAttribute(pCol,3));
/* Item 5 do checklist (v1.0.9): lista de índices ativos.
   pActive[0..pActiveCount) = slots vivos; pActivePos[slot] = posição
   do slot na lista (ou -1). Spawn entra no fim, morte sai por
   swap-remove: o update varre só as vivas, nunca os 1.400 slots.
   O cursor circular continua igual: sobrescrever um slot ainda vivo
   só reaproveita a vaga dele na lista, sem duplicar nem perder. */
var pActive=new Int32Array(P_MAX),pActivePos=new Int32Array(P_MAX);
var pActiveCount=0;
for(var pi=0;pi<P_MAX;pi++){pPos[pi*3+1]=-50;pActivePos[pi]=-1;}
var particles=new THREE.Points(pGeo,new THREE.PointsMaterial({size:0.14,map:glowTex,
  vertexColors:true,transparent:true,opacity:0.95,depthWrite:false,
  blending:THREE.AdditiveBlending}));
particles.frustumCulled=false;
particles.castShadow=false; /* partícula nunca projeta (v1.4.6) */
scene.add(particles);
var tmpColor=new THREE.Color();
function spawnParticles(x,y,z,count,colorHex,speed,life,grav,upBias){
  var available=Math.max(0,particleBudget()-particlesSpawnedThisFrame);
  count=Math.min(count,available);
  if(count<=0)return;
  particlesSpawnedThisFrame+=count;
  tmpColor.setHex(colorHex);
  for(var i=0;i<count;i++){
    var idx=pCursor;pCursor=(pCursor+1)%P_MAX;
    if(pActivePos[idx]<0){
      pActivePos[idx]=pActiveCount;pActive[pActiveCount++]=idx;
    }
    pPos[idx*3]=x;pPos[idx*3+1]=y;pPos[idx*3+2]=z;
    var th=rand(0,Math.PI*2),ph=rand(-1,1),sp=speed*rand(0.25,1);
    var horiz=Math.sqrt(1-ph*ph);
    pVel[idx*3]=Math.cos(th)*horiz*sp;
    pVel[idx*3+1]=ph*sp+(upBias||0);
    pVel[idx*3+2]=Math.sin(th)*horiz*sp;
    var shade=rand(0.55,1.25);
    pCol[idx*3]=tmpColor.r*shade;pCol[idx*3+1]=tmpColor.g*shade;pCol[idx*3+2]=tmpColor.b*shade;
    pLife[idx]=life*rand(0.5,1.15);
    pGrav[idx]=grav;
  }
  /* merge: a v17 tirou o color.needsUpdate do updateParticles sem pôr
     no spawn — sem isto a cor nova nunca sobe pra GPU */
  pGeo.attributes.color.needsUpdate=true;
}
function updateParticles(dt){
  var dragF=decayFactor(CONFIG.timing.smooth.particleDrag,dt);
  var died=false;
  /* de trás pra frente: no swap-remove, quem entra na vaga é o último
     da lista, que já foi processado neste frame — ninguém pula nem
     envelhece duas vezes. Física idêntica à de antes (arrasto
     independente de FPS da v1.0.7 incluso). */
  for(var ai=pActiveCount-1;ai>=0;ai--){
    var i=pActive[ai];
    pLife[i]-=dt;
    if(pLife[i]<=0){
      pPos[i*3+1]=-50;died=true;
      var last=pActive[--pActiveCount];
      pActive[ai]=last;pActivePos[last]=ai;pActivePos[i]=-1;
      continue;
    }
    pVel[i*3+1]-=pGrav[i]*dt;
    pVel[i*3]*=dragF;pVel[i*3+2]*=dragF;
    pPos[i*3]+=pVel[i*3]*dt;pPos[i*3+1]+=pVel[i*3+1]*dt;pPos[i*3+2]+=pVel[i*3+2]*dt;
    if(pPos[i*3+1]<0.03){pPos[i*3+1]=0.03;pVel[i*3+1]*=-0.42;}
  }
  /* sem partículas vivas nem morte neste frame, nada mudou no buffer:
     não sobe posição pra GPU à toa (cor só sobe no spawn, como antes) */
  if(pActiveCount>0||died)pGeo.attributes.position.needsUpdate=true;
}
/* traçantes (v1.3.0, item 47): um LineSegments só pros 36
   segmentos (antes 36 Lines = até 36 draws). Cor por vértice
   com blending aditivo: apagar = escurecer a cor, mesmo fade
   visual do opacity antigo. */
const TRACER_MAX=36;
var tracerPos=new Float32Array(TRACER_MAX*6);
var tracerCol=new Float32Array(TRACER_MAX*6);
var tracerGeo=new THREE.BufferGeometry();
tracerGeo.setAttribute("position",
  new THREE.BufferAttribute(tracerPos,3));
tracerGeo.setAttribute("color",
  new THREE.BufferAttribute(tracerCol,3));
var tracerLines=new THREE.LineSegments(tracerGeo,
  new THREE.LineBasicMaterial({vertexColors:true,
    transparent:true,opacity:0.9,
    blending:THREE.AdditiveBlending,depthWrite:false}));
tracerLines.frustumCulled=false;scene.add(tracerLines);
var tracers=[];
for(var tri=0;tri<TRACER_MAX;tri++)
  tracers.push({life:0,maxLife:0.07,r:0,g:0,b:0});
var tracerCursor=0;
var tracerColorScratch=new THREE.Color();
/* vida do traçante por arma (v1.4.4): precisão deixa rastro
   longo, escopeta some rápido; laser do atirador e resto usam
   o padrão histórico de 0,07s */
function spawnTracer(from,to,colorHex,life){
  var idx=tracerCursor;
  tracerCursor=(tracerCursor+1)%TRACER_MAX;
  var t=tracers[idx];
  tracerPos[idx*6]=from.x;tracerPos[idx*6+1]=from.y;
  tracerPos[idx*6+2]=from.z;tracerPos[idx*6+3]=to.x;
  tracerPos[idx*6+4]=to.y;tracerPos[idx*6+5]=to.z;
  tracerColorScratch.setHex(colorHex);
  t.r=tracerColorScratch.r;t.g=tracerColorScratch.g;
  t.b=tracerColorScratch.b;
  t.life=t.maxLife=(life>0?life:0.07);
  tracerGeo.attributes.position.needsUpdate=true;
  tracerGeo.attributes.color.needsUpdate=true;
}
function updateTracers(dt){
  var dirty=false;
  for(var i=0;i<tracers.length;i++){
    var t=tracers[i];
    if(t.life<=0)continue;
    t.life-=dt;dirty=true;
    var f=Math.max(0,t.life/(t.maxLife||0.07));
    tracerCol[i*6]=t.r*f;tracerCol[i*6+1]=t.g*f;
    tracerCol[i*6+2]=t.b*f;tracerCol[i*6+3]=t.r*f;
    tracerCol[i*6+4]=t.g*f;tracerCol[i*6+5]=t.b*f;
  }
  if(dirty)tracerGeo.attributes.color.needsUpdate=true;
}
/* FX instanciado (pacote visual 4, v1.4.6): marca de impacto,
   flash, anel e plasma eram 1 draw por peça viva (até 56+24+8+8
   no pior frame). Agora cada pool é um InstancedMesh só: teto
   de 1 draw por pool, declarado em CONFIG.visual4.fxInstances.
   Fade aditivo vai na cor da instância (escurecer = apagar);
   a marca, que não é aditiva, some encolhendo no fim da vida.
   Nenhum projeta sombra. */
var fxMtx=new THREE.Matrix4(),fxQuat=new THREE.Quaternion(),
  fxScaleV=new THREE.Vector3(),fxColor=new THREE.Color();
function makeFxInstances(geo,mat,cap,order){
  var inst=new THREE.InstancedMesh(geo,mat,cap);
  inst.count=0;inst.visible=false;inst.frustumCulled=false;
  inst.castShadow=false;inst.receiveShadow=false;
  inst.renderOrder=order;
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(inst);
  return inst;
}
/* marcas de impacto */
var scorchPool=[],scorchCursor=0,scorchMesh=null;
var scorchTex=canvasTex(128,128,function(g,w,h){
  g.clearRect(0,0,w,h);
  var gr=g.createRadialGradient(64,64,2,64,64,60);
  gr.addColorStop(0,"rgba(0,0,0,0.95)");gr.addColorStop(0.35,"rgba(10,8,6,0.8)");
  gr.addColorStop(0.7,"rgba(30,24,18,0.35)");gr.addColorStop(1,"rgba(0,0,0,0)");
  g.fillStyle=gr;g.beginPath();g.arc(64,64,60,0,7);g.fill();
  g.strokeStyle="rgba(0,0,0,0.55)";g.lineWidth=2;
  for(var i=0;i<7;i++){var a=i/7*Math.PI*2+rand(-0.3,0.3);
    g.beginPath();g.moveTo(64,64);
    g.lineTo(64+Math.cos(a)*rand(34,58),64+Math.sin(a)*rand(34,58));g.stroke();}
  g.fillStyle="rgba(255,180,90,0.5)";
  g.beginPath();g.arc(64,64,7,0,7);g.fill();
});
(function initScorch(){
  scorchMesh=makeFxInstances(new THREE.CircleGeometry(0.16,14),
    new THREE.MeshBasicMaterial({map:scorchTex,transparent:true,
      opacity:0.9,depthWrite:false}),
    CONFIG.visual4.fxInstances.scorch,2);
  for(var i=0;i<CONFIG.visual4.fxInstances.scorch;i++)
    scorchPool.push({life:0,pos:new THREE.Vector3(),
      quat:new THREE.Quaternion(),scale:1});
})();
var scorchLookM=new THREE.Matrix4(),scorchUpV=new THREE.Vector3(0,1,0),
  scorchTargetV=new THREE.Vector3();
function spawnScorch(point,normal){
  if(!normal)return;
  var s=scorchPool[scorchCursor];
  scorchCursor=(scorchCursor+1)%scorchPool.length;
  s.pos.copy(point).addScaledVector(normal,0.02);
  scorchTargetV.copy(point).add(normal);
  scorchLookM.lookAt(s.pos,scorchTargetV,scorchUpV);
  s.quat.setFromRotationMatrix(scorchLookM);
  s.scale=rand(0.7,1.6);s.life=9;
}
function updateScorch(dt){
  var n=0;
  for(var i=0;i<scorchPool.length;i++){
    var s=scorchPool[i];
    if(s.life<=0)continue;
    s.life-=dt;
    if(s.life<=0)continue;
    var fade=s.life<1.5?Math.max(0.001,s.life/1.5):1;
    fxScaleV.set(s.scale*fade,s.scale*fade,1);
    fxMtx.compose(s.pos,s.quat,fxScaleV);
    scorchMesh.setMatrixAt(n++,fxMtx);
  }
  scorchMesh.count=n;scorchMesh.visible=n>0;
  if(n>0)scorchMesh.instanceMatrix.needsUpdate=true;
}
/* Impactos legíveis (pacote visual 1, v1.4.3): flash curto no
   ponto exato do acerto + faísca na cor do material atingido
   (perfil puro em CONFIG.visual.impact). Headshot e escudo de
   chefão ganham anel expandindo — forma além da cor, pra leitura
   não depender só de matiz (daltônico). Flash e anel instanciados
   (v1.4.6): billboard manual do flash copia o quaternion da
   câmera; teto por qualidade continua valendo na contagem viva.
   Reduced-motion encolhe o flash. Sem luz nova. */
var impactFlashPool=[],impactFlashCursor=0,impactFlashMesh=null;
(function initImpactFlashes(){
  impactFlashMesh=makeFxInstances(new THREE.PlaneGeometry(1,1),
    new THREE.MeshBasicMaterial({map:glowTex,transparent:true,
      depthWrite:false,blending:THREE.AdditiveBlending}),
    CONFIG.visual4.fxInstances.flash,3);
  for(var i=0;i<CONFIG.visual4.fxInstances.flash;i++)
    impactFlashPool.push({life:0,maxLife:0.16,scale:0.6,
      pos:new THREE.Vector3(),color:new THREE.Color()});
})();
var impactRingPool=[],impactRingCursor=0,impactRingMesh=null;
(function initImpactRings(){
  impactRingMesh=makeFxInstances(
    new THREE.RingGeometry(0.3,0.42,28),
    new THREE.MeshBasicMaterial({transparent:true,
      depthWrite:false,side:THREE.DoubleSide,
      blending:THREE.AdditiveBlending}),
    CONFIG.visual4.fxInstances.ring,3);
  for(var i=0;i<CONFIG.visual4.fxInstances.ring;i++)
    impactRingPool.push({life:0,maxLife:0.28,base:0.6,grow:1.7,
      pos:new THREE.Vector3(),quat:new THREE.Quaternion(),
      color:new THREE.Color()});
})();
function spawnImpactFx(point,kind,accentHex){
  if(!point)return;
  var p=impactProfileFor(kind);
  /* faísca metálica + energia do acento (v1.4.6) */
  spawnParticlesKind("spark",point.x,point.y,point.z,p.count,
    p.spark,p.speed,p.life);
  spawnParticlesKind("energy",point.x,point.y,point.z,p.count2,
    accentHex||p.spark2,p.speed*0.75,p.life);
  var cap=CONFIG.visual.flashCap[
    typeof qualityLevel!=="undefined"?qualityLevel:"high"]||
    CONFIG.visual.flashCap.high;
  var active=0,i;
  for(i=0;i<impactFlashPool.length;i++)
    if(impactFlashPool[i].life>0)active++;
  if(active<cap){
    var f=impactFlashPool[impactFlashCursor];
    impactFlashCursor=(impactFlashCursor+1)%impactFlashPool.length;
    f.pos.copy(point);
    f.color.setHex(p.flash)
      .multiplyScalar(CONFIG.visual4.bloomBoost);
    f.scale=p.flashScale*(reducedMotion?0.6:1);
    f.life=f.maxLife=0.16;
  }
  if(p.ring){
    var r=impactRingPool[impactRingCursor];
    impactRingCursor=(impactRingCursor+1)%impactRingPool.length;
    r.pos.copy(point);
    r.quat.copy(camera.quaternion);
    r.color.setHex(p.ring)
      .multiplyScalar(CONFIG.visual4.bloomBoost);
    r.base=0.6;r.grow=1.7;
    r.life=r.maxLife=0.28;
  }
}
/* onda de pisada do bruto/chefão (v1.4.4): mesmo pool de anéis,
   deitado no chão e expandindo mais — forma legível sem cor */
var groundRingQuat=new THREE.Quaternion()
  .setFromEuler(new THREE.Euler(-Math.PI/2,0,0));
function spawnGroundRing(x,z,colorHex,big){
  var r=impactRingPool[impactRingCursor];
  impactRingCursor=(impactRingCursor+1)%impactRingPool.length;
  r.pos.set(x,0.06,z);
  r.quat.copy(groundRingQuat);
  r.color.setHex(colorHex||0xffa53d);
  r.base=big?1.1:0.8;r.grow=big?3.4:2.4;
  r.life=r.maxLife=big?0.45:0.36;
}
function updateImpactFx(dt){
  var n=0,i;
  for(i=0;i<impactFlashPool.length;i++){
    var f=impactFlashPool[i];
    if(f.life<=0)continue;
    f.life-=dt;
    if(f.life<=0)continue;
    var t=f.life/f.maxLife;
    var sc=f.scale*(1.25-0.25*t);
    fxScaleV.set(sc,sc,1);
    fxMtx.compose(f.pos,camera.quaternion,fxScaleV);
    impactFlashMesh.setMatrixAt(n,fxMtx);
    impactFlashMesh.setColorAt(n,
      fxColor.copy(f.color).multiplyScalar(0.9*t));
    n++;
  }
  impactFlashMesh.count=n;impactFlashMesh.visible=n>0;
  if(n>0){impactFlashMesh.instanceMatrix.needsUpdate=true;
    if(impactFlashMesh.instanceColor)
      impactFlashMesh.instanceColor.needsUpdate=true;}
  n=0;
  for(i=0;i<impactRingPool.length;i++){
    var r=impactRingPool[i];
    if(r.life<=0)continue;
    r.life-=dt;
    if(r.life<=0)continue;
    var rt=1-r.life/r.maxLife;
    var rs=(r.base||0.6)+rt*(r.grow||1.7);
    fxScaleV.set(rs,rs,1);
    fxMtx.compose(r.pos,r.quat,fxScaleV);
    impactRingMesh.setMatrixAt(n,fxMtx);
    impactRingMesh.setColorAt(n,
      fxColor.copy(r.color).multiplyScalar(0.95*(1-rt)));
    n++;
  }
  impactRingMesh.count=n;impactRingMesh.visible=n>0;
  if(n>0){impactRingMesh.instanceMatrix.needsUpdate=true;
    if(impactRingMesh.instanceColor)
      impactRingMesh.instanceColor.needsUpdate=true;}
}

/* Fumaça (pacote visual 2, v1.4.4): sprites cinza subindo e
   expandindo — inimigo no estágio final de dano, chefão em
   fúria, cano da escopeta/lança e rastro do projétil. Pool
   fixo com teto por qualidade (CONFIG.visual2.smokeCap): só
   desenha enquanto vive, sem luz nova e sem blending aditivo
   (fumaça escura lê contra o neon sem lavar a cena). */
var smokePool=[],smokeCursor=0;
(function initSmoke(){
  for(var i=0;i<CONFIG.visual2.smokeCap.high;i++){
    var spr=new THREE.Sprite(new THREE.SpriteMaterial({
      map:glowTex,color:0x8a94a6,transparent:true,opacity:0,
      depthWrite:false}));
    spr.visible=false;spr.renderOrder=4;scene.add(spr);
    smokePool.push({sprite:spr,life:0,maxLife:1,scale:0.6,
      vx:0,vy:0.7,vz:0});
  }
})();
function spawnSmokePuff(x,y,z,scale,life,dark){
  var cap=CONFIG.visual2.smokeCap[
    typeof qualityLevel!=="undefined"?qualityLevel:"high"]||
    CONFIG.visual2.smokeCap.high;
  var active=0,i;
  for(i=0;i<smokePool.length;i++)
    if(smokePool[i].life>0)active++;
  if(active>=cap)return false;
  var s=smokePool[smokeCursor];
  smokeCursor=(smokeCursor+1)%smokePool.length;
  s.sprite.position.set(x+rand(-0.12,0.12),y,z+rand(-0.12,0.12));
  s.sprite.material.color.setHex(dark?0x4b5563:0x8a94a6);
  s.scale=(scale||0.6)*(reducedMotion?0.7:1);
  s.sprite.scale.set(s.scale,s.scale,1);
  s.sprite.material.opacity=0.34;
  s.life=s.maxLife=life||0.9;
  s.vx=rand(-0.14,0.14);s.vy=rand(0.55,0.95);s.vz=rand(-0.14,0.14);
  s.sprite.visible=true;
  return true;
}
function updateSmoke(dt){
  if(dt<=0)return;
  for(var i=0;i<smokePool.length;i++){
    var s=smokePool[i];
    if(s.life<=0)continue;
    s.life-=dt;
    if(s.life<=0){s.sprite.visible=false;continue;}
    var p=1-s.life/s.maxLife;
    s.sprite.position.x+=s.vx*dt;
    s.sprite.position.y+=s.vy*dt;
    s.sprite.position.z+=s.vz*dt;
    var sc=s.scale*(0.7+p*1.15);
    s.sprite.scale.set(sc,sc,1);
    s.sprite.material.opacity=0.34*Math.sin(Math.min(1,p*1.15)*Math.PI);
  }
}
/* Esfera de plasma do rifle (v1.4.4): o tiro continua hitscan
   (dano/precisão iguais), a esfera é só leitura visual viajando
   do cano ao ponto de impacto. Pool com teto por qualidade,
   instanciado na v1.4.6: 1 draw pro pool inteiro. */
var plasmaPool=[],plasmaCursor=0,plasmaMesh=null;
(function initPlasma(){
  plasmaMesh=makeFxInstances(new THREE.PlaneGeometry(1,1),
    new THREE.MeshBasicMaterial({map:glowTex,transparent:true,
      depthWrite:false,blending:THREE.AdditiveBlending}),
    CONFIG.visual4.fxInstances.plasma,3);
  for(var i=0;i<CONFIG.visual4.fxInstances.plasma;i++)
    plasmaPool.push({life:0,maxLife:0.2,scale:0.34,
      from:new THREE.Vector3(),to:new THREE.Vector3(),
      pos:new THREE.Vector3(),color:new THREE.Color()});
})();
function spawnPlasmaOrb(from,to,profile){
  if(!from||!to||!profile||!profile.plasma)return false;
  var cap=CONFIG.visual2.plasmaCap[
    typeof qualityLevel!=="undefined"?qualityLevel:"high"]||
    CONFIG.visual2.plasmaCap.high;
  var active=0,i;
  for(i=0;i<plasmaPool.length;i++)
    if(plasmaPool[i].life>0)active++;
  if(active>=cap)return false;
  var dist=from.distanceTo(to);
  if(dist<1.2)return false;
  var o=plasmaPool[plasmaCursor];
  plasmaCursor=(plasmaCursor+1)%plasmaPool.length;
  o.from.copy(from);o.to.copy(to);o.pos.copy(from);
  o.color.setHex(profile.plasma)
    .multiplyScalar(CONFIG.visual4.bloomBoost);
  o.scale=profile.plasmaScale||0.34;
  o.life=o.maxLife=clamp(dist/(profile.plasmaSpeed||58),0.05,0.4);
  return true;
}
function updatePlasmaOrbs(dt){
  var n=0;
  for(var i=0;i<plasmaPool.length;i++){
    var o=plasmaPool[i];
    if(o.life<=0)continue;
    if(dt>0)o.life-=dt;
    if(o.life<=0)continue;
    var p=1-o.life/o.maxLife;
    o.pos.lerpVectors(o.from,o.to,p);
    var sc=o.scale*(1+Math.sin(p*Math.PI)*0.35);
    fxScaleV.set(sc,sc,1);
    fxMtx.compose(o.pos,camera.quaternion,fxScaleV);
    plasmaMesh.setMatrixAt(n,fxMtx);
    plasmaMesh.setColorAt(n,
      fxColor.copy(o.color).multiplyScalar(0.95*(1-p*0.45)));
    n++;
  }
  plasmaMesh.count=n;plasmaMesh.visible=n>0;
  if(n>0){plasmaMesh.instanceMatrix.needsUpdate=true;
    if(plasmaMesh.instanceColor)
      plasmaMesh.instanceColor.needsUpdate=true;}
}

/* Sombra de contato / oclusão falsa dos vivos (v1.4.6): um
   InstancedMesh só pros inimigos e pickups visíveis — é a
   sombra que fica quando a real desliga (perfil baixo, longe
   no LOD), pra ninguém flutuar no chão. Teto declarado em
   CONFIG.visual4.contact.cap; escala pelo raio do tipo,
   encolhe no camuflado e some com o dono. */
var contactShadowMesh=null;
(function initContactShadows(){
  var geo=new THREE.PlaneGeometry(1,1);
  geo.rotateX(-Math.PI/2);
  contactShadowMesh=makeFxInstances(geo,aoMat,
    CONFIG.visual4.contact.cap,1);
})();
var contactPosV=new THREE.Vector3();
function syncContactShadows(){
  if(!contactShadowMesh)return;
  var cap=CONFIG.visual4.contact.cap,n=0,i,e;
  var list=typeof allEnemyEntities!=="undefined"
    ?allEnemyEntities:[];
  for(i=0;i<list.length&&n<cap;i++){
    e=list[i];
    if(!e.group||!e.group.visible)continue;
    var r=(e.def&&e.def.radius?e.def.radius:0.6)*
      (e.scaleF||1)*2.6;
    if(e.cloaked)r*=0.55;
    contactPosV.set(e.pos.x,0.02,e.pos.z);
    fxScaleV.set(r,r,1);
    fxMtx.compose(contactPosV,fxQuat.identity(),fxScaleV);
    contactShadowMesh.setMatrixAt(n++,fxMtx);
  }
  if(typeof pickups!=="undefined")
    for(i=0;i<pickups.length&&n<cap;i++){
      var pk=pickups[i];
      if(!pk.mesh||!pk.mesh.visible)continue;
      contactPosV.set(pk.mesh.position.x,0.02,
        pk.mesh.position.z);
      fxScaleV.set(1.5,1.5,1);
      fxMtx.compose(contactPosV,fxQuat,fxScaleV);
      contactShadowMesh.setMatrixAt(n++,fxMtx);
    }
  contactShadowMesh.count=n;
  contactShadowMesh.visible=n>0;
  if(n>0)contactShadowMesh.instanceMatrix.needsUpdate=true;
}
