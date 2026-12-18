/* ============ 10 · INIMIGOS — MODELOS ============ */
function enemyMats(bodyColor,accent,shellColor){
  /* body/shell/accent/eye sao por inimigo (flash, recolor de chefao e
     apagar ao morrer); dark e compartilhado e nunca descartado. */
  return{
    body:classStd(bodyColor,"polished"),
    shell:classStd(shellColor||0x1c2740,"polished"),
    dark:VMAT.enemyDark,
    accent:new THREE.MeshBasicMaterial({color:accent}),
    /* olho na lista branca do bloom seletivo (v1.4.6): cor
       reforçada >1; reset/fase reaplicam o reforço ao trocar */
    eye:new THREE.MeshBasicMaterial({color:new THREE.Color(0xff2244)
      .multiplyScalar(CONFIG.visual4.bloomBoost)})
  };
}
function tagHit(mesh,enemy,part){
  mesh.userData.enemyRef=enemy;mesh.userData.part=part;
  enemy.hitMeshes.push(mesh);
}
function buildBug(e){
  var g=new THREE.Group();var M=enemyMats(0x3b2a52,0xf04dff,0x241436);
  var detail=new THREE.Group();g.add(detail);e.detailGroup=detail;
  e.eyeMeshes=[];e.blinkMeshes=[];
  /* silhueta v1.4.4: corpo baixo e largo, perna aberta e asas
     traseiras — reconhecível antes da cor; peça nova usa
     material que já funde no escopo (carapaça/corpo) */
  var sil=silhouetteFor("bug")||{legSpread:1,bodyFlatten:0.72,wingSpan:1};
  var body=new THREE.Mesh(new THREE.SphereGeometry(0.62,22,16),M.body);
  body.scale.set(1.12,sil.bodyFlatten,1.35);body.position.y=0.56;body.castShadow=true;g.add(body);
  tagHit(body,e,"body");
  var shell=new THREE.Mesh(new THREE.SphereGeometry(0.5,20,12,0,Math.PI*2,0,Math.PI/2),M.shell);
  shell.scale.set(1.14,0.72,1.3);shell.position.y=0.68;shell.castShadow=true;g.add(shell);
  [-1,1].forEach(function(side){
    var wing=rbox(0.62*sil.wingSpan,0.05,0.85,M.shell,
      side*0.52,0.82,-0.62,g);
    wing.rotation.z=side*0.38;wing.rotation.y=-side*0.3;
    wing.rotation.x=0.22;wing.castShadow=true;
    var wingEdge=led(g,M.accent,0.5*sil.wingSpan,0.035,0.05,
      side*0.78,0.95,-0.92);
    wingEdge.rotation.y=-side*0.3;
  });
  /* carapaca segmentada: placas sobrepostas + aneis luminosos */
  [[0.52,0.8,-0.08],[0.5,0.76,-0.42],[0.44,0.68,-0.72]].forEach(function(pl){
    var plate=sph(pl[0],M.shell,0,pl[1],pl[2],g);
    plate.scale.set(1.04,0.6,0.72);plate.castShadow=true;
  });
  [-0.24,-0.56].forEach(function(rz){
    var ring=tor(0.5,0.024,M.accent,0,0.66,rz,g);
    ring.scale.set(1,0.74,1);ring.castShadow=false;
  });
  var stripe=box(0.1,0.06,1.05,M.accent,0,1.08,-0.05,g);stripe.castShadow=false;
  [-1,1].forEach(function(side){
    var sidePlate=rbox(0.12,0.46,0.98,M.body,side*0.64,0.52,-0.18,g);
    sidePlate.rotation.z=side*0.42;sidePlate.castShadow=true;
    led(detail,M.accent,0.03,0.05,0.66,side*0.72,0.66,-0.18);
    for(var dt2=0;dt2<3;dt2++)
      sph(0.035,M.accent,side*0.34,0.98-dt2*0.05,0.18-dt2*0.34,detail);
  });
  var belly=sph(0.3,M.accent,0,0.3,-0.25,g);belly.scale.set(1,0.55,1.5);
  belly.castShadow=false;
  /* cabeca articulada (headshot continua na mesma esfera) */
  var headG=new THREE.Group();headG.position.set(0,0.5,0.86);g.add(headG);
  e.headG=headG;
  var head=new THREE.Mesh(new THREE.SphereGeometry(0.37,18,14),M.shell);
  head.scale.set(1.12,0.9,1);
  head.castShadow=true;headG.add(head);
  tagHit(head,e,"head");
  var brow=rbox(0.52,0.14,0.3,M.body,0,0.24,0.16,headG);brow.rotation.x=-0.35;
  [-0.16,0.16].forEach(function(ex){
    var eye=sph(0.095,M.eye,ex,0.1,0.3,headG);e.eyeMeshes.push(eye);
    var glint=sph(0.03,MAT.whiteGlow,ex+0.03,0.15,0.38,headG);
    glint.castShadow=false;
    var smallEye=sph(0.045,M.eye,ex*1.75,0.0,0.24,headG);
    e.eyeMeshes.push(smallEye);
  });
  var jaw=rbox(0.34,0.12,0.3,M.dark,0,-0.26,0.18,headG);
  [-1,1].forEach(function(side){
    var mand=cone(0.095,0.72,M.dark,side*0.36,-0.16,0.48,headG);
    mand.rotation.x=1.85;mand.rotation.y=-side*0.38;mand.castShadow=true;
    var fang=cone(0.045,0.34,M.accent,side*0.17,-0.32,0.36,headG);
    fang.rotation.x=2.4;fang.castShadow=false;
    var ant1=cyl(0.022,0.022,0.52,M.dark,side*0.17,0.48,0.05,headG,6);
    ant1.rotation.z=side*0.55;ant1.rotation.x=-0.35;
    var ant2=cyl(0.016,0.016,0.44,M.dark,side*0.34,0.78,-0.1,headG,6);
    ant2.rotation.z=side*1.0;ant2.rotation.x=-0.55;
    var tip=sph(0.06,M.accent,side*0.52,0.9,-0.2,headG);
    e.blinkMeshes.push(tip);
  });
  /* ferrao traseiro */
  var sting=cone(0.11,0.62,M.shell,0,0.74,-1.02,g);
  sting.rotation.x=-1.3;sting.castShadow=true;e.stinger=sting;
  var stingTip=sph(0.055,M.accent,0,0.9,-1.3,g);e.blinkMeshes.push(stingTip);
  e.legs=[];
  for(var sideI=0;sideI<2;sideI++)for(var li=0;li<3;li++){
    var side=sideI?1:-1,spread=sil.legSpread;
    var hip=new THREE.Group();
    hip.position.set(side*0.5*spread,0.56,0.55-li*0.55);g.add(hip);
    var upper=box(0.12,0.12,0.78,M.dark,side*0.34*spread,0.14,0,hip);
    upper.rotation.z=side*0.55;
    var lower=box(0.1,0.72,0.1,M.dark,side*0.66*spread,-0.26,0,hip);
    lower.rotation.z=side*0.3;
    var foot=box(0.24,0.07,0.24,M.accent,side*0.78*spread,-0.6,0,hip);foot.castShadow=false;
    sph(0.09,VMAT.steelDark,side*0.64*spread,0.3,0,hip);
    sph(0.075,VMAT.joint,side*0.72*spread,-0.26,0,hip);
    var claw=cone(0.055,0.28,M.dark,side*0.8*spread,-0.62,0.16,hip);
    claw.rotation.x=1.75;
    e.legs.push({hip:hip,phase:li*1.05+(sideI?Math.PI:0)});
  }
  e.mats=M;e.flashMats=[M.body,M.shell];e.eyeY=0.68;e.barY=1.85;
  return g;
}
function buildBot(e,brute){
  var g=new THREE.Group();
  var M=enemyMats(brute?0x5c2430:0x2c3e63,brute?0xff5533:0x38e0ff,
    brute?0x33121c:0x1a2745);
  var detail=new THREE.Group();g.add(detail);e.detailGroup=detail;
  e.eyeMeshes=[];e.blinkMeshes=[];
  var s=brute?1.55:1;
  /* silhueta v1.4.4: robô quadrado e pesado; bruto com ombro
     muito mais largo, cabeça menor e braço grosso — a forma
     separa os dois antes da cor/escala */
  var sil=silhouetteFor(brute?"brute":"bot")||
    {shoulderPad:1,headScale:1,armThick:1};
  var hips=rbox(0.76,0.42,0.52,M.dark,0,1.02,0,g);tagHit(hips,e,"body");
  var torso=rbox(brute?1.14:1.04,1.05,0.64,M.body,0,1.78,0,g);tagHit(torso,e,"body");
  var chest=box(0.62,0.5,0.07,M.dark,0,1.86,0.33,g);
  var core=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.08,20),M.eye);
  core.rotation.x=Math.PI/2;core.position.set(0,1.86,0.39);g.add(core);
  e.coreMesh=core;
  var coreRing=tor(0.25,0.045,VMAT.steel,0,1.86,0.4,g);e.coreRing=coreRing;
  sph(0.07,MAT.whiteGlow,0,1.86,0.45,g).castShadow=false;
  /* blindagem do tronco: peitoral, abdomen e laterais */
  var chestPlate=rbox(0.86,0.62,0.14,M.shell,0,2.08,0.3,g);
  chestPlate.rotation.x=-0.1;chestPlate.castShadow=true;
  led(detail,M.accent,0.7,0.045,0.03,0,2.34,0.39);
  [1.58,1.36].forEach(function(ay){
    var abs=rbox(0.62,0.18,0.1,M.shell,0,ay,0.32,g);abs.rotation.x=0.12;
  });
  [-1,1].forEach(function(side){
    var flank=rbox(0.12,0.8,0.5,M.shell,side*0.52,1.78,0,g);
    flank.rotation.z=side*0.1;
    sideVents(detail,side*0.59,1.95,0.14,3,-0.14,M.accent);
    screwHeads(detail,side*0.59,2.2,[0.18,-0.18]);
  });
  if(brute){
    for(var hz=0;hz<4;hz++){
      var stripeB=led(detail,VMAT.warn,0.09,0.3,0.03,-0.3+hz*0.2,1.18,0.3);
      stripeB.rotation.z=0.6;
    }
    var plate=new THREE.Mesh(cachedGeo("pl404",function(){
      return new THREE.PlaneGeometry(0.44,0.44);}),VMAT.plate404);
    plate.position.set(0,1.62,0.4);detail.add(plate);
  }
  /* mochila com canisteres, cabo e luz de alerta */
  rbox(0.66,0.9,0.3,M.dark,0,1.95,-0.46,g);
  [-0.2,0.2].forEach(function(cx){
    cyl(0.11,0.11,0.72,VMAT.steelDark,cx,1.98,-0.66,g,12);
    cyl(0.115,0.115,0.09,M.accent,cx,2.38,-0.66,g,12).castShadow=false;
  });
  var packLight=sph(0.055,M.accent,0,2.52,-0.5,g);e.blinkMeshes.push(packLight);
  [-1,1].forEach(function(side){
    var cableCurve=new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side*0.62,2.42,-0.1),
      new THREE.Vector3(side*0.78,2.1,-0.5),
      new THREE.Vector3(side*0.3,2.2,-0.58));
    var cable=new THREE.Mesh(new THREE.TubeGeometry(cableCurve,10,0.035,6),
      VMAT.joint);
    g.add(cable);
  });
  [-0.22,0.22].forEach(function(lx){
    var l=box(0.16,0.07,0.05,M.accent,lx,1.48,0.34,g);l.castShadow=false;});
  box(1.06*sil.shoulderPad,0.22,0.72,M.dark,0,2.38,0,g); /* ombros */
  [-0.62,0.62].forEach(function(sx0){
    var sx=sx0*sil.shoulderPad;
    var pad=rbox(0.46*sil.shoulderPad,0.44,0.58,M.body,sx,2.34,0,g);tagHit(pad,e,"body");
    var pl=box(0.48*sil.shoulderPad,0.09,0.6,M.accent,sx,2.54,0,g);pl.castShadow=false;
    var pauldron=rbox(0.56*sil.shoulderPad,0.22,0.66,M.shell,sx,2.62,0,g);
    pauldron.rotation.z=(sx>0?-1:1)*0.16;pauldron.castShadow=true;
    led(detail,M.accent,0.05,0.32,0.05,sx+(sx>0?0.27:-0.27)*sil.shoulderPad,2.3,0.26);
    if(brute){
      var horn=cone(0.1,0.58,VMAT.steelDark,sx,2.92,0,g);
      horn.rotation.z=(sx>0?-1:1)*0.5;horn.castShadow=true;
      /* trapézio: placa inclinada do ombro pro pescoço */
      var trap=rbox(0.62,0.16,0.56,M.shell,sx*0.62,2.62,-0.02,g);
      trap.rotation.z=(sx>0?-1:1)*0.42;trap.castShadow=true;
    }
  });
  if(brute){ /* espinhos nas costas */
    for(var sp=0;sp<4;sp++){
      var spike=new THREE.Mesh(new THREE.ConeGeometry(0.13,0.62,8),M.dark);
      spike.position.set(0,2.35-sp*0.34,-0.48);spike.rotation.x=-0.65;
      spike.castShadow=true;g.add(spike);
    }
  }
  var headG=new THREE.Group();headG.position.set(0,2.78,0);g.add(headG);e.headG=headG;
  headG.scale.setScalar(sil.headScale);
  var head=rbox(0.58,0.56,0.56,M.dark,0,0,0,headG);tagHit(head,e,"head");
  if(brute){ /* mandíbula blindada: cabeça baixa entre os ombros */
    var jawGuard=rbox(0.66,0.22,0.5,M.shell,0,-0.34,0.1,headG);
    jawGuard.rotation.x=0.18;jawGuard.castShadow=true;
    led(headG,M.accent,0.5,0.05,0.04,0,-0.24,0.36);
  }
  var face=box(0.46,0.3,0.05,new THREE.MeshBasicMaterial({color:0x1a0508}),0,0.02,0.29,headG);
  [-0.13,0.13].forEach(function(ex){
    var eye=box(0.13,0.065,0.03,M.eye,ex,0.06,0.325,headG);eye.castShadow=false;
    e.eyeMeshes.push(eye);});
  var mouth=box(0.24,0.035,0.03,M.eye,0,-0.12,0.325,headG);mouth.castShadow=false;
  var browB=rbox(0.56,0.13,0.2,M.shell,0,0.24,0.24,headG);browB.rotation.x=-0.3;
  [-1,1].forEach(function(side){
    var cheek=rbox(0.1,0.34,0.3,M.shell,side*0.3,-0.08,0.14,headG);
    cheek.rotation.y=side*0.25;
    led(headG,M.accent,0.03,0.2,0.03,side*0.36,0.1,0.2);
  });
  for(var gr2=0;gr2<3;gr2++)
    led(headG,VMAT.joint,0.3,0.025,0.02,0,-0.2-gr2*0.055,0.3);
  var crest=box(0.08,0.2,0.44,M.body,0,0.36,-0.02,headG);
  led(headG,M.accent,0.09,0.05,0.4,0,0.47,-0.02);
  var ant=cyl(0.025,0.025,0.55,M.dark,0.2,0.5,0,headG,6);
  var antTip=sph(0.06,M.accent,0.2,0.8,0,headG);e.blinkMeshes.push(antTip);
  [-0.34,0.34].forEach(function(ex){
    var ear=cyl(0.11,0.11,0.1,M.body,ex,0,0,headG,12);ear.rotation.z=Math.PI/2;});
  e.arms=[];e.legs=[];
  [-1,1].forEach(function(side){
    var thick=sil.armThick||1;
    var shoulder=new THREE.Group();
    shoulder.position.set(side*0.68*sil.shoulderPad,2.3,0);g.add(shoulder);
    var upper=rbox(0.3*thick,0.78,0.34*thick,M.body,0,-0.38,0,shoulder);tagHit(upper,e,"body");
    var elbow=new THREE.Group();elbow.position.set(0,-0.78,0);shoulder.add(elbow);
    var fore=rbox(0.36*thick,0.72,0.4*thick,M.dark,0,-0.34,0,elbow);tagHit(fore,e,"body");
    var fist=rbox(0.34*thick,0.34,0.36*thick,M.body,0,-0.82,0,elbow);
    var claw=box(0.3,0.1,0.05,M.accent,0,-0.98,0.14,elbow);claw.castShadow=false;
    sph(0.14,VMAT.steelDark,0,0,0,elbow);
    var foreGuard=rbox(0.14,0.6,0.46,M.shell,side*0.22,-0.34,0,elbow);
    foreGuard.castShadow=true;
    led(elbow,M.accent,0.03,0.44,0.05,side*0.3,-0.34,0.2);
    for(var fg2=0;fg2<3;fg2++){
      var finger=cone(0.045,0.26,VMAT.steelDark,-0.11+fg2*0.11,-1.06,0.1,elbow);
      finger.rotation.x=2.5;
    }
    led(elbow,M.accent,0.34,0.06,0.03,0,-0.18,0.19);
    e.arms.push({shoulder:shoulder,elbow:elbow,side:side});
    var hip=new THREE.Group();hip.position.set(side*0.26,0.95,0);g.add(hip);
    var thigh=rbox(0.34,0.62,0.4,M.body,0,-0.3,0,hip);tagHit(thigh,e,"body");
    var knee=new THREE.Group();knee.position.set(0,-0.6,0);hip.add(knee);
    var shin=rbox(0.3,0.55,0.34,M.dark,0,-0.26,0,knee);
    var footG=rbox(0.36,0.16,0.58,M.dark,0,-0.56,0.1,knee);
    var sole=box(0.37,0.05,0.59,M.accent,0,-0.65,0.1,knee);sole.castShadow=false;
    var kneePad=rbox(0.34,0.3,0.12,M.shell,0,-0.02,0.2,knee);
    kneePad.castShadow=true;
    led(knee,M.accent,0.2,0.05,0.03,0,-0.02,0.27);
    var shinGuard=rbox(0.32,0.44,0.1,M.body,0,-0.3,0.19,knee);
    sph(0.1,VMAT.joint,0,-0.52,0,knee);
    e.legs.push({hip:hip,knee:knee,side:side});
  });
  [-1,1].forEach(function(side){
    var skirt=rbox(0.4,0.44,0.1,M.shell,side*0.3,0.82,0.26,g);
    skirt.rotation.x=0.22;skirt.castShadow=true;
  });
  g.scale.setScalar(s);
  e.mats=M;e.flashMats=[M.body,M.shell];e.eyeY=2.7*s;e.barY=3.7*s;e.scaleF=s;
  return g;
}
function buildDrone(e){
  var g=new THREE.Group();var M=enemyMats(0x24404f,0x3dff8e,0x14262e);
  var detail=new THREE.Group();g.add(detail);e.detailGroup=detail;
  e.eyeMeshes=[];e.blinkMeshes=[];e.navLights=[];
  /* silhueta v1.4.4: corpo estreito, rotores grandes afastados
     e luzes de navegação nas pontas — X aéreo legível de longe */
  var sil=silhouetteFor("drone")||
    {rotorRadius:0.34,rotorSpread:0.72,bodyWidth:0.85};
  var body=rbox(sil.bodyWidth,0.5,1.08,M.body,0,0,0,g);tagHit(body,e,"body");
  var dome=new THREE.Mesh(new THREE.SphereGeometry(0.34,18,12,0,Math.PI*2,0,Math.PI/2),M.shell);
  dome.position.y=0.24;dome.castShadow=true;g.add(dome);
  var eye=new THREE.Mesh(new THREE.SphereGeometry(0.17,16,12),M.eye);
  eye.position.set(0,-0.02,0.55);g.add(eye);tagHit(eye,e,"head");
  sph(0.07,VMAT.joint,0,-0.02,0.69,g).castShadow=false;
  sph(0.032,MAT.whiteGlow,0.05,0.05,0.7,g).castShadow=false;
  var eyeRing=new THREE.Mesh(new THREE.TorusGeometry(0.23,0.045,8,24),M.dark);
  eyeRing.position.set(0,-0.02,0.52);g.add(eyeRing);e.eyeRing=eyeRing;
  var eyeGlow=tor(0.23,0.016,M.accent,0,-0.02,0.56,g);eyeGlow.castShadow=false;
  var gunBarrel=cyl(0.05,0.06,0.55,M.dark,0,-0.34,0.42,g,10);
  gunBarrel.rotation.x=Math.PI/2.3;
  var muzzleTip=new THREE.Mesh(new THREE.SphereGeometry(0.07,10,8),M.accent);
  muzzleTip.position.set(0,-0.44,0.66);g.add(muzzleTip);
  e.rotors=[];
  var rsp=sil.rotorSpread;
  [[-rsp,0.54],[rsp,0.54],[-rsp,-0.54],[rsp,-0.54]].forEach(function(p){
    var arm=box(0.66,0.09,0.12,M.dark,p[0]*0.62,0.16,p[1]*0.8,g);
    arm.rotation.y=Math.atan2(p[1],p[0])*-0.55;
    var ring=new THREE.Mesh(
      new THREE.TorusGeometry(sil.rotorRadius,0.055,8,28),M.dark);
    ring.rotation.x=Math.PI/2;ring.position.set(p[0],0.22,p[1]);ring.castShadow=true;g.add(ring);
    var bladeG=new THREE.Group();bladeG.position.set(p[0],0.24,p[1]);g.add(bladeG);
    for(var b=0;b<3;b++){
      var blade=box(sil.rotorRadius*1.85,0.025,0.12,
        classStd(0x94a3b8,"polished"),0,0,0,bladeG);
      blade.rotation.y=b*Math.PI/3;blade.castShadow=false;
    }
    var hub=new THREE.Mesh(new THREE.SphereGeometry(0.08,10,8),M.accent);
    hub.position.copy(bladeG.position);g.add(hub);
    e.rotors.push(bladeG);
  });
  var tailFin=box(0.06,0.42,0.4,M.accent,0,0.18,-0.62,g);tailFin.castShadow=false;
  /* sensor superior, entradas de ar, blindagem e canhoes laterais */
  var topLens=sph(0.13,VMAT.lens,0,0.42,0.18,g);topLens.scale.set(1,0.7,1);
  tor(0.14,0.03,VMAT.steelDark,0,0.4,0.18,g).rotation.x=Math.PI/2.4;
  var whip=cyl(0.012,0.012,0.55,M.dark,0.24,0.62,-0.3,g,6);whip.rotation.z=-0.3;
  var whipTip=sph(0.045,M.accent,0.32,0.9,-0.3,g);e.blinkMeshes.push(whipTip);
  [-1,1].forEach(function(side){
    var intake=rbox(0.16,0.3,0.62,M.shell,side*0.48,0.02,-0.05,g);
    intake.castShadow=true;
    sideVents(detail,side*0.57,0.08,0.14,3,-0.15,M.accent);
    var skirtD=rbox(0.1,0.34,0.8,M.body,side*0.44,-0.3,0,g);
    skirtD.rotation.z=side*0.3;
    var sideBarrel=cyl(0.035,0.04,0.5,M.dark,side*0.2,-0.36,0.4,g,10);
    sideBarrel.rotation.x=Math.PI/2.15;
    sph(0.05,M.accent,side*0.2,-0.44,0.63,g).castShadow=false;
    var fin=rbox(0.06,0.46,0.5,M.shell,side*0.34,0.26,-0.6,g);
    fin.rotation.z=side*0.55;fin.castShadow=true;
    var nav=sph(0.065,side<0?MAT.redGlow:MAT.greenGlow,
      side*sil.rotorSpread,0.32,0.54,g);
    nav.castShadow=false;e.navLights.push(nav);
    /* patim pendurado: leitura de "aéreo" mesmo parado */
    var skid=cyl(0.025,0.025,0.62,M.dark,side*0.3,-0.52,0,g,8);
    skid.rotation.x=Math.PI/2;
    cyl(0.02,0.02,0.3,M.dark,side*0.3,-0.38,0.2,g,6);
    cyl(0.02,0.02,0.3,M.dark,side*0.3,-0.38,-0.2,g,6);
  });
  var bellyEye=sph(0.14,M.accent,0,-0.34,-0.1,g);bellyEye.scale.set(1,0.7,1);
  bellyEye.castShadow=false;
  tor(0.17,0.03,VMAT.steelDark,0,-0.36,-0.1,g).rotation.x=Math.PI/2;
  var thruster=cone(0.16,0.3,VMAT.steelDark,0,0,-0.66,g);
  thruster.rotation.x=-Math.PI/2;
  led(detail,M.accent,0.5,0.04,0.04,0,0.27,0.42);
  screwHeads(detail,0.44,0.2,[0.3,-0.3]);screwHeads(detail,-0.44,0.2,[0.3,-0.3]);
  var glow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0x3dff8e,
    transparent:true,opacity:0.4,depthWrite:false,blending:THREE.AdditiveBlending}));
  glow.scale.set(1.5,1.5,1);glow.position.y=-0.35;g.add(glow);
  e.mats=M;e.flashMats=[M.body,M.shell];e.eyeY=0;e.barY=1.05;
  return g;
}

/* Vírus replicante (v1.1.3): esfera espinhenta verde-limão com
   carapaça em placas, núcleo brilhante na frente (é o ponto de
   headshot) e seis perninhas. O mini é o mesmo modelo em escala
   0.62, mais claro — leitura imediata de "filho". eyeMeshes,
   blinkMeshes, detailGroup, coreMesh/coreRing e legs seguem o
   padrão dos outros inimigos, então flash, barra de vida, estado
   visual e animação genérica funcionam sem caso especial. */
function buildVirus(e,mini){
  var g=new THREE.Group();
  var M=enemyMats(mini?0x4d7c0f:0x365314,mini?0xd9f99d:0xa3e635,0x1a2e05);
  var detail=new THREE.Group();g.add(detail);e.detailGroup=detail;
  e.eyeMeshes=[];e.blinkMeshes=[];
  var s=mini?0.62:1;
  var bodyG=new THREE.Group();bodyG.position.y=0.92;g.add(bodyG);e.bodyG=bodyG;
  var body=new THREE.Mesh(new THREE.SphereGeometry(0.62,22,16),M.body);
  body.scale.set(1,0.94,1);body.castShadow=true;bodyG.add(body);
  tagHit(body,e,"body");
  /* carapaça: calotas segmentadas sobre o topo e as costas */
  [[0,0.1,-0.08,0.35,0],[0,0.16,-0.3,0.85,0.4],[0,0.05,-0.42,1.25,-0.3]].forEach(function(pl){
    var cap=new THREE.Mesh(
      new THREE.SphereGeometry(0.65,20,10,0,Math.PI*2,0,Math.PI/2.7),M.shell);
    cap.position.set(pl[0],pl[1],pl[2]);
    cap.rotation.x=pl[3];cap.rotation.z=pl[4];cap.castShadow=true;
    bodyG.add(cap);
  });
  /* espinhos radiais (coronavírus de datacenter), poupando a frente
     do núcleo e a parte de baixo, onde ficam as pernas */
  var upAxis=new THREE.Vector3(0,1,0);
  var spikeRings=[[0.72,5],[0.25,8],[-0.28,7]];
  for(var ri2=0;ri2<spikeRings.length;ri2++){
    var yy=spikeRings[ri2][0],cnt=spikeRings[ri2][1];
    var rr=Math.sqrt(Math.max(0,1-yy*yy));
    for(var si2=0;si2<cnt;si2++){
      var ang=si2/cnt*Math.PI*2+ri2*0.7;
      var dx=Math.cos(ang)*rr,dz=Math.sin(ang)*rr;
      if(dz>0.6&&Math.abs(yy)<0.6)continue; /* frente livre pro núcleo */
      var dir=new THREE.Vector3(dx,yy,dz).normalize();
      var spikeLen=0.44*((silhouetteFor("virus")||{}).spikeLen||1);
      var spike=cone(0.09,spikeLen,M.shell,
        dir.x*0.78,dir.y*0.78,dir.z*0.78,bodyG);
      spike.quaternion.setFromUnitVectors(upAxis,dir);
      spike.castShadow=true;
      if(yy>0.6){
        var tip=sph(0.05,M.accent,dir.x*1.0,dir.y*1.0,dir.z*1.0,bodyG);
        tip.castShadow=false;e.blinkMeshes.push(tip);
      }
    }
  }
  /* núcleo: esfera brilhante com anel e pupila — headshot aqui */
  var core=new THREE.Mesh(new THREE.SphereGeometry(0.31,18,14),M.accent);
  core.position.set(0,-0.04,0.48);core.castShadow=false;bodyG.add(core);
  tagHit(core,e,"head");e.coreMesh=core;
  var pupil=sph(0.145,M.eye,0,-0.04,0.72,bodyG);pupil.castShadow=false;
  e.eyeMeshes.push(pupil);
  sph(0.045,MAT.whiteGlow,0.07,0.05,0.82,bodyG).castShadow=false;
  var coreRing=tor(0.42,0.05,VMAT.steelDark,0,-0.04,0.46,bodyG);
  e.coreRing=coreRing;
  var coreGlow=tor(0.42,0.018,M.accent,0,-0.04,0.52,bodyG);
  coreGlow.castShadow=false;
  /* olhos menores acima do núcleo + presinhas */
  [-0.32,0.32].forEach(function(ex){
    var eye=sph(0.085,M.eye,ex,0.36,0.5,bodyG);e.eyeMeshes.push(eye);
    sph(0.028,MAT.whiteGlow,ex+0.03,0.42,0.57,bodyG).castShadow=false;
    var fang=cone(0.04,0.24,M.accent,ex*0.55,-0.46,0.46,bodyG);
    fang.rotation.x=Math.PI;fang.castShadow=false;
  });
  /* bolsões laterais com luz de estado e barriga brilhante */
  [-1,1].forEach(function(side){
    var pod=sph(0.21,M.body,side*0.56,-0.18,-0.12,bodyG);
    pod.castShadow=true;
    led(detail,M.accent,0.03,0.05,0.34,side*0.72,-0.1,-0.12);
    for(var dt3=0;dt3<3;dt3++)
      sph(0.032,M.accent,side*0.6,0.24-dt3*0.16,0.3-dt3*0.3,detail);
    var ant=cyl(0.018,0.018,0.4,M.dark,side*0.2,0.72,0.12,bodyG,6);
    ant.rotation.z=side*0.45;ant.rotation.x=-0.3;
    var antTip=sph(0.055,M.accent,side*0.38,0.92,0.02,bodyG);
    antTip.castShadow=false;e.blinkMeshes.push(antTip);
  });
  var belly=sph(0.3,M.accent,0,-0.52,-0.05,bodyG);
  belly.scale.set(1,0.5,1.2);belly.castShadow=false;
  /* seis perninhas no padrão do bug, mais curtas */
  e.legs=[];
  for(var sideI=0;sideI<2;sideI++)for(var li=0;li<3;li++){
    var side=sideI?1:-1;
    var hip=new THREE.Group();
    hip.position.set(side*0.42,0.58,0.42-li*0.42);g.add(hip);
    var upper=box(0.1,0.1,0.6,M.dark,side*0.26,0.08,0,hip);
    upper.rotation.z=side*0.5;
    var lower=box(0.08,0.62,0.08,M.dark,side*0.5,-0.24,0,hip);
    lower.rotation.z=side*0.2;
    var foot=box(0.17,0.06,0.17,M.accent,side*0.58,-0.56,0,hip);
    foot.castShadow=false;
    sph(0.07,VMAT.joint,side*0.48,0.2,0,hip);
    e.legs.push({hip:hip,phase:li*1.05+(sideI?Math.PI:0)});
  }
  g.scale.setScalar(s);
  e.mats=M;e.flashMats=[M.body,M.shell];e.eyeY=0.95*s;e.barY=2.05;e.scaleF=s;
  return g;
}
function addBossDetails(e,kind,group){
  /* v1.4.2 (P1 da auditoria v1.4.1): e.group so existe depois
     do builder retornar (createEnemyEntity atribui apos o
     build) — quem chama passa o grupo, igual addVariantDetails
     desde a v1.3.0. Sem isto, ceobot/brutesupreme quebravam
     com "reading 'add'" (cape/banner) e megabug/dronemother
     perdiam os detalhes em silencio (helpers protegem parent
     nulo). bossDetailMeshes conta as malhas anexadas pra o
     probe ?test provar que o detalhe entrou de verdade. */
  var g=group||e.group,M=e.mats;
  var meshesBefore=0;
  if(g)g.traverse(function(o){if(o.isMesh)meshesBefore++;});
  if(kind==="megabug"){
    var silM=silhouetteFor("megabug")||{wingSpan:1,crownScale:1};
    for(var i=0;i<5;i++){
      var spike=cone(0.1,0.66-i*0.05,M.shell,0,1.16-i*0.07,0.3-i*0.34,g);
      spike.rotation.x=-0.5;spike.castShadow=true;
      sph(0.05,M.accent,0,1.42-i*0.1,0.14-i*0.36,g).castShadow=false;
    }
    [-1,1].forEach(function(side){
      var sac=sph(0.34,VMAT.eggSac,side*0.56,0.48,-0.78,g);
      sac.scale.set(0.85,1.05,1.35);sac.castShadow=true;
      var crown=cone(0.09,0.6*silM.crownScale,VMAT.brass,
        side*0.26,1.34,0.8,g);
      crown.rotation.z=side*0.38;crown.castShadow=true;
      /* asa de rainha bem maior que a do bug comum */
      var qwing=rbox(0.85*silM.wingSpan,0.06,1.1,M.shell,
        side*0.72,1.0,-0.7,g);
      qwing.rotation.z=side*0.5;qwing.rotation.y=-side*0.32;
      qwing.rotation.x=0.25;qwing.castShadow=true;
    });
  }else if(kind==="ceobot"){
    var silC=silhouetteFor("ceobot")||{cannonLen:1,capeWidth:1};
    [-1,1].forEach(function(side){
      var cannonLen=0.85*silC.cannonLen;
      var cannon=cyl(0.1,0.13,cannonLen,VMAT.steelDark,
        side*0.72,2.82,0.05+cannonLen/4,g,12);
      cannon.rotation.x=Math.PI/2.15;cannon.castShadow=true;
      sph(0.08,M.accent,side*0.72,2.96,0.28+cannonLen/2,g)
        .castShadow=false;
      var trim=tor(0.34,0.045,VMAT.brass,side*0.68,2.52,0,g);
      trim.rotation.x=Math.PI/2;
    });
    var tie=box(0.16,0.62,0.04,VMAT.tie,0,1.3,0.42,g);tie.rotation.x=0.08;
    var knot=box(0.2,0.16,0.05,VMAT.tie,0,1.66,0.44,g);
    sph(0.06,VMAT.brass,0,1.66,0.48,g).castShadow=false;
    for(var a=0;a<3;a++){
      var antB=cyl(0.018,0.018,0.7,VMAT.steelDark,-0.24+a*0.24,3.35,-0.1,g,6);
      antB.rotation.z=(a-1)*0.3;
      var tipB=sph(0.055,M.accent,-0.24+a*0.24+(a-1)*-0.2,3.72,-0.1,g);
      e.blinkMeshes.push(tipB);
    }
    var cape=new THREE.Mesh(cachedGeo("cape",function(){
      return new THREE.PlaneGeometry(1.5,2.5,1,4);}),VMAT.cape);
    cape.scale.x=silC.capeWidth;
    cape.position.set(0,1.55,-0.82);cape.rotation.x=0.16;g.add(cape);
    led(g,VMAT.brass,1.2*silC.capeWidth,0.07,0.04,0,2.72,-0.76);
  }else if(kind==="dronemother"){
    var silD=silhouetteFor("dronemother")||
      {haloRadius:1.18,podDrop:1};
    var halo=tor(silD.haloRadius,0.08,M.shell,0,0.1,0,g);
    halo.rotation.x=Math.PI/2;halo.castShadow=true;e.halo=halo;
    var haloGlow=tor(silD.haloRadius,0.028,M.accent,0,0.02,0,g);
    haloGlow.rotation.x=Math.PI/2;haloGlow.castShadow=false;
    for(var p2=0;p2<4;p2++){
      var ang=p2*Math.PI/2+Math.PI/4;
      var px=Math.cos(ang)*silD.haloRadius,
          pz=Math.sin(ang)*silD.haloRadius;
      cyl(0.028,0.028,0.4*silD.podDrop,VMAT.joint,
        px,-0.14*silD.podDrop,pz,g,6);
      var pod=sph(0.22,M.body,px,-0.46*silD.podDrop,pz,g);
      pod.castShadow=true;
      sph(0.08,M.eye,px,-0.46*silD.podDrop,pz+0.17,g)
        .castShadow=false;
      led(g,M.accent,0.24,0.04,0.04,px,-0.28*silD.podDrop,pz);
    }
    for(var c2=0;c2<3;c2++){
      var crownD=cone(0.06,0.42,VMAT.brass,-0.22+c2*0.22,0.78,-0.15,g);
      crownD.rotation.z=(c2-1)*0.3;
    }
  }else if(kind==="brutesupreme"){
    var silBS=silhouetteFor("brutesupreme")||
      {hornLen:1,bannerWidth:1};
    [-1,1].forEach(function(side){
      var bigHorn=cone(0.14,0.95*silBS.hornLen,VMAT.brass,
        side*0.46,3.32,0,g);
      bigHorn.rotation.z=side*0.68;bigHorn.castShadow=true;
      for(var sp2=0;sp2<3;sp2++){
        var bspike=cone(0.09,0.66,VMAT.steelDark,
          side*0.82,2.66-sp2*0.1,-0.22+sp2*0.22,g);
        bspike.rotation.z=side*0.85;bspike.castShadow=true;
      }
    });
    for(var bar2=-1;bar2<=1;bar2++)
      led(g,VMAT.steel,0.05,0.66,0.04,bar2*0.2,1.86,0.54);
    var banner=new THREE.Mesh(cachedGeo("banner",function(){
      return new THREE.PlaneGeometry(0.95,1.35);}),VMAT.plate404);
    banner.scale.x=silBS.bannerWidth;
    banner.position.set(0,2.0,-0.96);banner.rotation.y=Math.PI;g.add(banner);
    cyl(0.03,0.03,1.15*silBS.bannerWidth,VMAT.steelDark,
      0,2.72,-0.96,g,8).rotation.z=Math.PI/2;
  }
  var meshesAfter=0;
  if(g)g.traverse(function(o){if(o.isMesh)meshesAfter++;});
  e.bossDetailMeshes=meshesAfter-meshesBefore;
}
/* Inimigos novos (v1.2.8, item 43): modelos no padrão existente
   (pool por tipo, barra de vida, eyeMeshes/blinkMeshes/detailGroup),
   reaproveitando os builders base com recolor e detalhes próprios
   legíveis à distância:
   - atirador: robô verde-petróleo com rifle longo, luneta e antena
     parabólica (o laser de mira sai na seção 13);
   - invisível: bug violeta com capuz/manto e materiais próprios
     transparentes (inclusive no lugar dos compartilhados escuros,
     pra camuflagem apagar o corpo inteiro, pernas inclusas);
   - explosivo: vírus laranja com faixa de alerta, pavio aceso no
     topo e núcleo que pulsa no pavio. */
function addVariantDetails(e,kind,group){
  /* v1.3.0: e.group só existe depois do builder retornar —
     quem chama passa o grupo (antes, atirador/invisível/
     explosivo quebravam no primeiro spawn) */
  var g=group||e.group,M=e.mats;
  if(kind==="sniper"){
    /* rifle bem longo apontado pra frente (+z), luneta grande,
       bipé e antena parabólica: silhueta de atirador (v1.4.4) */
    var silS=silhouetteFor("sniper")||{rifleLen:1,dishScale:1};
    var rifle=new THREE.Group();
    rifle.position.set(0.58,2.02,0.3);g.add(rifle);
    rbox(0.13,0.2,0.9,M.dark,0,0,0.1,rifle);
    var barrelLen=1.35*silS.rifleLen;
    var barrel=cyl(0.035,0.045,barrelLen,VMAT.steelDark,
      0,0.05,0.45+barrelLen/2,rifle,10);
    barrel.rotation.x=Math.PI/2;
    var muzzle=cyl(0.07,0.07,0.2,M.accent,
      0,0.05,0.52+barrelLen,rifle,10);
    muzzle.rotation.x=Math.PI/2;muzzle.castShadow=false;
    var scope=cyl(0.07,0.07,0.42,M.dark,0,0.22,0.18,rifle,12);
    scope.rotation.x=Math.PI/2;
    sph(0.058,VMAT.lens,0,0.22,0.41,rifle).castShadow=false;
    rbox(0.09,0.32,0.14,M.dark,0,-0.24,0.05,rifle);
    led(rifle,M.accent,0.03,0.05,0.6,0.075,0,0.2);
    [-1,1].forEach(function(side){
      var bipod=cyl(0.018,0.018,0.55,M.dark,
        side*0.14,-0.3,1.15*silS.rifleLen,rifle,6);
      bipod.rotation.z=side*0.45;bipod.rotation.x=0.2;
    });
    /* antena parabólica nas costas + luz de mira no ombro */
    var dish=cone(0.42*silS.dishScale,0.26,M.shell,-0.32,2.66,-0.64,g);
    dish.rotation.x=-1.9;dish.castShadow=true;
    cyl(0.02,0.02,0.58,M.dark,-0.32,2.46,-0.56,g,6);
    var lamp=sph(0.085,M.accent,0.64,2.76,0.26,g);
    lamp.castShadow=false;e.blinkMeshes.push(lamp);
    led(g,M.accent,0.54,0.05,0.03,0,2.42,0.4);
  }else if(kind==="ghost"){
    /* capuz alto, manto largo e caudas longas (v1.4.4): mesmo
       camuflado, o vulto tem forma própria */
    var silG=silhouetteFor("ghost")||{cloakWidth:1,hoodHeight:1};
    var hood=cone(0.54,0.85*silG.hoodHeight,M.shell,0,1.08,0.6,g);
    hood.rotation.x=0.5;hood.castShadow=true;
    var cloak=cone(0.95*silG.cloakWidth,1.65,M.shell,0,0.68,-0.6,g);
    cloak.rotation.x=-0.55;cloak.scale.set(1,1,0.72);
    cloak.castShadow=true;
    [-1,1].forEach(function(side){
      var wisp=cone(0.19,0.95,M.accent,side*0.7,0.3,-0.85,g);
      wisp.rotation.x=2.6;wisp.rotation.z=side*0.25;
      wisp.castShadow=false;
      e.blinkMeshes.push(wisp);
    });
    /* materiais próprios transparentes: troca os compartilhados
       escuros/metálicos por um clone camuflável da entidade */
    var cloakDark=classStd(0x1e1433,"plastic",
      {transparent:true,opacity:CONFIG.enemies.ghost.visibleOpacity});
    g.traverse(function(o){
      if(o.material===VMAT.enemyDark||o.material===VMAT.joint||
         o.material===VMAT.steelDark||o.material===MAT.whiteGlow)
        o.material=cloakDark;
    });
    [M.body,M.shell,M.accent,M.eye].forEach(function(m){
      m.transparent=true;
      m.opacity=CONFIG.enemies.ghost.visibleOpacity;});
    e.cloakMats=[M.body,M.shell,M.accent,M.eye,cloakDark];
    e.mats.cloakDark=cloakDark;
  }else if(kind==="bomber"){
    /* faixa de alerta grossa, tanques laterais e pavio alto
       (v1.4.4): redondo e "bomba" antes da cor laranja */
    var silB=silhouetteFor("bomber")||{bandThick:1,fuseHeight:1};
    var band=tor(0.68,0.09*silB.bandThick,VMAT.warn,0,0.92,0,g);
    band.rotation.x=Math.PI/2;band.castShadow=false;
    for(var wi=0;wi<6;wi++){
      var ang=wi/6*Math.PI*2;
      var stripe=led(g,M.accent,0.18,0.36,0.03,
        Math.cos(ang)*0.66,0.92,Math.sin(ang)*0.66);
      stripe.rotation.y=-ang+Math.PI/2;stripe.rotation.z=0.6;
    }
    [-1,1].forEach(function(side){
      /* material estático: funde no batch que o tronco já tem,
         sem criar batch vivo novo só pros tanques */
      var tank=cyl(0.17,0.17,0.62,VMAT.woodDark,side*0.68,0.82,-0.1,g,12);
      tank.castShadow=true;
      cyl(0.175,0.175,0.1,M.accent,side*0.68,1.08,-0.1,g,12)
        .castShadow=false;
    });
    cyl(0.1,0.14,0.18,VMAT.steelDark,0,1.64,0,g,10);
    var fuseH=0.34*silB.fuseHeight;
    var fuse=cyl(0.022,0.022,fuseH,M.dark,0.07,1.72+fuseH/2,0,g,6);
    fuse.rotation.z=-0.4;
    var spark=sph(0.09,M.accent,0.16,1.78+fuseH,0,g);
    spark.castShadow=false;e.blinkMeshes.push(spark);
    e.fuseSpark=spark;
  }
}
const ENEMY_TYPES={
  bug:{hp:34,speed:3.6,dmg:9,range:1.7,score:100,radius:0.62,build:buildBug,name:"Bug rastejante"},
  bot:{hp:78,speed:2.35,dmg:15,range:1.9,score:200,radius:0.6,build:function(e){return buildBot(e,false)},name:"Robô defeituoso"},
  drone:{hp:48,speed:3.0,dmg:11,range:11,score:250,radius:0.55,build:buildDrone,name:"Drone de vigilância"},
  brute:{hp:380,speed:1.65,dmg:30,range:2.6,score:800,radius:1.0,build:function(e){return buildBot(e,true)},name:"BRUTO 404"},
  /* vírus (v1.1.3): ao morrer se divide em dois mini vírus (uma
     geração só). Filho é menor, mais rápido, bate menos e dropa
     com metade da chance (dropMul) pra divisão não virar farm. */
  virus:{hp:64,speed:3.1,dmg:12,range:1.8,score:300,radius:0.66,
    build:function(e){return buildVirus(e,false)},name:"Vírus replicante"},
  virusMini:{hp:26,speed:4.35,dmg:7,range:1.5,score:120,radius:0.42,dropMul:0.5,
    build:function(e){return buildVirus(e,true)},name:"Mini vírus"},
  /* inimigos novos (v1.2.8, item 43): vida/dano/pontos na faixa
     dos tipos da mesma onda; comportamento na seção 13 e
     parâmetros em CONFIG.enemies */
  sniper:{hp:62,speed:2.5,dmg:16,range:16,score:420,radius:0.58,
    build:function(e){var g=buildBot(e,false);e.scaleF=0.95;
      e.barY=3.55;e.eyeY=2.55;
      e.mats.body.color.setHex(0x0f766e);
      e.mats.shell.color.setHex(0x083f3a);
      e.mats.accent.color.setHex(0xffb52e);
      addVariantDetails(e,"sniper",g);return g;},
    name:"Atirador de cobertura"},
  ghost:{hp:58,speed:3.8,dmg:16,range:1.8,score:450,radius:0.6,
    build:function(e){var g=buildBug(e);e.scaleF=0.92;
      e.barY=1.75;e.eyeY=0.7;
      e.mats.body.color.setHex(0x4c1d95);
      e.mats.shell.color.setHex(0x2e1065);
      e.mats.accent.color.setHex(0xc4b5fd);
      addVariantDetails(e,"ghost",g);return g;},
    name:"Bug invisível"},
  bomber:{hp:46,speed:3.9,dmg:26,range:2.7,score:320,radius:0.62,
    dropMul:0.8,
    build:function(e){var g=buildVirus(e,false);e.scaleF=1.05;
      e.barY=2.2;e.eyeY=1.0;
      e.mats.body.color.setHex(0x7c2d12);
      e.mats.shell.color.setHex(0x431407);
      e.mats.accent.color.setHex(0xff6b1a);
      addVariantDetails(e,"bomber",g);return g;},
    name:"Bug explosivo"},
  megabug:{hp:980,speed:2.5,dmg:24,range:3.1,score:3000,radius:1.35,boss:true,bossKind:"megabug",
    build:function(e){var g=buildBug(e);e.scaleF=2.15;e.barY=3.9;e.eyeY=1.7;
      e.mats.body.color.setHex(0x6d28d9);e.mats.shell.color.setHex(0x3b1470);
      e.mats.accent.color.setHex(0xffb52e);addBossDetails(e,"megabug",g);return g;},
    name:"MEGA BUG RAINHA"},
  ceobot:{hp:1180,speed:2.0,dmg:30,range:3.2,score:3500,radius:1.25,boss:true,bossKind:"ceobot",
    build:function(e){var g=buildBot(e,true);e.scaleF=2.0;e.barY=7.6;e.eyeY=5.4;
      e.mats.body.color.setHex(0x7c2d12);e.mats.shell.color.setHex(0x431407);
      e.mats.accent.color.setHex(0xffb52e);addBossDetails(e,"ceobot",g);return g;},
    name:"ROBÔ CEO 500"},
  dronemother:{hp:920,speed:2.7,dmg:18,range:14,score:3500,radius:1.3,boss:true,bossKind:"dronemother",
    build:function(e){var g=buildDrone(e);e.scaleF=2.3;e.barY=2.5;e.eyeY=0;
      e.mats.body.color.setHex(0x831843);e.mats.shell.color.setHex(0x500724);
      e.mats.accent.color.setHex(0xff3355);addBossDetails(e,"dronemother",g);return g;},
    name:"DRONE MÃE"},
  brutesupreme:{hp:1450,speed:1.9,dmg:38,range:3.5,score:4500,radius:1.4,boss:true,bossKind:"brutesupreme",
    build:function(e){var g=buildBot(e,true);e.scaleF=2.2;e.barY=8.2;e.eyeY=5.9;
      e.mats.body.color.setHex(0x450a0a);e.mats.shell.color.setHex(0x290505);
      e.mats.accent.color.setHex(0xff5533);addBossDetails(e,"brutesupreme",g);return g;},
    name:"BRUTO 404 SUPREMO"}
};
const BOSS_CYCLE=["megabug","ceobot","dronemother","brutesupreme"];
/* Divisão do vírus e teto de inimigos (v1.1.3): funções puras.
   virusChildren é a única fonte da regra "uma geração só": só o
   vírus adulto tem filhos, mini vírus morre e acabou.
   enemyCapForQuality é o teto simultâneo que a fila de spawn já
   respeitava, agora compartilhado com a divisão — e desde a
   v1.1.5 (item 12 do checklist) ele é fixo, desacoplado do preset
   gráfico: antes o baixo segurava 7 e o resto 11, então trocar o
   gráfico mudava o gameplay. O parâmetro fica só por compatibilidade
   com quem chama; splitSpawnSlots diz quantos filhos cabem sem
   estourar o teto (o resto espera em pendingSplits). */
function virusChildren(type){
  return type==="virus"?["virusMini","virusMini"]:[];
}
function enemyCapForQuality(level){
  return CONFIG.caps.enemies;
}
function splitSpawnSlots(alive,cap,wanted){
  return Math.max(0,Math.min(wanted,cap-alive));
}
/* Comportamento dos inimigos novos (v1.2.8, item 43): decisões
   puras (testáveis fora do jogo); quem move, mira e detona é a
   seção 13. */
function newEnemyUnlockWave(type){
  var def=CONFIG.enemies[type];
  return def?def.fromWave:0;
}
/* atirador: colado recua, longe/sem visão avança ou reposiciona,
   na faixa com visão mira; sem visão na faixa, troca de cobertura */
function sniperDecision(dist,hasLOS){
  var c=CONFIG.enemies.sniper;
  var d=isFinite(+dist)?+dist:0;
  if(d<c.minDist)return "retreat";
  if(d>c.maxShootDist)return "advance";
  if(!hasLOS)return d>c.desiredDist+2.5?"advance":"reposition";
  if(d>c.desiredDist+3.5)return "advance";
  return "aim";
}
/* invisível: revela ao atacar, ao chegar perto ou na janela de
   dano; só camufla longe e fora da janela de revelação */
function ghostShouldReveal(dist,attacking,now,revealUntil){
  if(attacking)return true;
  if(now<(revealUntil||0))return true;
  return (isFinite(+dist)?+dist:99)<=CONFIG.enemies.ghost.revealDist;
}
function ghostShouldCloak(dist,now,revealUntil){
  if(now<(revealUntil||0))return false;
  return (isFinite(+dist)?+dist:0)>CONFIG.enemies.ghost.revealDist;
}
function ghostOpacityTarget(cloaked){
  var c=CONFIG.enemies.ghost;
  return cloaked?c.cloakedOpacity:c.visibleOpacity;
}
/* explosivo: pavio por proximidade e dano em área justo — cai
   com a distância, zera fora do raio e alivia quem pulou */
function bomberShouldFuse(dist){
  return (isFinite(+dist)?+dist:99)<=CONFIG.enemies.bomber.fuseRange;
}
function bomberPlayerDamage(dist,playerY){
  var c=CONFIG.enemies.bomber;
  var d=isFinite(+dist)?Math.max(0,+dist):99;
  if(d>=c.radius)return 0;
  var fall=Math.pow(1-d/c.radius,1.35);
  var air=(isFinite(+playerY)&&+playerY>1.4)?0.45:1;
  return Math.round(c.playerMaxDmg*fall*air);
}
function bomberEnemyDamage(dist){
  var c=CONFIG.enemies.bomber;
  var d=isFinite(+dist)?Math.max(0,+dist):99;
  var reach=c.radius+0.6;
  if(d>=reach)return 0;
  return Math.round(c.enemyDmg*clamp(1-d/reach,0.3,1));
}

